/**
 * The adapter, against every dialect `ListEndpoint` can describe.
 *
 * The Quarkino cases are not invented. Each one names the endpoints it stands
 * for, because the value of this suite is that it covers what the backend does
 * rather than what a normalised type wishes it did.
 */
import test from "node:test";
import assert from "node:assert/strict";

import { UnsupportedQueryError, setUnsupportedHandler } from "../../src/lib/api/adapter.ts";
import { quarkinoAdapter } from "../../src/lib/api/adapters/quarkino.ts";
import type { ListEndpoint, ListQuery } from "../../src/lib/api/list-query.ts";
import { withFilter, withoutExcluded } from "../../src/lib/api/list-query.ts";

const page2 = (over: Partial<ListQuery> = {}): ListQuery => ({ page: 2, pageSize: 25, ...over });

/** Runs a block with refusals collected instead of thrown. */
function collecting<T>(run: () => T): { value: T; refusals: string[] } {
  const refusals: string[] = [];
  const previous = setUnsupportedHandler((error) => refusals.push(error.message));
  try {
    return { value: run(), refusals };
  } finally {
    setUnsupportedHandler(previous);
  }
}

/* ---- Pagination dialects ----------------------------------------------- */

test("page + limit", () => {
  const query = quarkinoAdapter.toQuery(page2(), { pagination: "page-limit" });
  assert.deepEqual(query, { page: "2", limit: "25" });
});

test("page + perPage", () => {
  const query = quarkinoAdapter.toQuery(page2(), { pagination: "page-per-page" });
  assert.deepEqual(query, { page: "2", perPage: "25" });
});

test("limit + offset is arithmetic, not a rename", () => {
  // An offset endpoint may take no `page` at all. Renaming the page number
  // here produces a table that repeats its first page forever and looks like
  // it is working, which is the worst kind of wrong.
  assert.deepEqual(quarkinoAdapter.toQuery(page2(), { pagination: "limit-offset" }), {
    limit: "25",
    offset: "25",
  });
  assert.deepEqual(quarkinoAdapter.toQuery(page2({ page: 1 }), { pagination: "limit-offset" }), {
    limit: "25",
    offset: "0",
  });
  assert.deepEqual(quarkinoAdapter.toQuery(page2({ page: 5 }), { pagination: "limit-offset" }), {
    limit: "25",
    offset: "100",
  });
});

test("page + pageSize — all 79 Quarkino list endpoints", () => {
  const query = quarkinoAdapter.toQuery(page2(), { pagination: "page-size" });
  assert.deepEqual(query, { page: "2", pageSize: "25" });
});

test("a page below one, or a fractional one, cannot reach the wire", () => {
  for (const pagination of ["page-limit", "page-size"] as const) {
    const dialect: ListEndpoint = { pagination };
    const query = quarkinoAdapter.toQuery({ page: 0, pageSize: 2.7 }, dialect);
    assert.equal(query.page, "1", `${pagination} let page 0 through`);
    assert.equal(
      Object.values(query).includes("2"),
      true,
      `${pagination}: ${JSON.stringify(query)}`,
    );
  }
});

/* ---- Sorting ----------------------------------------------------------- */

test("Quarkino spells descending with a leading dash", () => {
  const endpoint: ListEndpoint = { pagination: "page-size", sortable: ["createdAt", "name"] };
  assert.equal(
    quarkinoAdapter.toQuery(page2({ sort: [{ field: "createdAt", dir: "desc" }] }), endpoint).sort,
    "-createdAt",
  );
  assert.equal(
    quarkinoAdapter.toQuery(page2({ sort: [{ field: "name", dir: "asc" }] }), endpoint).sort,
    "name",
  );
});

test("a field outside the endpoint's allowlist is refused before it becomes a 400", () => {
  // The spec is explicit: "Only the values listed here are accepted; anything
  // else is a 400." Learning that from a failed request is worse than learning
  // it from a thrown error.
  const endpoint: ListEndpoint = { pagination: "page-size", sortable: ["createdAt"] };
  const { value, refusals } = collecting(() =>
    quarkinoAdapter.toQuery(page2({ sort: [{ field: "price", dir: "asc" }] }), endpoint),
  );
  assert.equal(value.sort, undefined, "an unsortable field still reached the wire");
  assert.match(refusals[0], /"price" is not sortable here/);
  assert.match(refusals[0], /accepts "createdAt"/);
});

test("an endpoint that sorts by nothing at all says so", () => {
  const { value, refusals } = collecting(() =>
    quarkinoAdapter.toQuery(page2({ sort: [{ field: "name", dir: "asc" }] }), {
      pagination: "page-size",
    }),
  );
  assert.equal(value.sort, undefined);
  assert.match(refusals[0], /does not sort/);
});

test("a second sort column is dropped loudly, not quietly", () => {
  // ListQuery carries an array because the panel should not be reshaped by
  // what this month's backend supports. It cannot carry more than one, so
  // this is where the ceiling is — and it is audible.
  const endpoint: ListEndpoint = { pagination: "page-size", sortable: ["a", "b"] };
  const { value, refusals } = collecting(() =>
    quarkinoAdapter.toQuery(
      page2({
        sort: [
          { field: "a", dir: "asc" },
          { field: "b", dir: "desc" },
        ],
      }),
      endpoint,
    ),
  );
  assert.equal(value.sort, "a", "the first column should still be applied");
  assert.match(refusals[0], /only one sort column/);
  assert.match(refusals[0], /"b"/);
});

/* ---- Date ranges ------------------------------------------------------- */

const CREATED = { from: "createdFrom", to: "createdTo" } as const;

test("an endpoint names its own range, and one that has none refuses it", () => {
  const range = { from: "2026-01-01" };
  const named = quarkinoAdapter.toQuery(page2({ range }), {
    pagination: "page-size",
    range: { from: "occurredFrom", to: "occurredTo" },
  });
  assert.equal(named.occurredFrom, "2026-01-01");
  assert.equal("createdFrom" in named, false);

  const { value, refusals } = collecting(() =>
    quarkinoAdapter.toQuery(page2({ range }), { pagination: "page-size" }),
  );
  assert.deepEqual(value, { page: "2", pageSize: "25" });
  assert.match(refusals[0]!, /no date range/);
});

test("a page bigger than the endpoint answers is never asked for", () => {
  const { value, refusals } = collecting(() =>
    quarkinoAdapter.toQuery(page2({ pageSize: 500 }), {
      pagination: "page-size",
      maxPageSize: 100,
    }),
  );
  assert.equal(value.pageSize, "100");
  assert.match(refusals[0]!, /at most 100/);
});

test("a date range takes the backend's own parameter names", () => {
  const range = { from: "2026-01-01", to: "2026-02-01" };
  assert.deepEqual(
    quarkinoAdapter.toQuery(page2({ range }), { pagination: "page-size", range: CREATED }),
    {
      page: "2",
      pageSize: "25",
      createdFrom: "2026-01-01",
      createdTo: "2026-02-01",
    },
  );
});

test("half a range is still a range", () => {
  const query = quarkinoAdapter.toQuery(page2({ range: { from: "2026-01-01" } }), {
    pagination: "page-size",
    range: CREATED,
  });
  assert.equal(query.createdFrom, "2026-01-01");
  assert.equal("createdTo" in query, false);
});

/* ---- Filters ----------------------------------------------------------- */

test("filters pass through, and empty ones do not", () => {
  const query = quarkinoAdapter.toQuery(
    page2({ filters: { status: "active", locale: "", kind: undefined, types: ["a", "b"] } }),
    { pagination: "page-size" },
  );
  assert.equal(query.status, "active");
  assert.equal(query.types, "a,b");
  assert.equal("locale" in query, false, "an empty filter became `locale=`");
  assert.equal("kind" in query, false);
});

/* ---- Responses --------------------------------------------------------- */

test("the page size the server applied wins over the one that was asked for", () => {
  // A server that caps at 100 and is asked for 500 says so in `pageSize`. A
  // table that keeps believing its own request paginates against a page size
  // that does not exist.
  const body = { items: [], total: 300, page: 1, pageSize: 100 };
  const result = quarkinoAdapter.fromResponse(
    body,
    { page: 1, pageSize: 500 },
    { pagination: "page-size", itemsKey: "items" },
  );
  assert.equal(result.pageSize, 100);
  assert.equal(result.hasMore, true);
});

test("Quarkino names the records per endpoint, so the endpoint says where", () => {
  const body = { addresses: [{ id: "a" }], total: 1, page: 1, pageSize: 25 };
  const result = quarkinoAdapter.fromResponse(body, page2({ page: 1 }), {
    pagination: "page-size",
    itemsKey: "addresses",
  });
  assert.deepEqual(result.items, [{ id: "a" }]);
  assert.equal(result.total, 1);
  assert.equal(result.hasMore, false);
});

test("asking Quarkino for records without saying where they are is refused", () => {
  const { value, refusals } = collecting(() =>
    quarkinoAdapter.fromResponse(
      { entries: [{ id: 1 }], total: 1, page: 1, pageSize: 25 },
      page2(),
      {
        pagination: "page-size",
      },
    ),
  );
  assert.match(refusals[0], /no itemsKey given/);
  assert.deepEqual(value.items, [], "it guessed rather than refusing");
});

test("hasMore is derived, because the backend does not send it", () => {
  const more = quarkinoAdapter.fromResponse(
    { items: [], total: 100, page: 2, pageSize: 25 },
    page2(),
    {
      pagination: "page-size",
      itemsKey: "items",
    },
  );
  assert.equal(more.hasMore, true);

  const last = quarkinoAdapter.fromResponse(
    { items: [], total: 50, page: 2, pageSize: 25 },
    page2(),
    {
      pagination: "page-size",
      itemsKey: "items",
    },
  );
  assert.equal(last.hasMore, false);
});

test("a response with no total still answers whether there is more", () => {
  const full = Array.from({ length: 25 }, (_, i) => ({ id: i }));
  const result = quarkinoAdapter.fromResponse(
    { items: full, page: 1, pageSize: 25 },
    page2({ page: 1 }),
    {
      pagination: "page-size",
      itemsKey: "items",
    },
  );
  assert.equal(result.hasMore, true, "a full page with no total should suggest more");
  assert.equal(result.total, 25);
});

test("a malformed body produces an empty page, not a crash", () => {
  for (const body of [null, undefined, "nope", 42, [], { items: "not an array" }]) {
    const { value } = collecting(() =>
      quarkinoAdapter.fromResponse(body, page2(), { pagination: "page-size", itemsKey: "items" }),
    );
    assert.deepEqual(value.items, [], `crashed or guessed on ${JSON.stringify(body)}`);
  }
});

/* ---- The isolation boundary (AC 4) ------------------------------------- */

test("the same query and the same page of records read identically from any endpoint", () => {
  // The claim the whole milestone rests on: a screen cannot tell where the
  // records came from. Same ListQuery, each endpoint's own key, same ListResult.
  const query: ListQuery = {
    page: 2,
    pageSize: 25,
    sort: [{ field: "createdAt", dir: "desc" }],
    range: { from: "2026-01-01" },
  };

  const addresses = quarkinoAdapter.fromResponse(
    { addresses: [{ id: 1 }], total: 57, page: 2, pageSize: 25 },
    query,
    { pagination: "page-size", itemsKey: "addresses", sortable: ["createdAt"] },
  );
  const entries = quarkinoAdapter.fromResponse(
    { entries: [{ id: 1 }], total: 57, page: 2, pageSize: 25 },
    query,
    { pagination: "page-size", itemsKey: "entries", sortable: ["createdAt"] },
  );

  assert.deepEqual(
    addresses,
    entries,
    "two endpoints answered the same question and the results differ — a screen could tell them apart",
  );
});

test("the wire formats do differ by dialect, which is what the adapter is for", () => {
  // The counterpart to the test above: one ListQuery, translated per dialect.
  const query: ListQuery = { page: 3, pageSize: 10, range: { from: "2026-01-01" } };
  const { value: offset } = collecting(() =>
    quarkinoAdapter.toQuery(query, { pagination: "limit-offset", range: CREATED }),
  );
  const { value: paged } = collecting(() =>
    quarkinoAdapter.toQuery(query, { pagination: "page-size", range: CREATED }),
  );
  assert.deepEqual(offset, { limit: "10", offset: "20", createdFrom: "2026-01-01" });
  assert.deepEqual(paged, { page: "3", pageSize: "10", createdFrom: "2026-01-01" });
  assert.notDeepEqual(offset, paged);
});

test("a refusal throws by default, so a mistake surfaces while it is cheap", () => {
  assert.throws(
    () =>
      quarkinoAdapter.toQuery(page2({ sort: [{ field: "name", dir: "asc" }] }), {
        pagination: "page-size",
      }),
    UnsupportedQueryError,
  );
});

test("a filter just chosen clears the ones it excludes, and one already set does not", () => {
  const excludes = { folder: ["unfiled"] };
  const before = { page: 2, pageSize: 25, filters: { unfiled: "true" } };
  assert.deepEqual(
    withoutExcluded(before, withFilter(before, "folder", "Banners"), excludes).filters,
    { folder: "Banners" },
  );
  // A tab that sets "unfiled" beside a folder already chosen is the tab's to settle.
  const chosen = { page: 1, pageSize: 25, filters: { folder: "Banners" } };
  const next = withFilter(chosen, "unfiled", "true");
  assert.equal(withoutExcluded(chosen, next, excludes), next);
});
