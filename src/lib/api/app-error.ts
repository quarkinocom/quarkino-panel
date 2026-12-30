/**
 * One error type, from the backend's envelope and everything that never
 * reached it.
 *
 * Quarkino nests: `{ error: { code, message, details.fields } }`, 1,461
 * responses. A screen that has to know the envelope is a screen that breaks
 * the day the backend changes it.
 *
 * Quarkino's `message` is *"localized per request"* — so a panel that matched
 * on message text would break the moment an operator switched language. Branch
 * on `code`.
 */

export interface AppError {
  /** Branch on this. Never on `message`. */
  code: string;
  /**
   * Which refusal this is, where the backend names one more precisely than
   * `code`: Quarkino's `auth.access_expired` and `auth.invalid_credentials` are
   * both `UNAUTHORIZED`. The same in every language, so safe to branch on.
   */
  key?: string;
  /** Show this. Never parse it. */
  message: string;
  /**
   * Field-level errors, flattened to addressable paths.
   *
   * Dotted, because `schema-forms` recurses into `GROUP` fields and a nested
   * error has to find the input it belongs to: `address.city`, `items.0.sku`.
   */
  fields?: Record<string, string>;
  /**
   * What the backend said beside the refusal, for a screen that knows this
   * `key` and reads one member of it. Never drawn whole: it can carry internal
   * names.
   */
  details?: Readonly<Record<string, unknown>>;
  /**
   * A request id, where the backend sends one. It correlates the response
   * with a server log line, so it is shown, not swallowed.
   */
  requestId?: string;
  /** The HTTP status, or 0 when the request never got one. */
  status: number;
  /**
   * How long the server asked to be left alone, in whole seconds.
   *
   * Quarkino declares 429 on fourteen operations and the header on none. Read from the **header**, not
   * the envelope, through `retryAfterSeconds` below: never passed through as
   * the header's own text. Absent means the server did not say, which is not
   * the same as zero.
   */
  retryAfterSeconds?: number;
  /**
   * The part of the backend this belongs to is switched off on this
   * installation. Not a missing record and not a failure: asking again changes
   * nothing until someone switches it on. The adapter decides it from the
   * backend's own refusal.
   */
  switchedOff?: boolean;
  /**
   * The record was saved by somebody since it was read here, and this write was
   * refused rather than put over theirs. What helps is reading it again, never
   * sending the same thing twice.
   */
  changedSinceRead?: boolean;
  /**
   * What was asked for is shared by every organisation and run from the
   * instance's own, and the operator is acting in another. Not a missing
   * permission: the same operator may do it from there.
   */
  runElsewhere?: boolean;
  /** When `retryAfterSeconds` is over, in epoch milliseconds. Set by the client. */
  retryAt?: number;
  /**
   * Opening a file or a value had to be written down first and could not be, so
   * nothing was opened. Asking again is safe, and is all there is to do.
   */
  notRecorded?: boolean;
  /** The operator was already told, in a dialog of its own, and chose to stop. */
  told?: boolean;
}

/** Which of `ErrorState`'s kinds an error is. */
export function errorKindOf(
  error: Pick<AppError, "status" | "switchedOff" | "runElsewhere">,
): "error" | "not-found" | "forbidden" | "switched-off" | "run-elsewhere" {
  if (error.switchedOff) return "switched-off";
  if (error.runElsewhere) return "run-elsewhere";
  if (error.status === 403) return "forbidden";
  if (error.status === 404) return "not-found";
  return "error";
}

/**
 * The longest wait the panel will relay, in seconds.
 *
 * A header is a value a server — or anything between it and us — chose, and
 * an interface that locks its own sign-in button for a day on the word of one
 * header is a denial of service we built ourselves. An hour is longer than any
 * lockout the spec describes; past it, the operator is told to wait an hour
 * and the server says again if that was not enough.
 */
export const RETRY_AFTER_CAP_SECONDS = 3600;

/**
 * A `Retry-After` header as whole seconds from `now`, or nothing.
 *
 * RFC 9110 allows two forms, and a backend may use either: a count of seconds
 * (`120`) or an HTTP-date (`Wed, 21 Oct 2026 07:28:00 GMT`). A count is digits
 * and nothing else — `1.5`, `-3` and `30s` are not the grammar and are
 * refused rather than guessed at. A date is rounded **up**, because a button
 * that re-enables a fraction of a second early invites the attempt that
 * extends the lockout. A wait that is already over, or a header that is
 * neither form, is no wait.
 */
export function retryAfterSeconds(
  header: string | null | undefined,
  now: number = Date.now(),
): number | undefined {
  const value = header?.trim();
  if (!value) return undefined;

  let seconds: number;
  if (/^\d+$/.test(value)) {
    seconds = Number(value);
  } else {
    const at = Date.parse(value);
    // `Date.parse` is lenient and would read `2026` as a year; an HTTP-date
    // always names its weekday and its zone, so both are required.
    if (Number.isNaN(at) || !/^[A-Za-z]{3},/.test(value) || !/GMT$/.test(value)) {
      return undefined;
    }
    seconds = Math.ceil((at - now) / 1000);
  }

  if (!Number.isFinite(seconds) || seconds <= 0) return undefined;
  return Math.min(seconds, RETRY_AFTER_CAP_SECONDS);
}

/**
 * The statuses whose `Retry-After` means *come back later*. On a 3xx it means
 * something else — how long to wait before following a redirect — and is not
 * read.
 */
const BACK_OFF_STATUSES = new Set([429, 503]);

/**
 * `error`, carrying the wait its response's `Retry-After` asked for, if any.
 *
 * Applied where a response's headers are still in hand — the data transport
 * and the sign-in route — because an adapter reads an envelope and never sees
 * a header. A copy, so an error built once and shared is not changed under
 * the other holders.
 */
export function withRetryAfter(
  error: AppError,
  header: string | null | undefined,
  now: number = Date.now(),
): AppError {
  if (!BACK_OFF_STATUSES.has(error.status)) return error;
  const seconds = retryAfterSeconds(header, now);
  return seconds === undefined ? error : { ...error, retryAfterSeconds: seconds };
}

/**
 * Codes for the failures that never reached a backend.
 *
 * They exist because AC 7 only works if there is always a `code` to branch on.
 * A caller that has to check `if (error.code)` before switching has been handed
 * the problem back.
 */
export const TRANSPORT_ERROR = {
  /** The request never completed: offline, DNS, refused, CORS. */
  NETWORK: "NETWORK_ERROR",
  /** The request was abandoned — by us, or by a deadline. */
  TIMEOUT: "TIMEOUT",
  /** A response arrived that was not the JSON envelope the backend promises. */
  MALFORMED: "MALFORMED_RESPONSE",
  /** Something threw that we could not classify. Never leaks its own text. */
  UNKNOWN: "UNKNOWN_ERROR",
} as const;

/**
 * Whether nobody knows what became of a write: no answer, or one that did not
 * come from the backend itself. A 5xx that names its refusal **is** an answer:
 * the gateway said no, or nothing was written, and pressing again would be a
 * second attempt and not a question about the first.
 */
export const isUnanswered = (error: unknown): boolean =>
  !isAppError(error) ||
  error.status === 0 ||
  (error.status >= 500 && (error.key === undefined || error.key === "error.internal"));

export function isAppError(value: unknown): value is AppError {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as AppError).code === "string" &&
    typeof (value as AppError).message === "string" &&
    typeof (value as AppError).status === "number"
  );
}

/**
 * Flattens whatever a backend called field errors into dotted paths.
 *
 * Defensive on purpose. Quarkino documents exactly one shape — `details.fields`
 * as `{ fieldName: message }` — but `details` is `additionalProperties: true`,
 * so what arrives is not pinned, and the choice is between guessing narrowly
 * and dropping real errors, or reading the handful of shapes a server
 * plausibly sends.
 *
 * What it does *not* do is pass anything through unread. Every key and value is
 * rebuilt as a string, so a `details` carrying an object, a function or a stack
 * trace cannot arrive at a form input still being one.
 */
export function flattenFields(input: unknown, prefix = ""): Record<string, string> | undefined {
  if (!isRecord(input) && !Array.isArray(input)) return undefined;

  const out: Record<string, string> = {};

  const walk = (value: unknown, path: string): void => {
    if (value === null || value === undefined) return;

    if (typeof value === "string") {
      if (path && value.trim() !== "") out[path] = value;
      return;
    }

    if (typeof value === "number" || typeof value === "boolean") {
      if (path) out[path] = String(value);
      return;
    }

    if (Array.isArray(value)) {
      // Two shapes live here: a list of messages for one field, and a list of
      // records each with their own errors. A list of strings is the first.
      if (value.every((entry) => typeof entry === "string")) {
        const [first] = value.filter((entry) => entry.trim() !== "");
        if (path && first !== undefined) out[path] = first;
        return;
      }
      value.forEach((entry, index) => walk(entry, path ? `${path}.${index}` : String(index)));
      return;
    }

    if (isRecord(value)) {
      for (const [key, nested] of Object.entries(value)) {
        walk(nested, path ? `${path}.${key}` : key);
      }
    }
  };

  walk(input, prefix);
  return Object.keys(out).length > 0 ? out : undefined;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Everything that failed before a backend could answer.
 *
 * A thrown `TypeError: Failed to fetch` and a 500 have to arrive at a screen as
 * the same kind of thing, or every call site grows a second error path — and
 * the second path is the one nobody renders the five states for.
 *
 * The thrown value's own text is deliberately not used as the message. It is
 * written by whatever threw, is not localised, and on some runtimes carries the
 * URL — which is how a token in a query string reaches a screenshot.
 */
export function normaliseTransportError(cause: unknown, fallbackMessage: string): AppError {
  const code = isAbort(cause)
    ? TRANSPORT_ERROR.TIMEOUT
    : isNetwork(cause)
      ? TRANSPORT_ERROR.NETWORK
      : TRANSPORT_ERROR.UNKNOWN;

  return { code, message: fallbackMessage, status: 0 };
}

function isAbort(cause: unknown): boolean {
  return (
    typeof cause === "object" &&
    cause !== null &&
    ((cause as { name?: string }).name === "AbortError" ||
      (cause as { name?: string }).name === "TimeoutError")
  );
}

function isNetwork(cause: unknown): boolean {
  return cause instanceof TypeError;
}
