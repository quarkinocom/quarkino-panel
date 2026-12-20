/**
 * Where a production error goes besides the operator's screen.
 *
 * The operator sees `RouteError` with a reference to quote. Until this seam,
 * nobody else learnt anything. A server error was a line in stdout, and a
 * client error was nothing at all: its `digest` is undefined and nothing was
 * sent anywhere. Each fork picks its own tracker, or none, so **the base ships
 * the seam and no vendor**. The reporter is `src/config/error-reporting.ts`,
 * one file, and the base's default sends nothing over the network.
 *
 * Six places feed it, and each says which it is:
 *
 * | kind | from |
 * |---|---|
 * | `server` | `onRequestError` in `src/instrumentation.ts`: a server render, route handler, action or proxy |
 * | `route` | `RouteError`, the boundary inside the shell and the one above it |
 * | `global` | `global-error.tsx`, when the root layout itself threw |
 * | `window` | an error outside React: an event handler, a timer, a script |
 * | `rejection` | a promise nobody awaited |
 * | `action` | an action that failed, was caught, and was told to the operator — a language switch |
 *
 * **What is sent is built from an allowlist, never spread from the error.** It
 * follows the `AppError` model in `security-review`. No headers (the cookie and
 * the authorization are in them), no request body, no form values, and no
 * query string or fragment anywhere: not in the path, and not inside the
 * message or the stack, where a URL with a token in its query is exactly what
 * a failed fetch prints.
 */

export type ErrorKind = "server" | "route" | "global" | "window" | "rejection" | "action";

export interface ErrorReport {
  kind: ErrorKind;
  /**
   * What the operator quotes. Next's digest for an error the server made,
   * which also matches the line in the server's log; generated in the browser
   * for one that happened there, so a client error has a reference too.
   */
  id: string;
  /** Present only when `id` is Next's digest. */
  digest?: string;
  /** The pathname only. Never a query string or a fragment. */
  path: string;
  /** The build that failed. `BUILD_VERSION` at build time, or the package version. */
  version: string;
  /** `TypeError`, `AppError`, … */
  name: string;
  /** Scrubbed and capped. */
  message: string;
  /** Scrubbed and capped. */
  stack?: string;
  /** ISO 8601. */
  at: string;
  /** Server errors only: the method, the route file's path and what kind of work it was. */
  method?: string;
  route?: string;
  routeType?: string;
}

export interface ErrorReporter {
  /** Called once per error. Must not throw; a failure here is swallowed. */
  report(report: ErrorReport): void | Promise<void>;
}

const MESSAGE_LIMIT = 500;
const STACK_LIMIT = 4000;

/** The build that is running, inlined by `next.config.ts`. */
export const BUILD_VERSION = process.env.NEXT_PUBLIC_BUILD_VERSION ?? "unknown";

/**
 * Text with every URL's query string and fragment removed, and anything shaped
 * like a JSON web token replaced.
 *
 * A failed fetch prints its URL, and a URL is where a token, an email address
 * or a search term travels. The path is kept: it says which endpoint failed,
 * which is most of the diagnosis.
 */
export function scrub(text: string): string {
  return text
    .replace(/((?:https?|wss?):\/\/[^\s?#"'`)\]]*)[?#][^\s"'`)\]]*/g, "$1")
    .replace(/(^|[\s("'`])(\/[^\s?#"'`)\]]*)[?#][^\s"'`)\]]*/g, "$1$2")
    .replace(/\beyJ[\w-]+\.[\w-]+\.[\w-]+/g, "[token]");
}

/** A pathname from anything that might be a path, a URL or a path with a query. */
export function pathOnly(value: string): string {
  const cut = value.search(/[?#]/);
  const path = cut === -1 ? value : value.slice(0, cut);
  try {
    return new URL(path, "http://path.invalid").pathname;
  } catch {
    return path;
  }
}

function cap(text: string, limit: number): string {
  return text.length > limit ? `${text.slice(0, limit)}…` : text;
}

/** An 8-character reference, from the platform's randomness rather than `Math.random`. */
export function newReference(): string {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  return `c-${[...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("")}`;
}

/**
 * The report for one error, built field by field.
 *
 * `error` is `unknown` because that is what a rejection hands over. A string,
 * `undefined` and a plain object are all things code has thrown.
 */
export function buildReport(
  error: unknown,
  context: {
    kind: ErrorKind;
    id: string;
    path: string;
    digest?: string;
    method?: string;
    route?: string;
    routeType?: string;
    now?: Date;
  },
): ErrorReport {
  const isError = error instanceof Error;
  const name = isError ? error.name : typeof error;
  const message = isError ? error.message : typeof error === "string" ? error : "";
  const report: ErrorReport = {
    kind: context.kind,
    id: context.id,
    path: pathOnly(context.path),
    version: BUILD_VERSION,
    name: cap(name, 100),
    message: cap(scrub(message), MESSAGE_LIMIT),
    at: (context.now ?? new Date()).toISOString(),
  };
  if (context.digest) report.digest = context.digest;
  if (isError && error.stack) report.stack = cap(scrub(error.stack), STACK_LIMIT);
  if (context.method) report.method = context.method;
  if (context.route) report.route = context.route;
  if (context.routeType) report.routeType = context.routeType;
  return report;
}

/** The digest Next puts on an error it made on the server, if this is one. */
export function digestOf(error: unknown): string | undefined {
  if (typeof error === "object" && error !== null && "digest" in error) {
    const digest = (error as { digest?: unknown }).digest;
    return typeof digest === "string" && digest ? digest : undefined;
  }
  return undefined;
}

/**
 * Send a report and never let the sending break anything.
 *
 * A reporter is the fork's code, and it runs on the page that just failed. If
 * it throws or rejects, the error page must still render. The server awaits
 * the result, because a request that ends before the report is sent may take
 * the report with it; the browser does not wait.
 */
export async function deliver(reporter: ErrorReporter, report: ErrorReport): Promise<void> {
  try {
    await reporter.report(report);
  } catch {
    // Deliberately nothing: see above.
  }
}
