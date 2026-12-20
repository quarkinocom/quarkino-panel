/**
 * A named subset of a list, and the two decisions the strip of them makes.
 *
 * Kept out of `list-shell.tsx` for the reason `summary-figure.ts` and
 * `data-table-window.ts` are: the arithmetic is where the defects live and a
 * test can hold it without a DOM.
 *
 * ## A scope is a filter on the wire and never a filter in the panel
 *
 * Measured across both specs before deciding: **14 list endpoints select a
 * subset by a dedicated query parameter** — six in one product
 * (`?status=DRAFT|PUBLISHED|ARCHIVED`, `?trashed=`, three further `?status=`
 * enums) and eight in the other, three of which spell the parameter `scope`
 * outright. So the wire has the concept, the adapter already carries it
 * through `ListQuery.filters` untouched, and nothing here needs to learn a
 * parameter name.
 *
 * What a scope must **not** be is a member of `ListQuery`, and the reason is
 * that three functions in `src/lib/api/list-query.ts` already read a meaning
 * into everything in it:
 *
 * | | what it decides | why a scope sits outside it |
 * |---|---|---|
 * | `isFiltered` | whether an empty result reads *nothing matched* or *there is nothing* | an empty trash **is** empty, and every scope but the first would otherwise blame the operator's own filters |
 * | `clearedQuery` | what *clear all* throws away | *clear all* would silently move the operator to a different list |
 * | `captureView` | what a saved view remembers | a saved view is a question asked **within** a scope; baked in, every view is welded to one tab |
 *
 * So the shell takes the active scope as a controlled prop, the caller merges
 * it into the request at the last moment, and `ListQuery` grows nothing.
 */

/**
 * Where a scope came from, and it is a declaration rather than a convention
 * because it decides three things — see `orderScopes` for the first and
 * `ListShell` for the other two.
 *
 * - `operator` — part of the screen. It is there before anybody types and it
 *   is still there afterwards.
 * - `query` — it exists **only while the query that created it does**. The
 *   *search results* tab that appears while a search is active is the shape,
 *   and its selection is a function of the query rather than a stored value:
 *   clearing the search removes the tab and deselects it in the same render.
 */
export type ListScopeOrigin = "operator" | "query";

export interface ListScope {
  /** Also what goes in the URL, so keep it short and stable. */
  id: string;
  /** Already translated. The base names no scope. */
  label: string;
  /**
   * How many records this scope holds.
   *
   * **Optional, and there is no placeholder**, which is a measurement rather
   * than a preference: across both specs, **zero** of one product's 73 paginated
   * list operations and zero of the other's 56 carry a per-scope tally beside
   * their records.
   * Neither product can answer this today, so a shell that reserved a slot for
   * a count would draw an empty one on every tab of every screen.
   *
   * `undefined` renders no count. `0` renders a real zero — the two are
   * different facts and a zero standing in for an unknown is the defect this
   * distinction exists to prevent.
   */
  count?: number;
  /** Defaults to `operator`, which is the common case. */
  origin?: ListScopeOrigin;
}

export function isQueryBorne(scope: ListScope): boolean {
  return scope.origin === "query";
}

/**
 * The operator's scopes first, the query's last, stable within each group.
 *
 * Ordering rather than trusting the array, because a query-borne scope appears
 * **while somebody is typing**. Left in place, a tab materialising in the
 * middle of the strip shoves every scope after it sideways under the pointer,
 * and the operator's next click lands on a tab they did not aim at. The end of
 * the strip is the one position where a tab can arrive without moving anything
 * that was already there.
 */
export function orderScopes(scopes: readonly ListScope[]): readonly ListScope[] {
  const chosen = scopes.filter((scope) => !isQueryBorne(scope));
  const created = scopes.filter(isQueryBorne);
  // Nothing to reorder is nothing to allocate: the common case keeps the array
  // it was handed, so a caller memoising `scopes` keeps that memo useful.
  return created.length === 0 ? scopes : [...chosen, ...created];
}

/**
 * Which scope is showing, and whether the caller named one that is not there.
 *
 * A `scope` that names nothing is the caller's error and not something to
 * paper over: the strip would highlight one list while the caller fetched
 * another, which is invisible until somebody notices the rows do not match the
 * heading. `ListShell` throws on it in development and takes `fellBack` in
 * production — `Section`'s bargain for a missing `empty`, which is this repo's
 * shape for *the caller must answer this and no default is safe*.
 */
export function resolveScope(
  scopes: readonly ListScope[],
  requested: string | undefined,
): { active: ListScope | null; fellBack: boolean } {
  const [first] = scopes;
  if (first === undefined) return { active: null, fellBack: false };
  const named =
    requested === undefined ? undefined : scopes.find((scope) => scope.id === requested);
  if (named) return { active: named, fellBack: false };
  return { active: first, fellBack: true };
}
