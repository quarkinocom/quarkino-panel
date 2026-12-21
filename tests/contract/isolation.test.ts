/**
 * The boundary, asserted rather than described.
 *
 * CLAUDE.md's third non-negotiable is that nothing talks to a backend
 * directly, and `data-layer`'s corollary is the one that matters here: a
 * screen speaks `ListQuery` and `AppError` and **cannot tell which product
 * answered**. If it could, it would eventually branch on it — and that branch
 * is exactly what a fork on another backend cannot take with it.
 *
 * `scripts/check-api-boundary.mjs` already stops a component importing a
 * backend's types. This is the other half: the adapter, given genuinely
 * different response bodies, produces results that are identical in shape
 * and in meaning.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { quarkinoAdapter } from "../../src/lib/api/adapters/quarkino.ts";
import type { ListQuery } from "../../src/lib/api/list-query.ts";

const QUERY: ListQuery = { page: 2, pageSize: 10 };

/** The same three records, under the different keys two endpoints actually use. */
const RECORDS = [{ id: "1" }, { id: "2" }, { id: "3" }];

test("two different response bodies become one identical ListResult", () => {
  // Quarkino names the records per endpoint: `entries` on one, `products` on
  // another, with page info flat at the top beside them.
  const entries = quarkinoAdapter.fromResponse<{ id: string }>(
    { entries: RECORDS, page: 2, pageSize: 10, total: 23 },
    QUERY,
    { pagination: "page-size", itemsKey: "entries" },
  );
  const products = quarkinoAdapter.fromResponse<{ id: string }>(
    { products: RECORDS, page: 2, pageSize: 10, total: 23 },
    QUERY,
    { pagination: "page-size", itemsKey: "products" },
  );

  assert.deepEqual(
    entries,
    products,
    "the same page of the same records must be the same object, whichever endpoint sent it",
  );
  assert.deepEqual(Object.keys(entries).sort(), ["hasMore", "items", "page", "pageSize", "total"]);
});

test("a backend that sends no total still owes the table a truthful hasMore", () => {
  // The spec does not guarantee a total on every endpoint, and a table with a
  // pager needs to know whether to draw a next button. A full page means
  // probably; a short one means certainly not.
  const full = quarkinoAdapter.fromResponse<{ id: string }>(
    { entries: RECORDS },
    { page: 1, pageSize: 3 },
    { pagination: "page-size", itemsKey: "entries" },
  );
  assert.equal(full.hasMore, true);

  const short = quarkinoAdapter.fromResponse<{ id: string }>(
    { entries: RECORDS },
    { page: 1, pageSize: 10 },
    { pagination: "page-size", itemsKey: "entries" },
  );
  assert.equal(short.hasMore, false);
});

test("nothing in a normalised result names a backend", () => {
  const results = [
    quarkinoAdapter.fromResponse<{ id: string }>(
      { entries: RECORDS, page: 1, pageSize: 10, total: 3 },
      { page: 1, pageSize: 10 },
      { pagination: "page-size", itemsKey: "entries" },
    ),
    quarkinoAdapter.fromResponse<{ id: string }>(
      { orders: RECORDS, page: 1, pageSize: 10, total: 3 },
      { page: 1, pageSize: 10 },
      { pagination: "page-size", itemsKey: "orders" },
    ),
  ];

  for (const result of results) {
    const serialised = JSON.stringify(result).toLowerCase();
    // Not the adapter's name, not the envelope key it came out of. A screen
    // that found any of these would have found a seam to branch on.
    for (const leak of ["quarkino", "meta", "envelope", "entries", "orders"]) {
      assert.ok(!serialised.includes(leak), `a normalised result mentions "${leak}"`);
    }
  }
});

test("the adapter exposes exactly the ListAdapter surface, so another can replace it", () => {
  // A method beyond the interface is a call site that works against this
  // backend and throws against a fork's own adapter, found at runtime.
  assert.deepEqual(Object.keys(quarkinoAdapter).sort(), [
    "fromResponse",
    "isSessionExpired",
    "name",
    "toAppError",
    "toQuery",
  ]);
});
