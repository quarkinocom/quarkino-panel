/**
 * The adapter interface, and what happens when a query asks for something the
 * backend cannot do.
 *
 * Every adapter translates in both directions: a `ListQuery` out to whatever
 * query parameters the endpoint wants, and a response body back to a
 * `ListResult`. Adding another backend is one more implementation of this
 * interface, not a change to a single screen.
 */
import { instantsOf } from "../instant.ts";
import type { AppError } from "./app-error.ts";
import type { ListEndpoint, ListQuery, ListResult } from "./list-query.ts";

/**
 * One adapter per backend, translating in both directions.
 *
 * `data-layer` puts lists and errors in the same module on purpose: they are
 * the two things every screen touches, and a backend that disagrees about one
 * usually disagrees about the other. Adding another backend is one more
 * implementation of this, not a change to a single screen.
 */
export interface ListAdapter {
  /** The backend this adapter speaks for. For diagnostics only. */
  readonly name: string;
  toQuery(query: ListQuery, endpoint: ListEndpoint): Record<string, string>;
  fromResponse<T>(body: unknown, query: ListQuery, endpoint: ListEndpoint): ListResult<T>;
  /**
   * Turns a failing response into the one error type.
   *
   * `status` comes from the transport rather than the body: Quarkino does not
   * send it in the body at all, and the response's own status is the one
   * thing that is always there, because HTTP carried it.
   */
  toAppError(body: unknown, status: number, fallbackMessage: string): AppError;
  /**
   * Whether a refusal means *the session needs refreshing*, rather than that
   * this one request was refused.
   *
   * Not every 401 is about the session: a wrong current password on the
   * account form is one too, and refreshing on it rotates a good credential,
   * sends the wrong password again and then signs the operator out. Which refusals mean what is the backend's
   * vocabulary, so the adapter answers.
   */
  isSessionExpired(error: AppError): boolean;
}

/**
 * Something the query asked for that the endpoint cannot do.
 *
 * Thrown in development, reported and dropped in production. The asymmetry is
 * deliberate: a developer wiring a table to the wrong endpoint should find out
 * immediately, and an operator in the middle of their work should get the
 * records rather than a blank screen because a sort column was not allowed.
 *
 * What is never acceptable is the third option — dropping it silently in both.
 * A sort that quietly does nothing looks exactly like a sort that does not
 * work, and the bug survives for months because nobody can tell.
 */
export class UnsupportedQueryError extends Error {
  // Declared and assigned rather than a constructor parameter property: this
  // module is imported by the test runner through Node's type stripping, which
  // only *removes* types and cannot emit the assignment a parameter property
  // implies. The same rules out enums, namespaces and decorators here.
  readonly backend: string;

  constructor(backend: string, message: string) {
    super(`[${backend}] ${message}`);
    this.name = "UnsupportedQueryError";
    this.backend = backend;
  }
}

/** Overridable so a test can assert both behaviours without faking NODE_ENV. */
export type UnsupportedHandler = (error: UnsupportedQueryError) => void;

const throwIt: UnsupportedHandler = (error) => {
  throw error;
};
const warnIt: UnsupportedHandler = (error) => {
  console.warn(error.message);
};

let handler: UnsupportedHandler = process.env.NODE_ENV === "production" ? warnIt : throwIt;

/** Returns the previous handler, so a caller can restore it. */
export function setUnsupportedHandler(next: UnsupportedHandler): UnsupportedHandler {
  const previous = handler;
  handler = next;
  return previous;
}

export function unsupported(backend: string, message: string): void {
  handler(new UnsupportedQueryError(backend, message));
}

/* ---- Shared translation ------------------------------------------------ */

/**
 * The one sort an endpoint will accept, or nothing.
 *
 * The backend caps at a single column, so this is where a multi-column
 * request meets the ceiling — loudly. It is also where a field outside the
 * endpoint's allowlist is caught, because Quarkino answers 400 to those and a
 * failed request is a worse way to learn than a thrown error in development.
 */
export function resolveSort(
  backend: string,
  query: ListQuery,
  endpoint: ListEndpoint,
): { field: string; dir: "asc" | "desc" } | null {
  const [first, ...dropped] = query.sort ?? [];
  if (!first) return null;

  if (!endpoint.sortable || endpoint.sortable.length === 0) {
    unsupported(backend, `this endpoint does not sort; dropping sort by "${first.field}"`);
    return null;
  }

  if (dropped.length > 0) {
    unsupported(
      backend,
      `only one sort column is supported; keeping "${first.field}" and dropping ` +
        dropped.map((s) => `"${s.field}"`).join(", "),
    );
  }

  if (!endpoint.sortable.includes(first.field)) {
    unsupported(
      backend,
      `"${first.field}" is not sortable here; the endpoint accepts ` +
        `${endpoint.sortable.map((f) => `"${f}"`).join(", ")}`,
    );
    return null;
  }

  return { field: first.field, dir: first.dir };
}

/** Page and size, in whichever pair of parameter names the endpoint uses. */
export function paginationParams(
  backend: string,
  query: ListQuery,
  endpoint: ListEndpoint,
): Record<string, string> {
  const page = Math.max(1, Math.trunc(query.page));
  const asked = Math.max(1, Math.trunc(query.pageSize));
  const pageSize = Math.min(asked, endpoint.maxPageSize ?? asked);
  if (pageSize < asked) {
    unsupported(backend, `this endpoint answers at most ${pageSize} rows a page, not ${asked}`);
  }

  switch (endpoint.pagination) {
    case "page-limit":
      return { page: String(page), limit: String(pageSize) };
    case "page-per-page":
      return { page: String(page), perPage: String(pageSize) };
    case "page-size":
      return { page: String(page), pageSize: String(pageSize) };
    case "limit-offset":
      // The one that is arithmetic rather than a rename. An offset endpoint
      // may take no `page` at all, so a page number that is merely renamed
      // here produces a table that repeats its first page
      // forever and looks like it is working.
      return { limit: String(pageSize), offset: String((page - 1) * pageSize) };
    case "cursor":
      // Forward only: a page number cannot be turned into a cursor, and
      // leaving the cursor out answers with the first page again.
      if (page > 1 && !query.cursor) {
        unsupported(
          backend,
          `this endpoint pages by cursor, so page ${page} cannot be requested without ` +
            `the nextCursor of the page before it`,
        );
      }
      return {
        limit: String(pageSize),
        ...(query.cursor ? { cursor: query.cursor } : {}),
      };
    case "capped":
      // No page parameter exists, so there is nothing to send for one. Asking
      // for a later page is refused rather than answered with the first page
      // again — the failure this makes visible is precisely the one that is
      // otherwise invisible, because a repeated first page looks like data.
      if (page > 1) {
        unsupported(
          backend,
          `this endpoint returns the first ${pageSize} rows and has no page parameter, ` +
            `so page ${page} cannot be requested`,
        );
      }
      return { limit: String(pageSize) };
    default: {
      const exhaustive: never = endpoint.pagination;
      throw new UnsupportedQueryError(backend, `unknown pagination dialect: ${String(exhaustive)}`);
    }
  }
}

/** Filters go through untouched; a backend that rejects one says so itself. */
export function filterParams(query: ListQuery): Record<string, string> {
  const params: Record<string, string> = {};
  for (const [key, value] of Object.entries(query.filters ?? {})) {
    if (value === undefined || value === null || value === "") continue;
    params[key] = Array.isArray(value) ? value.join(",") : String(value);
  }
  return params;
}

/** A date range, under the names this endpoint gives its two ends. */
export function rangeParams(
  backend: string,
  query: ListQuery,
  endpoint: ListEndpoint,
): Record<string, string> {
  const days = query.range ?? {};
  if (!days.from && !days.to) return {};
  if (!endpoint.range) {
    // Dropped in silence, it is a list that says "last week" over every row.
    unsupported(backend, "this endpoint takes no date range, but one was given");
    return {};
  }
  const { from, to } = endpoint.range.instants ? instantsOf(days) : days;
  return {
    ...(from ? { [endpoint.range.from]: from } : {}),
    ...(to ? { [endpoint.range.to]: to } : {}),
  };
}

/**
 * Free text, if this endpoint takes it.
 *
 * Measured, and the reason `search` is not a filter: Quarkino calls the
 * parameter **`q`**, and does not accept it everywhere — 44 of its 131 paged list
 * endpoints. So the endpoint declares whether it searches, and asking one that does not is a
 * refusal rather than a parameter it will ignore.
 *
 * Refused the way every other impossible query is: **thrown in development,
 * warned and dropped in production.** A search box that quietly returns
 * everything is indistinguishable from one that is broken.
 */
export function resolveSearch(
  backend: string,
  query: ListQuery,
  endpoint: ListEndpoint,
): string | null {
  const search = query.search?.trim();
  if (!search) return null;
  if (!endpoint.searchable) {
    unsupported(backend, `this endpoint takes no free-text search, but one was given: "${search}"`);
    return null;
  }
  return search;
}

/** Reads a number out of a response body without trusting it to be one. */
export function readNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return null;
}

/**
 * Assembles the normalised result once each adapter has found its own pieces.
 *
 * `hasMore` is computed from total, page and size rather than read from the
 * body, even where a backend sends it — one derivation is easier to trust than
 * two sources that can disagree, and Quarkino does not send it at all.
 */
export function toListResult<T>(
  items: T[],
  total: number | null,
  page: number,
  pageSize: number,
): ListResult<T> {
  // A backend that sends no total still owes the table a truthful "is there
  // more" — with nothing better to go on, a full page means probably.
  const resolvedTotal = total ?? (page - 1) * pageSize + items.length;
  return {
    items,
    total: resolvedTotal,
    page,
    pageSize,
    hasMore: total === null ? items.length >= pageSize : page * pageSize < resolvedTotal,
  };
}
