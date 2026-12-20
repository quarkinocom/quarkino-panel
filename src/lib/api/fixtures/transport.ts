/**
 * A `Transport` that answers from fixtures instead of a network.
 *
 * It plugs into the seam that was left rather than being a special case anywhere:
 * `ApiClient` takes a `Transport`, and this is one. Nothing in the pipeline —
 * not the adapters, not the refresh coordinator, not the cache — knows which
 * one it has. That is what makes AC 5 true rather than aspirational: local
 * development, unit tests and the E2E suite all drive the same fixtures, because
 * there is only one thing to drive.
 *
 * The backend is alpha and not reliably available, so this is not a testing
 * convenience — it is how the panel gets built at all.
 */
import type { AppError } from "../app-error.ts";
import type { ListAdapter } from "../adapter.ts";
import type { RawResponse, Transport } from "../transport.ts";
import {
  FIXTURE_LATENCY,
  type LatencyProfile,
  type PartialResult,
  type ScenarioName,
} from "./scenarios.ts";
import { seedRecords, type DemoRecord } from "./records.ts";

export interface FixtureOptions {
  /** Which of the six situations to answer with. */
  scenario?: ScenarioName;
  /** How long to take. Defaults to `normal`, never to instant — see scenarios.ts. */
  latency?: LatencyProfile;
  /** For `error`: which failure. Defaults to a 500. */
  error?: AppError;
  /** Total records the imaginary server holds. */
  total?: number;
  /**
   * The adapter that will read these answers.
   *
   * A fixture that answers in the normalised shape would test nothing: the
   * adapter is the thing under development, and a fixture that skips it lets a
   * mapping bug through. So the fixture speaks the backend's dialect and the
   * adapter reads it, exactly as it would in production. The envelope is
   * Quarkino's and no longer depends on this option.
   */
  adapter: ListAdapter;
}

const DEFAULT_TOTAL = 57;

/**
 * The failures worth having on hand.
 *
 * One of each failure status, so a screen can be pointed at each one without
 * inventing a payload.
 */
export const FIXTURE_ERRORS: Record<number, AppError> = {
  400: { code: "BAD_REQUEST", message: "The request could not be read.", status: 400 },
  401: { code: "UNAUTHORIZED", message: "Sign in again to continue.", status: 401 },
  403: { code: "FORBIDDEN", message: "This account cannot do that.", status: 403 },
  404: { code: "NOT_FOUND", message: "That record no longer exists.", status: 404 },
  409: { code: "CONFLICT", message: "Someone changed this while you were editing.", status: 409 },
  410: { code: "GONE", message: "That record has been removed permanently.", status: 410 },
  413: { code: "PAYLOAD_TOO_LARGE", message: "That file is too large.", status: 413 },
  415: { code: "UNSUPPORTED_MEDIA_TYPE", message: "That file type is not accepted.", status: 415 },
  422: {
    code: "VALIDATION_FAILED",
    message: "Check the fields marked below.",
    status: 422,
    // Nested on purpose: `schema-forms` recurses into GROUP fields, and a form
    // that has only ever seen a flat field error has not been built either.
    fields: { name: "is required", "address.city": "is required" },
  },
  428: { code: "PRECONDITION_REQUIRED", message: "Confirm before continuing.", status: 428 },
  429: { code: "TOO_MANY_REQUESTS", message: "Too many requests. Wait a moment.", status: 429 },
  500: {
    code: "INTERNAL",
    message: "Something went wrong on the server.",
    status: 500,
    // A request id is what support asks for, so a screen has to have somewhere
    // to show it — which it will not, unless a fixture supplies one.
    requestId: "req_8f2c41ab",
  },
  503: { code: "UNAVAILABLE", message: "The service is not available.", status: 503 },
};

/** A bulk action where some rows failed. Never one aggregate verdict. */
export function partialResult(total = 20, failing = 3): PartialResult {
  const outcomes = seedRecords(total).map((record, index) => {
    const ok = index % Math.ceil(total / failing) !== 0;
    return ok
      ? { id: record.id, ok: true }
      : { id: record.id, ok: false, error: FIXTURE_ERRORS[409] };
  });
  return {
    succeeded: outcomes.filter((o) => o.ok).length,
    failed: outcomes.filter((o) => !o.ok).length,
    outcomes,
  };
}

export function fixtureTransport(options: FixtureOptions): Transport {
  const {
    scenario = "populated",
    latency = scenario === "slow" ? "slow" : "normal",
    total = DEFAULT_TOTAL,
  } = options;

  return async (spec) => {
    await wait(FIXTURE_LATENCY[latency], spec.signal);

    if (scenario === "error") {
      // Thrown rather than returned: an `AppError` thrown by a transport is
      // already normalised, and `ApiClient` passes it through untouched. That
      // is how a fixture simulates a network failure as well as an HTTP one.
      throw options.error ?? FIXTURE_ERRORS[500];
    }

    const pageSize = Number(spec.query?.pageSize ?? spec.query?.limit ?? spec.query?.perPage ?? 25);
    const page = pageFrom(spec.query, pageSize);

    if (scenario === "empty") return envelope([], 0, 1, pageSize);
    if (scenario === "partial") {
      return { ok: true, status: 200, body: partialResult() };
    }

    const effectivePage = scenario === "second-page" ? 2 : page;
    const offset = (effectivePage - 1) * pageSize;
    const remaining = Math.max(0, total - offset);
    const records = seedRecords(Math.min(pageSize, remaining), offset);

    return envelope(records, total, effectivePage, pageSize);
  };
}

/**
 * Wraps records the way the backend would.
 *
 * Quarkino: `{ items, total, page, pageSize }`.
 * Getting this wrong in a fixture would hide an adapter bug rather than expose
 * one, which is the opposite of the point.
 */
function envelope(
  records: DemoRecord[],
  total: number,
  page: number,
  pageSize: number,
): RawResponse {
  const body = { items: records, total, page, pageSize };
  return { ok: true, status: 200, body };
}

function pageFrom(query: Record<string, string> | undefined, pageSize: number): number {
  if (query?.page) return Math.max(1, Number(query.page));
  // The offset dialect, for an endpoint that takes no page at all. A fixture
  // that ignored this would let the adapter's offset arithmetic go
  // unexercised.
  if (query?.offset) return Math.floor(Number(query.offset) / pageSize) + 1;
  return 1;
}

/** Latency that an abort can cut short, so cancellation is exercised too. */
function wait(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms === 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(signal.reason ?? new Error("aborted"));
    });
  });
}
