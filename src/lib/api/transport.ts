/**
 * The one place a request is actually made.
 *
 * Every call goes through here, so there is exactly one place that knows how a
 * URL is built, which adapter reads the answer, and what happens when the
 * answer is a failure. A component that builds its own URL has stepped around
 * the adapter, and `data-layer`'s whole argument with it.
 *
 * `send` is a seam rather than a hard-wired `fetch`, because the panel has to
 * be buildable and demoable against a backend that is alpha and often not
 * running. The fixture layer fills that seam; the tests here fill it
 * with three lines. Neither one is a special case in the pipeline — swapping
 * them is a configuration change, which is what the acceptance criteria ask for.
 */
import type { AppError } from "./app-error.ts";
import {
  TRANSPORT_ERROR,
  isAppError,
  normaliseTransportError,
  withRetryAfter,
} from "./app-error.ts";
import type { ListAdapter } from "./adapter.ts";
import { fileNameOf, type FileAnswer } from "./file-answer.ts";
import type { ListEndpoint, ListQuery, ListResult } from "./list-query.ts";
import type { RefreshCoordinator } from "./session/refresh.ts";

export interface RequestSpec {
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  /** Path only. The base URL belongs to the client, not the call site. */
  path: string;
  query?: Record<string, string>;
  body?: unknown;
  signal?: AbortSignal;
  /** Its answer is a file: the body is a `FileAnswer`. A refusal is still JSON. */
  file?: true;
  /** The version a write was made from: the server refuses it if there is a newer one. */
  ifMatch?: string;
  /** Names one attempt, so that sending it again does not do it again. */
  idempotencyKey?: string;
  /** It carries something that is spent by being sent, so it is never sent again as it was. */
  once?: true;
  /** Which workspace it is made in. Set by the client, never at a call site. */
  workspace?: string;
}

export interface RawResponse {
  status: number;
  /** Already parsed. A transport that cannot parse says so with `ok: false`. */
  body: unknown;
  ok: boolean;
  /**
   * The response's `Retry-After`, raw — the one header the pipeline reads
   *. An adapter reads an envelope and never sees a header, so `unwrap`
   * attaches it to the error after the adapter has built one.
   */
  retryAfter?: string | null;
}

/**
 * The browser's own hint that it has no network — `useOnline`'s reading, taken
 * once. `false` wherever there is no navigator, which is every server.
 */
const probablyOffline = (): boolean =>
  typeof navigator !== "undefined" && navigator.onLine === false;

/** What a transport must do. Everything else here is built on it. */
export type Transport = (spec: RequestSpec, baseUrl: string) => Promise<RawResponse>;

/** Opens an answer that is read as it arrives, and is not JSON. */
export type StreamTransport = (
  spec: Pick<RequestSpec, "path" | "query" | "signal" | "workspace">,
  baseUrl: string,
) => Promise<Response>;

export interface ApiClientOptions {
  baseUrl: string;
  adapter: ListAdapter;
  transport: Transport;
  /** Left out where nothing can be streamed, as under fixtures. */
  stream?: StreamTransport;
  /**
   * The message shown when the backend gave us nothing usable.
   *
   * Passed in rather than hardcoded because it is user-facing text, and
   * `i18n` says every word a person reads comes from the message catalogue —
   * including the one that appears when nothing else does.
   */
  fallbackMessage: string;
  /**
   * The message for a request that never completed while the browser believes
   * it has no network. A save that failed offline has to say so — "the
   * server did not answer" sends an operator to report an outage that is
   * their train's tunnel. Only when `navigator.onLine` is false: that is the
   * one reading of the hint that is reliable, since the browser cannot claim
   * to be offline while it is not.
   */
  offlineMessage?: string;
  /**
   * Optional, because the sign-in request itself must not try to refresh a
   * session it is in the middle of creating.
   */
  refresh?: RefreshCoordinator;
  /**
   * The workspace every request of this client is made in.
   *
   * Fixed for the client's life, so a write that is still on its way when the
   * operator switches finishes in the workspace it was started in.
   */
  workspace?: string | null;
  /** The backend refused something it was expected to allow: what is allowed may have changed. */
  onForbidden?: () => void;
  /**
   * What was asked for could not be recorded, so it was not opened. Resolves
   * `true` to ask once more. One question for every file and value in the panel.
   */
  askAgain?: (error: AppError) => Promise<boolean>;
}

export class ApiClient {
  private readonly options: ApiClientOptions;
  /** Who asked to be left alone, and until when, by method and path. */
  private readonly held = new Map<string, { error: AppError; until: number; query: string }>();

  constructor(options: ApiClientOptions) {
    this.options = options;
  }

  get adapterName(): string {
    return this.options.adapter.name;
  }

  /**
   * A single request, with every failure arriving as an `AppError`.
   *
   * Rejects rather than returning a union: a caller that must remember to check
   * a discriminant will eventually forget, and TanStack Query already models a
   * rejection as the error state that `Section` renders. What matters is that
   * the rejection is *always* the same type.
   */
  async request<T>(spec: RequestSpec): Promise<T> {
    for (;;) {
      this.refuseWhileHeld(spec);
      try {
        return await this.ask<T>(spec);
      } catch (error) {
        if (!isAppError(error)) throw error;
        if (error.notRecorded && this.options.askAgain && !spec.once) {
          if (await this.options.askAgain(error)) continue;
          throw { ...error, told: true } satisfies AppError;
        }
        throw this.hold(spec, error);
      }
    }
  }

  /**
   * The server said when to come back. Until then the same question is answered
   * here, with the wait that is left: pressing a button again, or a list that
   * asks on its own, must not lengthen it. A limit is on the operation; a
   * failure to answer in time is only on the question that was too long.
   */
  private refuseWhileHeld(spec: RequestSpec): void {
    const key = `${spec.method} ${spec.path}`;
    const held = this.held.get(key);
    if (!held) return;
    const left = Math.ceil((held.until - Date.now()) / 1000);
    if (left <= 0) {
      this.held.delete(key);
      return;
    }
    if (held.error.status !== 429 && held.query !== JSON.stringify(spec.query ?? {})) return;
    throw { ...held.error, retryAfterSeconds: left } satisfies AppError;
  }

  private hold(spec: RequestSpec, error: AppError): AppError {
    const { retryAfterSeconds: wait, status } = error;
    if (!wait || (status !== 429 && status !== 503)) return error;
    const until = Date.now() + wait * 1000;
    const told = { ...error, retryAt: until };
    this.held.set(`${spec.method} ${spec.path}`, {
      error: told,
      until,
      query: JSON.stringify(spec.query ?? {}),
    });
    return told;
  }

  private async ask<T>(spec: RequestSpec): Promise<T> {
    const first = await this.send(spec);

    // Not about the session, or nothing to refresh with: answer as-is.
    if (!this.options.refresh || !this.sessionExpired(first)) return this.unwrap<T>(first);

    const refreshed = await this.options.refresh.ensureFreshSession();
    if (!refreshed) {
      // Held up rather than ended: the refresh was throttled or never got an
      // answer, and the session may be fine. That is what this request reports,
      // rather than a 401 that reads as "signed out".
      const refusal = this.options.refresh.refusal();
      if (refusal) {
        throw refusal.message ? refusal : { ...refusal, message: this.options.fallbackMessage };
      }
      return this.unwrap<T>(first);
    }

    const second = await this.send(spec);
    if (this.sessionExpired(second)) {
      // `security-review`: one refresh per 401, and a second 401 routes to
      // sign-in. The refresh appeared to work and the new credential was still
      // refused, so the session is genuinely over — retrying again is an
      // infinite loop with a spinner on top.
      const error = this.options.adapter.toAppError(second.body, 401, this.options.fallbackMessage);
      this.options.refresh.endSession(error);
      throw error;
    }

    return this.unwrap<T>(second);
  }

  private sessionExpired(response: RawResponse): boolean {
    if (response.status !== 401) return false;
    const { adapter, fallbackMessage } = this.options;
    return adapter.isSessionExpired(
      adapter.toAppError(response.body, response.status, fallbackMessage),
    );
  }

  private async send(spec: RequestSpec): Promise<RawResponse> {
    const { baseUrl, transport, fallbackMessage, workspace } = this.options;
    try {
      return await transport(workspace ? { ...spec, workspace } : spec, baseUrl);
    } catch (cause) {
      // An AppError thrown by a transport is already normalised — a fixture
      // simulating a network failure, for instance. Anything else is a real
      // transport fault and gets classified.
      const error = isAppError(cause) ? cause : normaliseTransportError(cause, fallbackMessage);
      const { offlineMessage } = this.options;
      throw offlineMessage && error.code === TRANSPORT_ERROR.NETWORK && probablyOffline()
        ? { ...error, message: offlineMessage }
        : error;
    }
  }

  private unwrap<T>(response: RawResponse): T {
    if (!response.ok) {
      if (response.status === 403) this.options.onForbidden?.();
      throw withRetryAfter(
        this.options.adapter.toAppError(
          response.body,
          response.status,
          this.options.fallbackMessage,
        ),
        response.retryAfter,
      );
    }
    return response.body as T;
  }

  /**
   * An answer that goes on arriving, as it came: a stream has no body to wait for and
   * no error to normalise until it is read. `null` where nothing can be streamed.
   */
  async stream(
    path: string,
    query: Record<string, string>,
    signal: AbortSignal,
  ): Promise<Response | null> {
    const { baseUrl, stream, workspace } = this.options;
    if (!stream) return null;
    return stream({ path, query, signal, ...(workspace && { workspace }) }, baseUrl);
  }

  /** A page of records, normalised on both sides of the request. */
  async list<T>(
    path: string,
    endpoint: ListEndpoint,
    query: ListQuery,
    signal?: AbortSignal,
  ): Promise<ListResult<T>> {
    const body = await this.request<unknown>({
      method: "GET",
      path,
      query: this.options.adapter.toQuery(query, endpoint),
      signal,
    });
    return this.options.adapter.fromResponse<T>(body, query, endpoint);
  }
}

/**
 * The real transport.
 *
 * Kept small on purpose: it builds a URL, sends it, and parses. Everything
 * about *meaning* — which error code, which page — belongs to the adapter, and
 * a transport that starts interpreting is a second place to look when a
 * response is read wrongly.
 */
/**
 * Where the browser sends every data request: the panel's own origin.
 *
 * Not the backend. The panel's server holds the operator's credential in its
 * own HttpOnly cookies and attaches it there — Quarkino's cookies, replayed
 * server-side — so the browser neither holds a token nor needs the backend to
 * accept a cross-origin request. See
 * `src/lib/api/session/forward.ts`.
 */
export const DATA_ROUTE = "/api/backend";

/**
 * The panel's own header for the workspace, on its own origin. The data route
 * gives it the backend's name (`forward.ts`).
 */
export const WORKSPACE_HEADER = "x-workspace";

/**
 * A request's URL.
 *
 * A base that is a **path** (`/api/backend`) is a prefix on the current origin,
 * and the request path is appended to it; an absolute base keeps the old
 * resolution, the request path against the base's origin. `new URL(path, base)`
 * alone cannot do the first — a path is not a valid base, and an absolute
 * request path would discard the prefix anyway.
 *
 * Through the panel's own route a trailing slash is dropped. The contract writes
 * its lists with one, the backend answers both, and Next answers it with a
 * redirect: every list would be asked for twice.
 */
export function requestUrl(spec: Pick<RequestSpec, "path" | "query">, baseUrl: string): URL {
  const url = baseUrl.startsWith("/")
    ? new URL(
        `${baseUrl.replace(/\/+$/, "")}${spec.path.startsWith("/") ? "" : "/"}${spec.path.replace(/\/+$/, "")}`,
        typeof window === "undefined" ? "http://localhost" : window.location.origin,
      )
    : new URL(spec.path, baseUrl);
  for (const [key, value] of Object.entries(spec.query ?? {})) {
    url.searchParams.set(key, value);
  }
  return url;
}

export const fetchStream: StreamTransport = (spec, baseUrl) =>
  fetch(requestUrl(spec, baseUrl), {
    signal: spec.signal,
    headers: {
      accept: "text/event-stream",
      ...(spec.workspace && { [WORKSPACE_HEADER]: encodeURIComponent(spec.workspace) }),
    },
    credentials: "same-origin",
    cache: "no-store",
  });

export const fetchTransport: Transport = async (spec, baseUrl) => {
  const url = requestUrl(spec, baseUrl);

  const headers: Record<string, string> = {};
  // A file goes as a form, and the browser names the boundary in its header itself.
  const form = spec.body instanceof FormData ? spec.body : undefined;
  if (spec.body !== undefined && !form) headers["content-type"] = "application/json";
  // Encoded, because it can come straight from the address bar and a header
  // refuses most of what an address may hold.
  if (spec.ifMatch !== undefined) headers["if-match"] = spec.ifMatch;
  if (spec.idempotencyKey) headers["idempotency-key"] = spec.idempotencyKey;
  if (spec.workspace) headers[WORKSPACE_HEADER] = encodeURIComponent(spec.workspace);

  const response = await fetch(url, {
    method: spec.method,
    signal: spec.signal,
    headers,
    body: form ?? (spec.body === undefined ? undefined : JSON.stringify(spec.body)),
    // The panel's own session cookies, which the data route turns into the
    // backend's credential. `same-origin` rather than `include`: nothing here
    // should ever send a cookie to another origin.
    credentials: "same-origin",
  });

  // 200 alone: a 202 says in JSON that the file is still being made.
  if (spec.file && response.status === 200) {
    const name = fileNameOf(response.headers.get("content-disposition"));
    const file: FileAnswer = { blob: await response.blob(), name };
    return { status: 200, body: file, ok: true };
  }

  // 204 and friends have no body to parse, and a proxy's HTML error page is
  // not JSON either. Both arrive here as "no usable body", which the adapter
  // then reports as MALFORMED_RESPONSE rather than throwing a SyntaxError
  // nobody catches.
  let body: unknown = null;
  const text = await response.text();
  if (text !== "") {
    try {
      body = JSON.parse(text);
    } catch {
      body = null;
    }
  }

  return {
    status: response.status,
    body,
    ok: response.ok,
    retryAfter: response.headers.get("retry-after"),
  };
};

/** A transport that fails the way a network does, for fixtures and tests. */
export function failingTransport(error: AppError): Transport {
  return async () => {
    throw error;
  };
}

export const OFFLINE: AppError = {
  code: TRANSPORT_ERROR.NETWORK,
  message: "",
  status: 0,
};
