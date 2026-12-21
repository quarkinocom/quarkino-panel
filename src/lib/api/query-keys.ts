/**
 * Query keys, so invalidation can be precise instead of blanket.
 *
 * The failure this prevents is specific and common: a mutation finishes, the
 * developer reaches for `invalidateQueries()` with no key, and every request on
 * the screen re-runs. The panel stays correct and feels broken — an admin panel
 * is open all day, and a save that refetches nine unrelated lists is a save
 * that takes two seconds for no reason.
 *
 * Keys are built here rather than written at call sites so that a typo cannot
 * quietly produce a second cache entry that nothing ever invalidates. That bug
 * looks like "the list did not refresh", and it survives review because both
 * strings look right.
 *
 * The convention, broad to narrow:
 *
 *     [backend, workspace, resource]                  everything for that resource
 *     [backend, workspace, resource, "list", query]   one page, with its query
 *     [backend, workspace, resource, "detail", id]    one record
 *
 * TanStack matches key *prefixes*, so invalidating `[backend, workspace, resource]` clears
 * every list and detail under it, while `[backend, workspace, resource, "list"]` leaves
 * open detail views alone. Both are one call; which one is a decision.
 *
 * The backend is in the key because a fork could point at another — and two
 * records with the same id from different backends are not the same record.
 */
import type { ListQuery } from "./list-query.ts";

export type QueryKey = readonly unknown[];

/**
 * The query, reduced to what actually changes the answer.
 *
 * This is **not** here to sort object keys — TanStack's `hashKey` already does
 * that, so `{page, pageSize}` and `{pageSize, page}` were never two cache
 * entries. The first version of this file claimed otherwise and was wrong; the
 * claim survived because `assert.deepEqual` ignores key order too, so the test
 * meant to prove it passed either way.
 *
 * What it is here for is to decide, in one place, **what is part of cache
 * identity**. A key is built from named fields, so a caller that carries an
 * extra property on its query object — a UI concern, a scroll position, a
 * request id — cannot accidentally split one cache entry into two and turn a
 * cache hit into a request. Adding a field to `ListQuery` becomes a deliberate
 * edit here rather than an invisible change in behaviour.
 */
export function normaliseQueryKeyPart(query: ListQuery): unknown {
  return {
    page: query.page,
    pageSize: query.pageSize,
    cursor: query.cursor ?? null,
    search: query.search?.trim() || null,
    // Flattened to strings so the key holds primitives only: what a key hashes
    // to should not depend on how a nested object happened to be built.
    sort: query.sort?.map((s) => `${s.field}:${s.dir}`) ?? null,
    filters: query.filters ? sortedEntries(query.filters) : null,
    range: query.range ? { from: query.range.from ?? null, to: query.range.to ?? null } : null,
  };
}

/**
 * Filters as sorted pairs, with `undefined` dropped.
 *
 * The sort is for legibility in devtools rather than correctness. The *drop* is
 * the load-bearing half: `{ status: undefined }` and `{}` are the same request,
 * and an unset filter should not be a different cache entry from an absent one.
 */
function sortedEntries(input: Record<string, unknown>): [string, unknown][] {
  return Object.entries(input)
    .filter(([, value]) => value !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
}

/**
 * Where every key starts: which backend, and which workspace.
 *
 * An object rather than the backend string it replaced, so a key built without
 * a workspace is a type error instead of a cache entry shared between two
 * workspaces. That sharing is silent and it is the worse failure by a long way:
 * a switch that served the previous workspace's rows under the new one's name
 * looks exactly like a switch that worked. `useKeyRoot()` is the one place the
 * hooks get a root from.
 */
export interface KeyRoot {
  backend: string;
  /** `null` where there is no workspace to be inside. */
  workspace: string | null;
}

export const queryKeys = {
  /** Everything for one resource on one backend. The blunt instrument. */
  resource: ({ backend, workspace }: KeyRoot, resource: string): QueryKey => [
    backend,
    workspace,
    resource,
  ],

  /** Every list of that resource, whatever the page or filter. */
  lists: ({ backend, workspace }: KeyRoot, resource: string): QueryKey => [
    backend,
    workspace,
    resource,
    "list",
  ],

  /** One page of one list. */
  list: ({ backend, workspace }: KeyRoot, resource: string, query: ListQuery): QueryKey => [
    backend,
    workspace,
    resource,
    "list",
    normaliseQueryKeyPart(query),
  ],

  /** Every detail view of that resource. */
  details: ({ backend, workspace }: KeyRoot, resource: string): QueryKey => [
    backend,
    workspace,
    resource,
    "detail",
  ],

  /** One record. */
  detail: ({ backend, workspace }: KeyRoot, resource: string, id: string): QueryKey => [
    backend,
    workspace,
    resource,
    "detail",
    id,
  ],

  /**
   * Where one piece of running work has got to. Beside `detail` rather
   * than inside it: a status endpoint is a different address with a different
   * answer, and invalidating a record's detail should not restart its poll.
   * Invalidating the resource still reaches both.
   */
  status: ({ backend, workspace }: KeyRoot, resource: string, id: string): QueryKey => [
    backend,
    workspace,
    resource,
    "status",
    id,
  ],
} as const;
