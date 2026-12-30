/**
 * The two shapes everything above the adapter is allowed to know about.
 *
 * `data-layer` states the rule: nothing above the adapter knows which backend
 * answered. A DataTable asks for page 2 of 25 sorted by name; what reaches the
 * wire is `?page=2&limit=25` or `?page=2&pageSize=25&sort=name` or
 * `?limit=25&offset=25`, and the screen never finds out which.
 *
 * That is not tidiness. A fork of this base may talk to another backend, and a
 * table that speaks one backend's dialect is a table that fork rewrites.
 */

export interface ListSort {
  field: string;
  dir: "asc" | "desc";
}

/**
 * A request for a page of records.
 *
 * `sort` is an array even though **the backend cannot carry more than one**
 * today — Quarkino takes a single string. The panel is not reshaped by what
 * this month's backend happens to support;
 * the adapter is where that ceiling lives, and it says so out loud rather than
 * dropping the extra columns.
 */
export interface ListQuery {
  page: number;
  pageSize: number;
  sort?: ListSort[];
  /**
   * Free text, and a field of its own rather than a filter.
   *
   * Measured: Quarkino calls it **`q`** (44 lists). Filters go through the
   * adapter untouched — deliberately, because a backend that rejects one says
   * so itself — so a screen sending `q` itself would **silently return
   * everything** against a backend that names it otherwise. No error, no
   * result, just a search box that does nothing. That is the same argument
   * that made `sort` and `range` fields rather than filters.
   *
   * `status` stays a filter, because the adapter should not learn vocabulary
   * it does not need to.
   */
  search?: string;
  filters?: Record<string, unknown>;
  range?: { from?: string; to?: string };
  /**
   * Where a `cursor` endpoint resumes: the last answer's `nextCursor`, unread.
   *
   * It belongs to one exact question, so every operation below that changes the
   * question drops it, and it is never written to the URL.
   */
  cursor?: string;
  /**
   * The figures to answer beside the page, by the names the endpoint has for
   * them. The query's own filters do not narrow them. Never in the URL.
   */
  counts?: readonly string[];
}

/**
 * A page of records, however the backend phrased it.
 *
 * `hasMore` is derived rather than read: Quarkino does not send it, and a table
 * that has to ask the backend's dialect in order to know whether there is a
 * next page has already lost the argument.
 */
export interface ListResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
  /**
   * Only from a `cursor` endpoint: what to send for the next page, `null` on
   * the last. Such an endpoint counts nothing, so `total` is then only what has
   * been seen so far and must not be shown as a total.
   */
  nextCursor?: string | null;
  /** The figures that were asked for. `null`: not counted in time, so not known. */
  counts?: Readonly<Record<string, number | null>>;
}

/**
 * How one endpoint wants to be talked to.
 *
 * A descriptor per endpoint, not per backend, because the backend is not
 * uniform enough to describe once — measured, not assumed: Quarkino keeps its
 * page info in the same three keys everywhere, but names the array of records
 * differently almost everywhere, **90 names** across its lists: `entries`, `items`, `products`,
 * `rates`, `addresses`, `orders`, `wallets`…
 *
 * So an adapter cannot find the records, or name the page size, without being
 * told. The descriptor is the smallest thing that makes that possible.
 */
export interface ListEndpoint {
  /**
   * Which pagination dialect this endpoint speaks.
   *
   * `limit-offset` is the one that is not a rename: a page number has to be
   * multiplied out, and getting that wrong shows up as a table that silently
   * repeats its first page.
   *
   * **`capped` is not a dialect at all.** Some endpoints take a `limit` and no
   * page parameter of any kind — `/admin/search/` with its documented
   * `maximum: 20` among them — and they answer with the first N. There is no second page to ask for. Giving
   * one of them a real dialect to satisfy the type sends a parameter it does
   * not document and gets the first page back again, which is a table that
   * pages forever through the same rows and looks like it is working.
   *
   * **`cursor` goes forward only.** The next page is reached with the
   * `nextCursor` of the one before it, never by its number, so a page beyond
   * the first without a cursor is refused like a capped one's.
   */
  pagination: "page-limit" | "page-per-page" | "page-size" | "limit-offset" | "cursor" | "capped";
  /**
   * Where the records live in the response body.
   *
   * Quarkino has no default worth having, so its adapter reports an omitted
   * one rather than guessing.
   */
  itemsKey?: string;
  /**
   * The fields this endpoint will sort by. **A closed list, not a hint.**
   *
   * Quarkino documents it as an enum per endpoint and answers 400 to anything
   * else, so an adapter that passes a field through unchecked has turned a
   * mistake a developer could see into a failed request an operator sees.
   * Omitted means the endpoint does not sort at all.
   */
  sortable?: readonly string[];
  /**
   * Whether this endpoint takes free text at all.
   *
   * Only 44 of Quarkino's 131 paged lists accept `q`, so a search box is drawn from this rather than assumed —
   * the same rule `sortable` follows, and for the same reason: a control that
   * cannot work should not be offered.
   */
  searchable?: boolean;
  /**
   * What this endpoint calls the two ends of a date range. Omitted means it
   * takes none.
   *
   * Most of Quarkino's lists say `createdFrom`/`createdTo`; others filter on
   * the date they are about (`occurredFrom`, `issuedFrom`), and some on none.
   */
  range?: {
    readonly from: string;
    readonly to: string;
    /** It takes instants and not days: the ones the first day begins at and the last one ends at. */
    readonly instants?: true;
  };
  /** The largest page the endpoint answers. A bigger one is a 400, so it is never sent. */
  maxPageSize?: number;
}

/**
 * A query for a list that does not own the URL.
 *
 * `useListQueryUrl` is the right tool for a *screen's* list, because a filtered
 * list should be a link somebody can send. It is the wrong tool for a list
 * inside a detail tab: opening the tab would rewrite the query the detail page
 * arrived on. Two spikes hit that within minutes of each other and each
 * hand-wrote `{ page: 1, pageSize: 10 }`, which is how a default ends up
 * being three different numbers in three places.
 */
export const emptyListQuery = (pageSize = 25): ListQuery => ({ page: 1, pageSize });

/* ---- Changing a query ---------------------------------------------------
 *
 * The operations a list screen performs on its own query, in one place rather
 * than re-derived per screen. Two of them carry a rule that is easy to forget
 * and invisible when forgotten:
 *
 * - **Re-sorting resets to page 1.** Page 4 of the old order is not page 4 of
 *   the new one; keeping the number shows the operator a page of records that
 *   answers no question they asked.
 * - **Changing the page size resets too**, for the same reason: record 60 is
 *   on page 3 at 25 a page and page 7 at 10.
 *
 * They live here rather than in the table because they are operations on the
 * normalised contract, and the detail shell, the saved view and the exporter
 * all need the same ones.
 */

/** How many pages a total divides into. Always at least one, so an empty list still has a page 1. */
export function pageCount(total: number, pageSize: number): number {
  if (pageSize <= 0) return 1;
  return Math.max(1, Math.ceil(total / pageSize));
}

/**
 * Whether this query is asking a narrower question than "everything".
 *
 * What it decides: an empty result under a filter means *nothing matched*,
 * and an empty result without one means *there is nothing*. Those get
 * different words and a different next action, and only the query can tell
 * them apart.
 *
 * An empty string counts as no filter — a cleared search box is not a filter,
 * and treating it as one tells an operator their empty list is their own fault.
 */
export function isFiltered(query: ListQuery): boolean {
  if (query.search?.trim()) return true;
  if (query.range?.from || query.range?.to) return true;
  return Object.values(query.filters ?? {}).some(
    (value) => value !== undefined && value !== null && value !== "",
  );
}

/** The current direction for a field, or nothing if it is not the sorted one. */
export function sortDirectionFor(query: ListQuery, field: string): "asc" | "desc" | undefined {
  return query.sort?.find((sort) => sort.field === field)?.dir;
}

/**
 * The three-state cycle: unsorted → ascending → descending → unsorted.
 *
 * Returning to unsorted matters more here than in a spreadsheet. The
 * backend sorts by no more than one column, so a two-state toggle would leave an
 * operator no way back to the endpoint's own default order — which is often
 * the meaningful one (newest first, most urgent first).
 */
export function nextSortDirection(current?: "asc" | "desc"): "asc" | "desc" | undefined {
  if (current === "asc") return "desc";
  if (current === "desc") return undefined;
  return "asc";
}

/** The same question from its beginning: page 1, and no cursor left from the old one. */
function fromStart(query: ListQuery): ListQuery {
  const next = { ...query, page: 1 };
  delete next.cursor;
  return next;
}

/** Sort by one field, or clear sorting. Returns to page 1. */
export function withSort(query: ListQuery, field: string, dir?: "asc" | "desc"): ListQuery {
  const next = fromStart(query);
  if (!dir) {
    delete next.sort;
    return next;
  }
  // One field, replacing whatever was there. `ListQuery.sort` is an array
  // because the panel should not be reshaped by what this month's backends
  // support — but a UI that offers a second sort column today would be
  // offering something no adapter can express.
  return { ...next, sort: [{ field, dir }] };
}

/** Search for something else. Returns to page 1 — page 3 of the old results is nothing. */
export function withSearch(query: ListQuery, search: string): ListQuery {
  const next = fromStart(query);
  if (!search.trim()) {
    delete next.search;
    return next;
  }
  return { ...next, search };
}

/** Set or clear one filter. Returns to page 1, for the same reason. */
export function withFilter(query: ListQuery, key: string, value: unknown): ListQuery {
  const filters = { ...(query.filters ?? {}) };
  if (
    value === undefined ||
    value === null ||
    value === "" ||
    (Array.isArray(value) && !value.length)
  ) {
    delete filters[key];
  } else {
    filters[key] = value;
  }
  const next = fromStart(query);
  if (Object.keys(filters).length) next.filters = filters;
  else delete next.filters;
  return next;
}

/**
 * A filter just set clears the ones the server will not take with it, by key:
 * `{ folder: ["unfiled"] }` drops "unfiled" once a folder is chosen. Only a
 * filter that changed wins; one already set is left as it was.
 */
export function withoutExcluded(
  before: ListQuery,
  next: ListQuery,
  excludes: Readonly<Record<string, readonly string[]>>,
): ListQuery {
  const filters = { ...(next.filters ?? {}) };
  let dropped = false;
  for (const [key, others] of Object.entries(excludes)) {
    const value = filters[key];
    if (value === undefined || value === "" || value === before.filters?.[key]) continue;
    for (const other of others) {
      if (other in filters) {
        delete filters[other];
        dropped = true;
      }
    }
  }
  if (!dropped) return next;
  const out = { ...next };
  if (Object.keys(filters).length) out.filters = filters;
  else delete out.filters;
  return out;
}

/** Set or clear the date range. */
export function withRange(query: ListQuery, range: { from?: string; to?: string }): ListQuery {
  const next = fromStart(query);
  if (range.from || range.to) next.range = range;
  else delete next.range;
  return next;
}

/**
 * Back to no question at all, keeping the page size.
 *
 * Page size is a preference about the screen and not part of the question, so
 * clearing a filter set should not also undo the operator's choice to see a
 * hundred rows.
 */
export function clearedQuery(query: ListQuery): ListQuery {
  return { page: 1, pageSize: query.pageSize };
}

export function withPage(query: ListQuery, page: number): ListQuery {
  return { ...fromStart(query), page: Math.max(1, page) };
}

export function withPageSize(query: ListQuery, pageSize: number): ListQuery {
  return { ...fromStart(query), pageSize };
}

/**
 * Which of a screen's intended sort fields the endpoint will actually accept.
 *
 * The intersection, not the intent. Quarkino answers 400 to a field outside
 * its per-endpoint enum — so a control drawn from intent alone is a control that cannot work.
 */
export function acceptedSortFields(
  endpoint: ListEndpoint,
  wanted: readonly string[],
): readonly string[] {
  if (!endpoint.sortable) return [];
  return wanted.filter((field) => endpoint.sortable!.includes(field));
}

/* ---- A query in the URL -------------------------------------------------
 *
 * What makes a list restorable *and* shareable, and they are the same problem.
 * Returning from a detail page preserves the list's filters;
 * filters only survive a navigation if they were in the URL to begin with. The
 * same serialisation is what lets an operator send a colleague the exact list
 * they are looking at, which is the thing spreadsheets get right and panels
 * usually do not.
 *
 * Deliberately terse keys and omitted defaults. A URL is read by people and
 * pasted into chat windows; `?page=2` beats
 * `?page=2&pageSize=25&sort=&filters=%7B%7D`.
 */

const SORT_PARAM = "sort";
const FILTER_PREFIX = "f.";

/** Every fixed key `listQueryToParams` writes. `f.`-prefixed ones are open. */
const LIST_QUERY_PARAMS: ReadonlySet<string> = new Set([
  "page",
  "pageSize",
  "q",
  SORT_PARAM,
  "from",
  "to",
]);

/**
 * Whether a URL parameter is one a `ListQuery` owns.
 *
 * Exists because `listQueryToParams` builds a **fresh** `URLSearchParams`, so
 * anything writing its result back to the address bar destroys every parameter
 * beside it. That was not theoretical: `SavedViews` documents `activeId` as
 * "the id in the URL, so a view is linkable", and typing one character into
 * the search box removed it. A list screen's scope is the second such value,
 * and there will be more — a screen owns parameters a list query has never
 * heard of.
 *
 * A predicate rather than a merge helper, because the two callers want
 * opposite things: `useListQueryUrl` is editing a URL that already exists and
 * must keep what it does not own, while `listHref` is *building* one from a
 * query alone and has nothing to keep.
 */
export function isListQueryParam(name: string): boolean {
  return LIST_QUERY_PARAMS.has(name) || name.startsWith(FILTER_PREFIX);
}

/** Serialise a query into search params, leaving defaults out. */
export function listQueryToParams(
  query: ListQuery,
  defaults: { pageSize?: number } = {},
): URLSearchParams {
  const params = new URLSearchParams();
  if (query.page > 1) params.set("page", String(query.page));
  if (query.pageSize !== (defaults.pageSize ?? query.pageSize)) {
    params.set("pageSize", String(query.pageSize));
  }
  if (query.search) params.set("q", query.search);
  const sort = query.sort?.[0];
  // `-field` for descending, which is the form Quarkino's own `sort` takes —
  // one convention rather than one for the wire and another for the URL.
  if (sort) params.set(SORT_PARAM, sort.dir === "desc" ? `-${sort.field}` : sort.field);
  if (query.range?.from) params.set("from", query.range.from);
  if (query.range?.to) params.set("to", query.range.to);
  for (const [key, value] of Object.entries(query.filters ?? {})) {
    if (value === undefined || value === null || value === "") continue;
    params.set(`${FILTER_PREFIX}${key}`, String(value));
  }
  return params;
}

/**
 * Read one back, filling in whatever the URL did not say.
 *
 * Every value is parsed rather than trusted: a URL is user input, and a
 * `?page=-4` or a `?pageSize=100000` arrives from a typo as readily as from an
 * attack. A page below one becomes one; a page size outside the allowed set
 * falls back to the default rather than asking a server for a hundred thousand
 * records.
 */
export function listQueryFromParams(
  params: URLSearchParams,
  defaults: { page?: number; pageSize: number; pageSizes?: readonly number[] },
): ListQuery {
  const page = Math.max(1, Number(params.get("page")) || (defaults.page ?? 1));

  const requested = Number(params.get("pageSize"));
  const pageSize =
    Number.isInteger(requested) &&
    requested > 0 &&
    (!defaults.pageSizes || defaults.pageSizes.includes(requested))
      ? requested
      : defaults.pageSize;

  const query: ListQuery = { page, pageSize };

  const search = params.get("q");
  if (search) query.search = search;

  const sort = params.get(SORT_PARAM);
  if (sort) {
    query.sort = sort.startsWith("-")
      ? [{ field: sort.slice(1), dir: "desc" }]
      : [{ field: sort, dir: "asc" }];
  }

  const from = params.get("from") ?? undefined;
  const to = params.get("to") ?? undefined;
  if (from || to) query.range = { from, to };

  const filters: Record<string, unknown> = {};
  for (const [key, value] of params.entries()) {
    if (key.startsWith(FILTER_PREFIX) && value !== "")
      filters[key.slice(FILTER_PREFIX.length)] = value;
  }
  if (Object.keys(filters).length) query.filters = filters;

  return query;
}

/** The list's own URL, for a detail page's way back. */
export function listHref(
  pathname: string,
  query: ListQuery,
  defaults?: { pageSize?: number },
): string {
  const params = listQueryToParams(query, defaults);
  const search = params.toString();
  return search ? `${pathname}?${search}` : pathname;
}
