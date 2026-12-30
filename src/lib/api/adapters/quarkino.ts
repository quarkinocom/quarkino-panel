/**
 * Quarkino Core.
 *
 * Two request dialects, many response shapes.
 *
 * 131 list endpoints take `page`+`pageSize`, and 97 of them take `sort`. Six
 * more (deposits, wallet entries, broadcast deliveries) go by `cursor`. But the array of records is named per endpoint: `entries`,
 * `items`, `products`, `rates`, `addresses`, `orders`, `wallets`, `fields`,
 * `zones`… **90 distinct keys.** There is no default worth
 * guessing, so `itemsKey` is required here in practice, and a missing one is
 * reported rather than assumed.
 *
 * `sort` is a single string with a `-` prefix for descending, drawn from a
 * closed enum that differs per endpoint. The spec is explicit: *"Only the
 * values listed here are accepted; anything else is a 400."* So an endpoint's
 * allowlist is checked here, before the request leaves — a thrown error in
 * development is a better way to learn than a failed request in front of an
 * operator.
 */
import {
  filterParams,
  paginationParams,
  rangeParams,
  readNumber,
  resolveSort,
  toListResult,
  unsupported,
  type ListAdapter,
  resolveSearch,
} from "../adapter.ts";
import type { ListEndpoint, ListQuery, ListResult } from "../list-query.ts";
import {
  RETRY_AFTER_CAP_SECONDS,
  TRANSPORT_ERROR,
  flattenFields,
  isRecord,
  type AppError,
} from "../app-error.ts";

const NAME = "quarkino";

/** The key a route of a switched-off feature is refused with (`feature.not_found`, 404). */
const FEATURE_OFF_KEY = "feature.not_found";

/** A write that named the version it was read at, over a newer one (409). */
const CHANGED_KEY = "common.changed_since_read";

/**
 * The refusals of what only the instance's own organisation runs (403). Every
 * module has a key of its own for it, and they all end in one of these.
 */
const RUN_ELSEWHERE = /(?:instance_only|_are_the_instances)$/;

/** What had to be recorded before it was shown, and was not (503). */
const NOT_RECORDED = /_not_recorded$/;

/**
 * The 401s that are about the session, by `error.key`. The backend's guide
 * names these two as the only ones to refresh on; any other key (a wrong
 * current password, a wrong second factor) is about the request itself.
 */
const SESSION_EXPIRED_KEYS = new Set([
  "auth.access_expired",
  "auth.missing_or_invalid_access_token",
]);

export const quarkinoAdapter: ListAdapter = {
  name: NAME,

  toQuery(query: ListQuery, endpoint: ListEndpoint): Record<string, string> {
    const params: Record<string, string> = {
      ...paginationParams(NAME, query, endpoint),
      ...filterParams(query),
      ...rangeParams(NAME, query, endpoint),
    };

    const sort = resolveSort(NAME, query, endpoint);
    if (sort) {
      // `-createdAt` is descending. The prefix is the whole grammar.
      params.sort = sort.dir === "desc" ? `-${sort.field}` : sort.field;
    }

    // `q`, documented as as-you-type with prefix
    // matching on the last token, which is why the bar debounces short.
    const search = resolveSearch(NAME, query, endpoint);
    if (search) params.q = search;

    // The figures over a list, by name: answered beside the page.
    if (query.counts?.length) params.counts = query.counts.join(",");

    return params;
  },

  fromResponse<T>(body: unknown, query: ListQuery, endpoint: ListEndpoint): ListResult<T> {
    const envelope = isRecord(body) ? body : {};

    if (!endpoint.itemsKey) {
      unsupported(
        NAME,
        "no itemsKey given, and this backend names the records differently on almost " +
          "every endpoint — there is nothing sensible to guess",
      );
    }

    const key = endpoint.itemsKey ?? "items";
    const raw = envelope[key];

    if (!Array.isArray(raw)) {
      unsupported(NAME, `no array at "${key}" in the response; returning an empty page`);
      return toListResult<T>([], 0, query.page, query.pageSize);
    }

    // `{ items, nextCursor, limit }`: no page and no total. `nextCursor` is the
    // only truth about whether there is more; a full last page is still last.
    if (endpoint.pagination === "cursor") {
      const nextCursor =
        typeof envelope.nextCursor === "string" && envelope.nextCursor ? envelope.nextCursor : null;
      const limit = readNumber(envelope.limit) ?? query.pageSize;
      return {
        ...toListResult<T>(raw as T[], null, query.page, limit),
        hasMore: nextCursor !== null,
        nextCursor,
      };
    }

    // Page info sits at the top level beside the records, in the same three
    // keys on the paged endpoints. No `hasMore` — it is derived.
    const pageSize = readNumber(envelope.pageSize) ?? query.pageSize;
    const page = readNumber(envelope.page) ?? query.page;
    const total = readNumber(envelope.total);

    const result = toListResult<T>(raw as T[], total, page, pageSize);
    // One that could not be counted in time is `null`, and stays unknown.
    if (isRecord(envelope.counts) && query.counts?.length) {
      result.counts = Object.fromEntries(
        Object.entries(envelope.counts).map(([name, count]) => [name, readNumber(count) ?? null]),
      );
    }
    return result;
  },

  /**
   * `{ error: { code, message, details: { fields } } }`.
   *
   * No `reqId` and no status in the body — the transport's status is the only
   * one there is. `details.fields` is documented as a flat `{ field: message }`
   * map, which is the one shape the spec commits to.
   *
   * The message is *"localized per request"*, which is the sharpest reason in
   * the spec for AC 7: a panel that matched on message text would break the
   * moment an operator switched language.
   */
  toAppError(body: unknown, status: number, fallbackMessage: string): AppError {
    const envelope = isRecord(body) ? body : {};
    const inner = isRecord(envelope.error) ? envelope.error : null;

    if (!inner) {
      return { code: TRANSPORT_ERROR.MALFORMED, message: fallbackMessage, status };
    }

    const code = typeof inner.code === "string" && inner.code ? inner.code : null;
    const message =
      typeof inner.message === "string" && inner.message.trim() !== "" ? inner.message : null;

    if (!code && !message) {
      return { code: TRANSPORT_ERROR.MALFORMED, message: fallbackMessage, status };
    }

    const error: AppError = {
      code: code ?? TRANSPORT_ERROR.UNKNOWN,
      message: message ?? fallbackMessage,
      status,
    };

    if (typeof inner.key === "string" && inner.key) error.key = inner.key;
    // A route of a switched-off feature answers 404 with this key: the part is
    // off on this install, which is not the same as a record that is gone.
    if (error.key === FEATURE_OFF_KEY) error.switchedOff = true;
    if (error.key === CHANGED_KEY) error.changedSinceRead = true;
    if (status === 403 && error.key && RUN_ELSEWHERE.test(error.key)) error.runElsewhere = true;
    if (status === 503 && error.key && NOT_RECORDED.test(error.key)) error.notRecorded = true;

    // `details` is `additionalProperties: true`, so it can carry more than
    // fields. Only the declared members are read; the rest is left where it
    // is, because `security-review` says details must not be rendered blindly
    // — it can carry internal field names. In particular `details` itself is
    // never read as a map of fields: `retryAfterSeconds` and `fieldKeys` sit
    // beside `fields`, and would each arrive as an error on a form input.
    const details = isRecord(inner.details) ? inner.details : null;
    const fields = flattenFields(details?.fields);
    if (fields) error.fields = fields;
    // Kept beside the key that says what is in it: a screen that branches on the
    // key reads its own member, and nothing draws the rest.
    if (error.key && details) error.details = details;

    // The same number as the `Retry-After` header, which wins where it is read
    // (`withRetryAfter`). Bounded the same way, on the same argument.
    const wait = details?.retryAfterSeconds;
    if (typeof wait === "number" && Number.isFinite(wait) && wait > 0) {
      error.retryAfterSeconds = Math.min(Math.ceil(wait), RETRY_AFTER_CAP_SECONDS);
    }

    return error;
  },

  isSessionExpired(error: AppError): boolean {
    return error.status === 401 && error.key !== undefined && SESSION_EXPIRED_KEYS.has(error.key);
  },
};
