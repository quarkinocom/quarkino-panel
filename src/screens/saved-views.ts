/**
 * Quarkino's saved views, for any list screen that has them.
 *
 * `/admin/saved-views/` keeps a view's `query` as open JSON and echoes it back
 * untouched (`saved-view.schemas.ts` in the core), so the panel stores its own
 * `SavedViewState` there. What comes back is read field by field: another
 * client may have saved something else, and a view whose question this panel
 * cannot read still opens, on the whole list.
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
import type { ListSort } from "@/lib/api/list-query";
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
export function stateOf(query: unknown): SavedViewState {
  if (!isRecord(query)) return {};
  const state: SavedViewState = {};
  if (typeof query.search === "string" && query.search.trim()) state.search = query.search;
  if (Array.isArray(query.sort) && query.sort.length > 0 && query.sort.every(isSort)) {
    state.sort = query.sort;
  }
  if (isRecord(query.filters) && Object.keys(query.filters).length > 0) {
    state.filters = query.filters;
  }
  if (isRecord(query.range)) {
    const { from, to } = query.range;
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

export const viewOf = (wire: Wire): SavedView => ({
  id: wire.id,
  resource: wire.resource,
  name: wire.name,
  state: stateOf(wire.query),
  scope: wire.scope,
  isDefault: wire.isDefault,
  mine: wire.mine,
});

/**
 * The number the server counted for a view, or null. The server counts a
 * view's `filters` alone, so a view that also searches or keeps a date range
 * would be given a number larger than its list: it gets none.
 */
export function countOf(wire: Wire): number | null {
  const { search, range } = stateOf(wire.query);
  return search || range ? null : (wire.count ?? null);
}

/** Saved views for the list the server calls `resource`. */
export function savedViewsFor(resource: string): SavedViewsBinding {
  return {
    resource,
    source: {
      operation: listSavedViews,
      query: () => ({ resource, pageSize: MOST }),
      pick: (answer: Answer<"listSavedViews">) => answer.views.map(viewOf),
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
        return answer.views.map(viewOf);
      },
      create: async (view) =>
        viewOf(
          (await perform(createSavedView, {
            body: {
              resource: view.resource,
              name: view.name,
              query: view.state,
              scope: view.scope,
              isDefault: view.isDefault,
            } satisfies Body<"createSavedView">,
          })) as Wire,
        ),
      update: async (id, patch) =>
        viewOf(
          (await perform(updateSavedView, {
            params: { id },
            body: {
              ...(patch.name !== undefined ? { name: patch.name } : {}),
              ...(patch.state !== undefined ? { query: patch.state } : {}),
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
