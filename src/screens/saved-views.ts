/**
 * Quarkino's saved views, for any list screen that has them.
 *
 * `/admin/saved-views/` names a view's `query` as `{ filters, sort, columns }`:
 * `filters` holds the list's own query parameters (checked against the list on
 * save, 422 at `query.filters.<name>`) and `sort` the list's own `sort` string.
 * The panel writes that shape, with the search and the date range as the
 * list's own parameters, so the server can count a view by running its list.
 * What comes back is read field by field: another client, or this panel before
 * the shape was named, may have saved something else, and a view whose
 * question this panel cannot read still opens, on the whole list.
 *
 * The core accepts these resources: users, orders, entries, submissions,
 * coupons, taxonomies, media, forms, specs, cases, case_documents, ugc,
 * public_profiles, and reports (`admin-resources.ts`). Any other is a 400.
 */
import {
  createSavedView,
  deleteSavedView,
  listSavedViews,
  makeSavedViewDefault,
  updateSavedView,
} from "@/lib/api/generated/quarkino-operations";
import type { ListEndpoint, ListSort } from "@/lib/api/list-query";
import type { Operation } from "@/lib/api/operations";
import type { Answer, Body } from "@/lib/api/shapes";
import type { SavedViewsBinding } from "@/lib/pages/binding";
import type { SavedView, SavedViewState } from "@/lib/views/saved-view";

type Wire = Answer<"listSavedViews">["views"][number];

/** The most views one list shows: the most one request may ask for. */
const MOST = "100";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isSort = (value: unknown): value is ListSort =>
  isRecord(value) &&
  typeof value.field === "string" &&
  (value.dir === "asc" || value.dir === "desc");

/**
 * What of a stored `query` this panel can ask again, in the shape
 * `captureView` writes: an empty search, sort, filter set or range is left out
 * rather than kept, or a view would read as changed the moment it is chosen.
 */
export function stateOf(query: unknown, list?: ListEndpoint): SavedViewState {
  if (!isRecord(query)) return {};
  const state: SavedViewState = {};
  const filters = isRecord(query.filters) ? { ...query.filters } : {};
  // The named shape keeps the search and the range among the list's own parameters.
  const named = {
    search: list?.searchable ? take(filters, "q") : undefined,
    from: list?.range ? take(filters, list.range.from) : undefined,
    to: list?.range ? take(filters, list.range.to) : undefined,
  };
  const search = named.search ?? query.search;
  if (typeof search === "string" && search.trim()) state.search = search;
  if (Array.isArray(query.sort) && query.sort.length > 0 && query.sort.every(isSort)) {
    state.sort = query.sort;
  } else if (typeof query.sort === "string" && /^-?\w+$/.test(query.sort)) {
    state.sort = [
      query.sort.startsWith("-")
        ? { field: query.sort.slice(1), dir: "desc" }
        : { field: query.sort, dir: "asc" },
    ];
  }
  if (Object.keys(filters).length > 0) state.filters = filters;
  const asked =
    named.from !== undefined || named.to !== undefined
      ? { from: named.from, to: named.to }
      : query.range;
  if (isRecord(asked)) {
    const { from, to } = asked;
    const range = {
      ...(typeof from === "string" && from ? { from } : {}),
      ...(typeof to === "string" && to ? { to } : {}),
    };
    if (range.from || range.to) state.range = range;
  }
  if (typeof query.pageSize === "number" && Number.isInteger(query.pageSize)) {
    state.pageSize = query.pageSize;
  }
  return state;
}

/** One key out of a filter set, and gone from it. */
function take(filters: Record<string, unknown>, key: string): unknown {
  const value = filters[key];
  delete filters[key];
  return value;
}

/**
 * A view's question as the server names it. A search or a range the list does
 * not take stays beside the named keys, where the server keeps it and does not
 * count it; the columns are the panel's own and are not sent.
 */
export function queryOf(state: SavedViewState, list?: ListEndpoint): Record<string, unknown> {
  const filters: Record<string, unknown> = { ...state.filters };
  const extra: Record<string, unknown> = {};
  if (state.search) {
    if (list?.searchable) filters.q = state.search;
    else extra.search = state.search;
  }
  if (state.range) {
    if (list?.range) {
      if (state.range.from) filters[list.range.from] = state.range.from;
      if (state.range.to) filters[list.range.to] = state.range.to;
    } else extra.range = state.range;
  }
  const [first] = state.sort ?? [];
  return {
    ...(Object.keys(filters).length > 0 ? { filters } : {}),
    ...(first ? { sort: first.dir === "desc" ? `-${first.field}` : first.field } : {}),
    ...(state.pageSize ? { pageSize: state.pageSize } : {}),
    ...extra,
  };
}

export const viewOf = (wire: Wire, list?: ListEndpoint): SavedView => ({
  id: wire.id,
  resource: wire.resource,
  name: wire.name,
  state: stateOf(wire.query, list),
  scope: wire.scope,
  isDefault: wire.isDefault,
  mine: wire.mine,
});

/**
 * The number the server counted for a view, or null. The server counts a
 * view's `filters` alone, so a view that keeps a search or a date range beside
 * them would be given a number larger than its list: it gets none.
 */
export function countOf(wire: Wire): number | null {
  const query = isRecord(wire.query) ? wire.query : {};
  return "search" in query || "range" in query ? null : (wire.count ?? null);
}

/**
 * The tabs the design draws over a list the server keeps no views for: each a
 * name under the screen's `words` and the filters it sets, counted by asking
 * `operation`, which is left out for a list that has no total.
 *
 * `everything` names the first tab where the server answers only a part until
 * it is asked for the rest.
 */
export const fixedTabs = (
  resource: string,
  operation: Operation | undefined,
  tabs: Readonly<Record<string, Readonly<Record<string, string>>>>,
  everything?: string,
): SavedViewsBinding => ({
  resource,
  ...(everything && { everything }),
  presets: {
    operation,
    items: Object.entries(tabs).map(([word, filters]) => ({
      id: word,
      label: word,
      filters: () => filters,
    })),
  },
});

/** Saved views for the list the server calls `resource`, which `list` asks. */
export function savedViewsFor(
  resource: string,
  list?: ListEndpoint,
): SavedViewsBinding & Required<Pick<SavedViewsBinding, "source" | "store">> {
  const read = (wire: Wire) => viewOf(wire, list);
  return {
    resource,
    source: {
      operation: listSavedViews,
      query: () => ({ resource, pageSize: MOST }),
      pick: (answer: Answer<"listSavedViews">) => answer.views.map(read),
    },
    // A second read, so the tabs are drawn before the server has run each view's list.
    counts: {
      operation: listSavedViews,
      query: () => ({ resource, pageSize: MOST, withCounts: "true" }),
      pick: (answer: Answer<"listSavedViews">) =>
        Object.fromEntries(answer.views.map((wire) => [wire.id, countOf(wire)])),
    },
    store: (perform) => ({
      shared: true,
      list: async () => {
        const answer = (await perform(listSavedViews, {
          query: { resource, pageSize: MOST },
        })) as Answer<"listSavedViews">;
        return answer.views.map(read);
      },
      create: async (view) =>
        read(
          (await perform(createSavedView, {
            body: {
              resource: view.resource,
              name: view.name,
              query: queryOf(view.state, list),
              scope: view.scope,
              isDefault: view.isDefault,
            } satisfies Body<"createSavedView">,
          })) as Wire,
        ),
      update: async (id, patch) =>
        read(
          (await perform(updateSavedView, {
            params: { id },
            body: {
              ...(patch.name !== undefined ? { name: patch.name } : {}),
              ...(patch.state !== undefined ? { query: queryOf(patch.state, list) } : {}),
              ...(patch.scope !== undefined ? { scope: patch.scope } : {}),
            } satisfies Body<"updateSavedView">,
          })) as Wire,
        ),
      remove: async (id) => {
        await perform(deleteSavedView, { params: { id } });
      },
      setDefault: async (id) => {
        await perform(makeSavedViewDefault, { params: { id } });
      },
    }),
  };
}
