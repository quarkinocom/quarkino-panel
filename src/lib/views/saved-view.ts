/**
 * A saved view: the question an operator asks every morning, kept.
 *
 * `operator-experience` puts it plainly — an operator rebuilding the same
 * filter every morning is the clearest sign a panel does not respect their
 * time. Quarkino already ships the endpoints, so this is rendering an existing
 * capability rather than inventing one. The
 * store below is an interface with two implementations rather than a fetch.
 *
 * Read off `/admin/saved-views/`:
 *
 * - **`query` is an open schema** — `{}` in the spec, no properties. So a view
 *   carries whatever the panel puts in it, which is what makes capturing the
 *   filters *and* the column arrangement in one field possible at all.
 * - **`mine` is on every view**, so owner-only mutation is declared per view
 *   by the server rather than inferred from an identity comparison the client
 *   would get wrong the first time a role changed.
 * - **`isDefault` has its own endpoint**, because making one view the default
 *   is a change to the other views too.
 */
import type { ListQuery } from "../api/list-query.ts";
import type { ColumnPreferences } from "../../hooks/useTablePreferences.tsx";

export type SavedViewScope = "PRIVATE" | "ROLE" | "ALL";

/**
 * What a view restores.
 *
 * Not the whole `ListQuery`: `page` is deliberately absent. An operator who
 * paged to 3 and came back tomorrow wants the view, not page 3 of it, and a
 * view that restored a page number would put them somewhere arbitrary in a
 * list whose contents have changed overnight.
 */
export interface SavedViewState {
  search?: string;
  sort?: ListQuery["sort"];
  filters?: ListQuery["filters"];
  range?: ListQuery["range"];
  pageSize?: number;
  columns?: ColumnPreferences;
}

export interface SavedView {
  id: string;
  resource: string;
  name: string;
  state: SavedViewState;
  scope: SavedViewScope;
  isDefault: boolean;
  /** The server says so per view. Client RBAC is UX; the server refuses anyway. */
  mine: boolean;
}

/** What a screen currently looks like, in the shape a view stores. */
export function captureView(query: ListQuery, columns?: ColumnPreferences): SavedViewState {
  const state: SavedViewState = { pageSize: query.pageSize };
  if (query.search?.trim()) state.search = query.search;
  if (query.sort?.length) state.sort = query.sort;
  if (query.filters && Object.keys(query.filters).length) state.filters = query.filters;
  if (query.range?.from || query.range?.to) state.range = query.range;
  if (columns && Object.keys(columns).length) state.columns = columns;
  return state;
}

/**
 * A view back onto a screen.
 *
 * Always page 1, whatever the caller had. Applying a saved question and
 * leaving the reader on page 4 of the previous answer is the kind of detail
 * that makes a feature feel broken without anyone being able to say why.
 */
export function restoreView(
  view: SavedView,
  defaults: { pageSize: number },
): { query: ListQuery; columns: ColumnPreferences } {
  const { state } = view;
  const query: ListQuery = { page: 1, pageSize: state.pageSize ?? defaults.pageSize };
  if (state.search) query.search = state.search;
  if (state.sort?.length) query.sort = state.sort;
  if (state.filters) query.filters = state.filters;
  if (state.range) query.range = state.range;
  return { query, columns: state.columns ?? {} };
}

/**
 * Whether the screen still asks the view's question.
 *
 * Compares the **question**, not the object. Page number is not part of it —
 * an operator who paged to 3 has not modified the view — and a naive
 * comparison would light the "unsaved changes" indicator the moment somebody
 * scrolled to the second page. An indicator that is always on is one nobody
 * reads, which costs more than not having it.
 */
export function isViewDirty(
  view: SavedView,
  query: ListQuery,
  columns?: ColumnPreferences,
): boolean {
  return stableKey(view.state) !== stableKey(captureView(query, columns));
}

/**
 * A comparable string for a state.
 *
 * Key order is normalised because two objects describing the same question
 * must compare equal however they were assembled — a filter set built by
 * clicking chips in a different order is the same filter set.
 */
function stableKey(state: SavedViewState): string {
  return JSON.stringify(state, (_key, value: unknown) => {
    if (value && typeof value === "object" && !Array.isArray(value)) {
      const record = value as Record<string, unknown>;
      return Object.fromEntries(
        Object.keys(record)
          .sort()
          .map((key) => [key, record[key]]),
      );
    }
    return value;
  });
}

/**
 * Where views live.
 *
 * One seam, two implementations: Quarkino's fork wires this to
 * `/admin/saved-views/`, and a fork with no such endpoint
 * gets `localSavedViewStore`. The component takes the store rather than
 * deciding, which is what AC 4 means by the difference being invisible to the
 * screen.
 *
 * What is **not** invisible, and must not be: a local store is **per browser,
 * not per user**. Saying so is the difference between a limitation and a lie.
 */
export interface SavedViewStore {
  list: (resource: string) => Promise<SavedView[]>;
  create: (view: Omit<SavedView, "id" | "mine">) => Promise<SavedView>;
  update: (
    id: string,
    patch: Partial<Pick<SavedView, "name" | "state" | "scope">>,
  ) => Promise<SavedView>;
  remove: (id: string) => Promise<void>;
  setDefault: (id: string) => Promise<void>;
  /** False for a local store, so a screen can say where these live. */
  shared: boolean;
}
