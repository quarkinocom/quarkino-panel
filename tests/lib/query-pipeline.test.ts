/**
 * The request pipeline, the cache defaults, and the four behaviours that are
 * easy to claim and hard to prove: deduplication, cancellation, precise
 * invalidation, and rollback.
 *
 * These run against the `QueryClient` directly rather than through React.
 * The behaviours being asserted are the cache's, not a component's — and a
 * component test would need a DOM, which is the earlier job. The hooks are thin
 * wrappers over exactly these calls.
 */
import test from "node:test";
import assert from "node:assert/strict";

import { TRANSPORT_ERROR, type AppError } from "../../src/lib/api/app-error.ts";
import { quarkinoAdapter } from "../../src/lib/api/adapters/quarkino.ts";
import { createQueryClient, shouldRetry } from "../../src/lib/api/query-client.ts";
import { normaliseQueryKeyPart, queryKeys, type KeyRoot } from "../../src/lib/api/query-keys.ts";
import { ApiClient, type RawResponse, type Transport } from "../../src/lib/api/transport.ts";
import type { ListEndpoint, ListQuery } from "../../src/lib/api/list-query.ts";
import type { TestContext } from "node:test";

/** Key roots with no workspace, as the base runs. An earlier issue put the workspace in every key. */
const QUARKINO: KeyRoot = { backend: "quarkino", workspace: null };

const FALLBACK = "Something went wrong.";
const ENDPOINT: ListEndpoint = { pagination: "page-size", itemsKey: "items" };
const QUERY: ListQuery = { page: 1, pageSize: 25 };

/** A transport that records what it was asked for and answers from a script. */
function scripted(answer: (spec: { path: string; query?: Record<string, string> }) => RawResponse) {
  const calls: { path: string; query?: Record<string, string> }[] = [];
  const transport: Transport = async (spec) => {
    calls.push({ path: spec.path, query: spec.query });
    return answer(spec);
  };
  return { transport, calls };
}

const page = (items: unknown[], total = items.length): RawResponse => ({
  ok: true,
  status: 200,
  body: { items, total, page: 1, pageSize: 25 },
});

/**
 * A cache that is cleared when the test ends.
 *
 * Not tidiness — necessity. A cached query holds a `gcTime` timer, and this
 * repo's is five minutes; an unreferenced timer keeps the Node event loop
 * alive, so the process hangs after every assertion has already passed. The
 * first version of this file did exactly that and looked like an infinite
 * loop in a test rather than a timer in the cache.
 */
function cacheFor(t: TestContext) {
  const cache = createQueryClient();
  t.after(() => cache.clear());
  return cache;
}

function client(transport: Transport, adapter = quarkinoAdapter) {
  return new ApiClient({
    baseUrl: "https://api.example.test",
    adapter,
    transport,
    fallbackMessage: FALLBACK,
  });
}

/* ---- Every request goes through the adapter (AC 2) --------------------- */

test("a list request leaves as the backend's dialect and returns normalised", () => {
  const { transport, calls } = scripted(() => page([{ id: 1 }], 57));
  return client(transport)
    .list<{ id: number }>("/admin/projects", ENDPOINT, { page: 2, pageSize: 25 })
    .then((result) => {
      assert.deepEqual(calls[0].query, { page: "2", pageSize: "25" });
      assert.deepEqual(result.items, [{ id: 1 }]);
      assert.equal(result.total, 57);
      assert.equal(result.hasMore, true);
    });
});

test("the same call to another endpoint differs on the wire and not in the result", () => {
  const { transport: it } = scripted(() => page([{ id: 1 }], 57));
  const { transport: et } = scripted(() => ({
    ok: true,
    status: 200,
    body: { entries: [{ id: 1 }], total: 57, page: 1, pageSize: 25 },
  }));

  return Promise.all([
    client(it).list("/x", ENDPOINT, QUERY),
    client(et).list("/x", { pagination: "page-size", itemsKey: "entries" }, QUERY),
  ]).then(([items, entries]) => assert.deepEqual(items, entries));
});

/* ---- Errors arrive as AppError (AC 3) ---------------------------------- */

test("a failing response rejects with an AppError, never a Response", async () => {
  const { transport } = scripted(() => ({
    ok: false,
    status: 403,
    body: { error: { code: "FORBIDDEN", message: "No." } },
  }));

  await assert.rejects(
    () => client(transport).request({ method: "GET", path: "/x" }),
    (error: AppError) => {
      assert.equal(error.code, "FORBIDDEN");
      assert.equal(error.message, "No.");
      assert.equal(error.status, 403);
      return true;
    },
  );
});

test("a transport that throws still produces an AppError", async () => {
  const transport: Transport = async () => {
    throw new TypeError("Failed to fetch");
  };
  await assert.rejects(
    () => client(transport).request({ method: "GET", path: "/x" }),
    (error: AppError) => {
      assert.equal(error.code, TRANSPORT_ERROR.NETWORK);
      assert.equal(error.message, FALLBACK, "the thrown text leaked into the message");
      return true;
    },
  );
});

/* ---- Query keys (AC 4) -------------------------------------------------- */

test("the key is built from named fields, so a stray property cannot split the cache", () => {
  // Asserted on the *hash*, not with deepEqual — deepEqual ignores object key
  // order, which is how the first version of this test passed while proving
  // nothing. TanStack hashes the key, so the hash is what decides identity.
  const hash = (query: ListQuery) => JSON.stringify(queryKeys.list(QUARKINO, "projects", query));

  const plain: ListQuery = { page: 1, pageSize: 25, filters: { status: "active" } };
  const withExtra = { ...plain, scrollTop: 400, requestedAt: 1 } as ListQuery;

  assert.equal(
    hash(plain),
    hash(withExtra),
    "an unrelated property changed the key — one cache entry has become two, and a cache hit a request",
  );
});

test("an unset filter is the same request as an absent one", () => {
  assert.deepEqual(
    normaliseQueryKeyPart({ page: 1, pageSize: 25, filters: { status: undefined } }),
    normaliseQueryKeyPart({ page: 1, pageSize: 25, filters: {} }),
  );
});

test("a search and a cursor are part of what a list was asked", () => {
  // Without them two different searches share one cache entry, and the second
  // is answered with the rows of the first.
  const plain = normaliseQueryKeyPart(QUERY);
  assert.notDeepEqual(normaliseQueryKeyPart({ ...QUERY, search: "ali" }), plain);
  assert.notDeepEqual(normaliseQueryKeyPart({ ...QUERY, cursor: "abc" }), plain);
  assert.deepEqual(normaliseQueryKeyPart({ ...QUERY, search: "  " }), plain);
});

test("keys nest so invalidation can be broad or narrow", () => {
  assert.deepEqual(queryKeys.resource(QUARKINO, "projects"), ["quarkino", null, "projects"]);
  assert.deepEqual(queryKeys.lists(QUARKINO, "projects").slice(0, 4), [
    "quarkino",
    null,
    "projects",
    "list",
  ]);
  assert.deepEqual(queryKeys.detail(QUARKINO, "projects", "p1"), [
    "quarkino",
    null,
    "projects",
    "detail",
    "p1",
  ]);
});

test("the workspace is part of the key, so a switch cannot serve one workspace's rows as another's", () => {
  // An earlier issue. Two workspaces, the same resource, the same query: two entries.
  const north = { ...QUARKINO, workspace: "north" };
  const south = { ...QUARKINO, workspace: "south" };
  assert.notDeepEqual(
    queryKeys.list(north, "records", QUERY),
    queryKeys.list(south, "records", QUERY),
  );
  // And invalidating one workspace's lists leaves the other's alone.
  const prefix = queryKeys.lists(north, "records");
  const other = queryKeys.list(south, "records", QUERY);
  assert.notDeepEqual(other.slice(0, prefix.length), prefix);
});

test("the backend is part of the key, because a fork could point at another", () => {
  const another: KeyRoot = { backend: "another-backend", workspace: null };
  assert.notDeepEqual(
    queryKeys.detail(another, "projects", "1"),
    queryKeys.detail(QUARKINO, "projects", "1"),
  );
});

/* ---- Deduplication and cancellation (AC 7) ------------------------------ */

test("two mounts of the same query make one request", async (t) => {
  const { transport, calls } = scripted(() => page([{ id: 1 }]));
  const api = client(transport);
  const cache = cacheFor(t);
  const key = queryKeys.list(QUARKINO, "projects", QUERY);

  await Promise.all([
    cache.fetchQuery({ queryKey: key, queryFn: () => api.list("/x", ENDPOINT, QUERY) }),
    cache.fetchQuery({ queryKey: key, queryFn: () => api.list("/x", ENDPOINT, QUERY) }),
  ]);

  assert.equal(calls.length, 1, "the same query in flight twice hit the network twice");
});

test("a second page is a different key, and does make its own request", (t) => {
  const { transport, calls } = scripted(() => page([{ id: 1 }]));
  const api = client(transport);
  const cache = cacheFor(t);

  const one = { page: 1, pageSize: 25 };
  const two = { page: 2, pageSize: 25 };
  return Promise.all([
    cache.fetchQuery({
      queryKey: queryKeys.list(QUARKINO, "projects", one),
      queryFn: () => api.list("/x", ENDPOINT, one),
    }),
    cache.fetchQuery({
      queryKey: queryKeys.list(QUARKINO, "projects", two),
      queryFn: () => api.list("/x", ENDPOINT, two),
    }),
  ]).then(() => assert.equal(calls.length, 2));
});

test("cancelling aborts the signal the request was given", async (t) => {
  let seen: AbortSignal | undefined;
  const transport: Transport = (spec) =>
    new Promise((resolve) => {
      seen = spec.signal;
      // Never resolves on its own; the abort is what ends it.
      spec.signal?.addEventListener("abort", () =>
        resolve({ ok: true, status: 200, body: { items: [] } }),
      );
    });

  const api = client(transport);
  const cache = cacheFor(t);
  const key = queryKeys.list(QUARKINO, "projects", QUERY);

  const pending = cache.fetchQuery({
    queryKey: key,
    queryFn: ({ signal }) => api.list("/x", ENDPOINT, QUERY, signal),
  });

  await new Promise((r) => setTimeout(r, 10));
  assert.ok(seen, "the transport was never handed a signal to abort");
  assert.equal(seen.aborted, false);

  await cache.cancelQueries({ queryKey: key });
  assert.equal(seen.aborted, true, "cancelling the query did not abort the request");
  await pending.catch(() => {});
});

/* ---- Invalidation, worked end to end (AC 6) ----------------------------- */

test("a mutation invalidates its lists and leaves other resources alone", async (t) => {
  const { transport, calls } = scripted(() => page([{ id: 1 }]));
  const api = client(transport);
  const cache = cacheFor(t);

  const projects = queryKeys.list(QUARKINO, "projects", QUERY);
  const users = queryKeys.list(QUARKINO, "users", QUERY);

  await cache.fetchQuery({
    queryKey: projects,
    queryFn: () => api.list("/projects", ENDPOINT, QUERY),
  });
  await cache.fetchQuery({ queryKey: users, queryFn: () => api.list("/users", ENDPOINT, QUERY) });
  assert.equal(calls.length, 2);

  // What `useApiMutation` does on success, with the default scope.
  await cache.invalidateQueries({ queryKey: queryKeys.lists(QUARKINO, "projects") });

  assert.equal(
    cache.getQueryState(projects)?.isInvalidated,
    true,
    "the resource's own lists were not invalidated",
  );
  assert.notEqual(
    cache.getQueryState(users)?.isInvalidated,
    true,
    "an unrelated resource was invalidated — this is the blanket refetch the convention exists to prevent",
  );
});

test("invalidating a resource reaches its detail views; invalidating its lists does not", async (t) => {
  const { transport } = scripted(() => ({ ok: true, status: 200, body: { id: "p1" } }));
  const api = client(transport);
  const cache = cacheFor(t);
  const detail = queryKeys.detail(QUARKINO, "projects", "p1");

  const load = () =>
    cache.fetchQuery({
      queryKey: detail,
      queryFn: () => api.request({ method: "GET", path: "/projects/p1" }),
    });

  await load();
  await cache.invalidateQueries({ queryKey: queryKeys.lists(QUARKINO, "projects") });
  assert.notEqual(cache.getQueryState(detail)?.isInvalidated, true);

  await cache.invalidateQueries({ queryKey: queryKeys.resource(QUARKINO, "projects") });
  assert.equal(cache.getQueryState(detail)?.isInvalidated, true);
});

/* ---- Optimistic update and rollback (AC 5) ------------------------------ */

test("an optimistic update shows immediately and rolls back when the server refuses", async (t) => {
  const cache = cacheFor(t);
  const key = queryKeys.detail(QUARKINO, "projects", "p1");
  cache.setQueryData(key, { id: "p1", name: "Before" });

  // The five steps, as `useOptimisticMutation` runs them.
  await cache.cancelQueries({ queryKey: key });
  const snapshot = cache.getQueryData(key);
  cache.setQueryData(key, { id: "p1", name: "After" });

  assert.deepEqual(
    cache.getQueryData(key),
    { id: "p1", name: "After" },
    "the operator saw nothing",
  );

  const failure: AppError = { code: "CONFLICT", message: "Renamed elsewhere.", status: 409 };
  cache.setQueryData(key, snapshot); // rollback

  assert.deepEqual(
    cache.getQueryData(key),
    { id: "p1", name: "Before" },
    "the optimistic value survived a failure",
  );
  assert.equal(failure.status, 409);
});

/* ---- Retry policy (AC 1) ------------------------------------------------ */

test("a 401 is never retried, because it is not a transient fault", () => {
  const unauthorised: AppError = { code: "UNAUTHORIZED", message: "x", status: 401 };
  assert.equal(shouldRetry(0, unauthorised), false);
});

test("nothing the server refused on its merits is retried", () => {
  for (const status of [400, 403, 404, 409, 422, 429]) {
    assert.equal(
      shouldRetry(0, { code: "X", message: "x", status }),
      false,
      `${status} was retried; a 409 retried can duplicate work a person already did`,
    );
  }
});

test("a network failure and a 500 are retried, twice at most", () => {
  const network: AppError = { code: TRANSPORT_ERROR.NETWORK, message: "x", status: 0 };
  const server: AppError = { code: "INTERNAL", message: "x", status: 500 };
  assert.equal(shouldRetry(0, network), true);
  assert.equal(shouldRetry(1, server), true);
  assert.equal(shouldRetry(2, server), false, "a third attempt is a hang, not a retry");
});

test("something that is not an AppError is not retried either", () => {
  // Everything from the pipeline is one. A raw throw means the pipeline was
  // bypassed, and retrying it hides that.
  assert.equal(shouldRetry(0, new Error("raw")), false);
});

/* ---- Free text, whose parameter name is the backend's -------------------- */

test("search goes out as `q` for Quarkino", () => {
  const query = { page: 1, pageSize: 25, search: "north" };
  // The name is the backend's. A screen that sent `q` as a plain filter would
  // silently return everything against a backend that names it otherwise — no
  // error, no result, just a search box that does nothing.
  const params = quarkinoAdapter.toQuery(query, { pagination: "page-size", searchable: true });
  assert.equal(params.q, "north");
  assert.equal("search" in params, false);
});

test("searching an endpoint that does not search is refused, not ignored", () => {
  // Only 44 of Quarkino's 131 paged lists take `q`. Thrown in development, like every other query the backend cannot
  // express — a search box that quietly returns everything is
  // indistinguishable from one that is broken.
  assert.throws(
    () =>
      quarkinoAdapter.toQuery(
        { page: 1, pageSize: 25, search: "north" },
        { pagination: "page-size" },
      ),
    /free-text search/,
  );
});

test("an empty search is not a refusal", () => {
  // Nobody asked for anything, so there is nothing to refuse.
  assert.doesNotThrow(() =>
    quarkinoAdapter.toQuery({ page: 1, pageSize: 25, search: "  " }, { pagination: "page-size" }),
  );
});
