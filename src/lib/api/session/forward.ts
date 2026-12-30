/**
 * Everything the panel's server does to a request on its way to the backend,
 * as plain functions.
 *
 * The browser never talks to the backend. It talks to `/api/backend/...` on the
 * panel's own origin, and the panel's server attaches the credential it holds
 * in its own HttpOnly cookies and forwards the call. That is the only shape
 * that satisfies the backend and `security-review` at once: Quarkino is
 * `cookieAuth`, but its cookies are set on **its** origin. A panel served from
 * another origin cannot make the browser send them — and the backend being on
 * the panel's origin is a deployment requirement the base has no business
 * imposing.
 *
 * So the credential stays on the server, and this module is the part
 * of that which can be wrong: which URL a path may reach, which headers go
 * through in each direction, and what counts as a cross-site write. It imports
 * nothing server-only, which is what lets `tests/lib/data-forwarding.test.ts`
 * hold every one of those decisions without a running server.
 */
import { isIP } from "node:net";

import type { BackendConfig } from "./backend.ts";

/**
 * The backend URL a data request may reach, or `null` when it may reach none.
 *
 * The path arrives as the catch-all's segments, already decoded. Each one is
 * re-encoded, so a segment that decoded to `a/b` travels as `a%2Fb` — data,
 * not structure — and `.`/`..` are refused outright rather than normalised,
 * because a traversal is a request nobody legitimate sends.
 *
 * The final check is the one that matters: whatever the path did, the result
 * must be on the configured backend's origin. `//evil.example`, a scheme in a
 * segment, a backslash some parsers read as a slash — all of them either fail
 * to build or build a URL on another origin, and both are `null`.
 */
export function resolveUpstreamUrl(
  segments: readonly string[],
  search: string,
  baseUrl: string,
): URL | null {
  if (segments.length === 0) return null;
  if (segments.some((s) => s === "" || s === "." || s === ".." || /[\u0000-\u001f]/.test(s))) {
    return null;
  }

  let base: URL;
  try {
    base = new URL(baseUrl);
  } catch {
    return null;
  }

  const path = `/${segments.map((s) => encodeURIComponent(s)).join("/")}`;
  let url: URL;
  try {
    // Same resolution as `fetchTransport` always used: an absolute path
    // against the base's origin.
    url = new URL(path, base);
  } catch {
    return null;
  }
  if (url.origin !== base.origin) return null;

  if (search && search !== "?") url.search = search.startsWith("?") ? search : `?${search}`;
  return url;
}

/**
 * A write that did not come from the panel's own pages.
 *
 * The session cookies are `SameSite=Lax`, which already withholds them from a
 * cross-site POST — but this route turns the panel's cookie into the backend's
 * credential, so it is worth a second, independent check. `Sec-Fetch-Site` is
 * sent by every current browser and cannot be set by script; where it is
 * absent (an old client, a test), `Origin` is compared with the host the
 * request arrived at. A read is never refused here: a cross-site GET cannot
 * read the answer, and refusing it would only break a link.
 */
export function isCrossSiteWrite(method: string, headers: Headers, ownOrigin: string): boolean {
  if (method === "GET" || method === "HEAD") return false;

  const site = headers.get("sec-fetch-site");
  if (site) return site !== "same-origin";

  const origin = headers.get("origin");
  if (!origin) return false;
  return origin !== ownOrigin;
}

/**
 * The request headers that are about the *request*, and none that are about
 * the browser.
 *
 * An allowlist: the browser's `cookie` carries the panel's own session and must
 * never reach the backend; `authorization` from the browser would be a way to
 * override the server's credential; `host` and `origin` describe the panel, not
 * the call; and a forwarding header is a claim until `callerAddress` has read it.
 */
const REQUEST_HEADERS = [
  "accept",
  "accept-language",
  "content-type",
  "idempotency-key",
  "if-match",
  "if-none-match",
  "if-modified-since",
  "x-request-id",
] as const;

export function forwardRequestHeaders(incoming: Headers): Headers {
  const out = new Headers();
  for (const name of REQUEST_HEADERS) {
    const value = incoming.get(name);
    if (value !== null) out.set(name, value);
  }
  return out;
}

/**
 * Where the operator is, for the backend's sign-in log, limits and blocks.
 *
 * The backend is called by this server, so without this it sees one address
 * for every operator: a few wrong passwords from one of them block them all.
 *
 * `X-Forwarded-For` is a list each proxy adds to at the end, and a browser can
 * send one of its own. So it is read from the end, past as many entries as
 * there are proxies of ours, and whatever stands before that is somebody's
 * claim and is dropped. One address goes on, never the list.
 */
export function callerAddress(
  config: Pick<BackendConfig, "trustedProxies">,
  incoming: Headers,
): Record<string, string> {
  const hops = config.trustedProxies ?? 0;
  if (hops < 1) return {};
  const seen = (incoming.get("x-forwarded-for") ?? "").split(",").map((one) => one.trim());
  const address = seen.at(-hops);
  return address && isIP(address) ? { "x-forwarded-for": address } : {};
}

/** The header the panel's pages name a workspace in. `WORKSPACE_HEADER` in `transport.ts`. */
const PANEL_WORKSPACE_HEADER = "x-workspace";

/** Wider than any backend's own rule, and nothing that could end a header. */
const WORKSPACE_NAME = /^[A-Za-z0-9_-]{1,64}$/;

/**
 * The workspace a call acts in, under the backend's own header name.
 *
 * `null` when a name was given that cannot be one. The call is then refused,
 * never sent without it: a request with no workspace acts in the default one,
 * and that is somebody else's data under this address.
 */
export function workspaceHeaders(
  config: Pick<BackendConfig, "workspaceHeader">,
  name: string | null | undefined,
): Record<string, string> | null {
  if (!name) return {};
  return WORKSPACE_NAME.test(name) ? { [config.workspaceHeader]: name } : null;
}

export const requestedWorkspace = (headers: Headers): string | null =>
  headers.get(PANEL_WORKSPACE_HEADER);

/**
 * The response headers the browser needs, and never a cookie.
 *
 * `retry-after` is here because a 429 that loses it cannot say how long to wait
 *; `content-disposition` because an export is a download. `set-cookie`
 * is absent on purpose: a backend cookie on the panel's origin is exactly what
 * this route exists to avoid.
 */
const RESPONSE_HEADERS = [
  "content-type",
  "content-disposition",
  "cache-control",
  "etag",
  "last-modified",
  "retry-after",
  "x-request-id",
] as const;

export function forwardResponseHeaders(upstream: Headers): Headers {
  const out = new Headers();
  for (const name of RESPONSE_HEADERS) {
    const value = upstream.get(name);
    if (value !== null) out.set(name, value);
  }
  // A file here may be one a stranger uploaded. Opened at this address it would
  // run as a page of the panel, so it is only ever saved.
  const type = out.get("content-type");
  if (type !== null && !/^(application\/([\w.-]+\+)?json|text\/event-stream)\b/i.test(type)) {
    const named = /;[\s\S]*/.exec(out.get("content-disposition") ?? "")?.[0] ?? "";
    out.set("content-disposition", `attachment${named}`);
    out.set("x-content-type-options", "nosniff");
  }
  return out;
}

/** The credentials the panel holds for the operator, from its own cookies. */
export interface HeldCredentials {
  access?: string;
  refresh?: string;
  /** Proof of a recent re-authentication. Never a session on its own. */
  stepUp?: string;
}

/**
 * What an outbound call presents to the backend.
 *
 * - `access`: every data call, and `/me`. The step-up proof goes with it: any
 *   write may ask for one.
 * - `refresh`: the refresh call — the refresh token and nothing else.
 * - `logout`: both, so a backend that revokes the refresh token on sign-out
 *   can find it.
 */
export function credentialHeaders(
  config: Pick<BackendConfig, "cookieNames">,
  held: HeldCredentials,
  purpose: "access" | "refresh" | "logout",
): Record<string, string> {
  const names = config.cookieNames;
  const pairs: string[] = [];
  if (purpose !== "refresh" && held.access) pairs.push(`${names.access}=${held.access}`);
  if (purpose !== "access" && held.refresh) pairs.push(`${names.refresh}=${held.refresh}`);
  if (purpose === "access" && held.stepUp) pairs.push(`${names.stepUp}=${held.stepUp}`);
  return pairs.length ? { cookie: pairs.join("; ") } : {};
}

/**
 * The refresh call. Quarkino's `/auth/refresh` takes no body and reads the
 * `refresh_token` cookie — the refresh token and nothing else.
 */
export function refreshRequestInit(
  config: Pick<BackendConfig, "cookieNames">,
  held: HeldCredentials,
  device: Record<string, string> = {},
): RequestInit {
  return { method: "POST", headers: { ...device, ...credentialHeaders(config, held, "refresh") } };
}

/**
 * The values of the backend's cookies, out of its `Set-Cookie` lines.
 *
 * Only the `name=value` pair is read; the attributes (`Domain`, `Path`,
 * `Max-Age`) describe the backend's origin and mean nothing for a value the
 * panel is going to keep in its own cookie.
 */
export function upstreamCookieValues(
  setCookies: readonly string[],
  names: BackendConfig["cookieNames"],
): HeldCredentials {
  const out: HeldCredentials = {};
  for (const line of setCookies) {
    const pair = line.split(";", 1)[0] ?? "";
    const eq = pair.indexOf("=");
    if (eq <= 0) continue;
    const name = pair.slice(0, eq).trim();
    const value = pair.slice(eq + 1).trim();
    if (!value) continue;
    if (name === names.access) out.access = value;
    else if (name === names.refresh) out.refresh = value;
    else if (name === names.stepUp) out.stepUp = value;
  }
  return out;
}

/**
 * An error the route produces itself, in the backend's own envelope.
 *
 * The client reads every data response through the adapter, and the adapter
 * reads Quarkino's errors inside `error`. Writing the route's own refusals in
 * the backend's shape means the adapter reads them like any other failure,
 * rather than reporting a malformed response for the one error the panel wrote
 * itself. The message is empty: the words belong to the message catalogue.
 */
export function routeError(code: string, status: number): Response {
  const body = { error: { code, message: "" } };
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

export interface DataRequest {
  method: string;
  segments: readonly string[];
  search: string;
  headers: Headers;
  body: BodyInit | null;
  /** The origin this request arrived at, for the cross-site check. */
  ownOrigin: string;
  /**
   * The language the panel is in, which is the operator's choice and not the
   * browser's. A menu asked for in the browser's language comes back in it.
   */
  language?: string;
  held: HeldCredentials;
}

/**
 * One data request, from the panel's origin to the backend and back.
 *
 * A 401 is passed through untouched. The refresh belongs to the client's
 * `RefreshCoordinator`, which holds one refresh in flight per tab — a server
 * that refreshed on its own would do it once per concurrent request, which is
 * the refresh storm `refresh.ts` exists to prevent.
 */
export async function forwardData(
  request: DataRequest,
  config: BackendConfig | null,
  fetchImpl: typeof fetch = fetch,
): Promise<Response> {
  if (!config) return routeError("BACKEND_NOT_CONFIGURED", 503);

  if (isCrossSiteWrite(request.method, request.headers, request.ownOrigin)) {
    return routeError("FORBIDDEN", 403);
  }

  const url = resolveUpstreamUrl(request.segments, request.search, config.baseUrl);
  if (!url) return routeError("NOT_FOUND", 404);

  const workspace = workspaceHeaders(config, requestedWorkspace(request.headers));
  if (!workspace) return routeError("FORBIDDEN", 403);

  const headers = forwardRequestHeaders(request.headers);
  const added = {
    ...workspace,
    ...credentialHeaders(config, request.held, "access"),
    ...callerAddress(config, request.headers),
  };
  for (const [name, value] of Object.entries(added)) headers.set(name, value);

  if (request.language) headers.set("accept-language", request.language);

  const hasBody = request.method !== "GET" && request.method !== "HEAD" && request.body !== null;
  let upstream: Response;
  try {
    upstream = await fetchImpl(url, {
      method: request.method,
      headers,
      body: hasBody ? request.body : undefined,
      // A streamed request body needs this in Node's fetch; it is ignored when
      // there is no body.
      ...(hasBody ? { duplex: "half" } : {}),
      redirect: "manual",
      cache: "no-store",
    } as RequestInit);
  } catch {
    return routeError(TRANSPORT_ERROR_NETWORK, 502);
  }

  // Not a redirect: what the browser kept is still right, and it has no body to pass on.
  if (upstream.status === 304) {
    return new Response(null, {
      status: 304,
      headers: forwardResponseHeaders(upstream.headers),
    });
  }

  // A redirect is not followed: its target was chosen by the backend and could
  // be anywhere, and the credential must never travel with it.
  if (upstream.status >= 300 && upstream.status < 400) {
    return routeError(TRANSPORT_ERROR_NETWORK, 502);
  }

  return new Response(upstream.body, {
    status: upstream.status,
    headers: forwardResponseHeaders(upstream.headers),
  });
}

/** `TRANSPORT_ERROR.NETWORK`, repeated so this module imports no runtime code. */
const TRANSPORT_ERROR_NETWORK = "NETWORK_ERROR";
