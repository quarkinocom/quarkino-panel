/**
 * The arithmetic and the rules a list screen runs on, tested without a DOM.
 *
 * The earlier DoD asks for tests over state rendering and the sort interaction. What
 * can actually be wrong there is not the markup — it is the arithmetic and two
 * rules that are invisible when broken: that re-sorting returns to page 1, and
 * that a sortable column is only offered where the endpoint will accept it.
 * Both live in `list-query.ts` rather than in the table, because the detail
 * shell and the saved view need the same ones.
 */
import test from "node:test";
import assert from "node:assert/strict";

import {
  acceptedSortFields,
  isFiltered,
  listHref,
  listQueryFromParams,
  listQueryToParams,
  isListQueryParam,
  clearedQuery,
  withFilter,
  withRange,
  withSearch,
  nextSortDirection,
  pageCount,
  sortDirectionFor,
  withPage,
  withPageSize,
  withSort,
  type ListQuery,
} from "../../src/lib/api/list-query.ts";

const base: ListQuery = { page: 3, pageSize: 25 };

test("a total divides into pages, and an empty list still has a page 1", () => {
  assert.equal(pageCount(0, 25), 1);
  assert.equal(pageCount(1, 25), 1);
  assert.equal(pageCount(25, 25), 1);
  assert.equal(pageCount(26, 25), 2);
  assert.equal(pageCount(100, 25), 4);
  // A page size of zero is a caller bug, not a division by zero.
  assert.equal(pageCount(100, 0), 1);
});

test("the sort cycle returns to unsorted rather than toggling forever", () => {
  // Two-state would leave an operator no way back to the endpoint's own
  // default order, which is often the meaningful one.
  assert.equal(nextSortDirection(undefined), "asc");
  assert.equal(nextSortDirection("asc"), "desc");
  assert.equal(nextSortDirection("desc"), undefined);
});

test("re-sorting returns to page 1", () => {
  // The rule that is invisible when it breaks: page 3 of the old order is not
  // page 3 of the new one, and the table looks like it worked.
  assert.equal(withSort(base, "name", "asc").page, 1);
  assert.equal(withSort(base, "name", undefined).page, 1);
  assert.equal(withPageSize(base, 50).page, 1);
  // Paging itself does not, obviously.
  assert.equal(withPage(base, 4).page, 4);
  assert.equal(withPage(base, 0).page, 1, "page 0 does not exist");
});

test("sorting replaces rather than accumulates, and clearing removes the key", () => {
  const sorted = withSort(base, "name", "asc");
  assert.deepEqual(sorted.sort, [{ field: "name", dir: "asc" }]);

  const resorted = withSort(sorted, "amount", "desc");
  assert.deepEqual(
    resorted.sort,
    [{ field: "amount", dir: "desc" }],
    "the backend cannot express a second sort column",
  );

  const cleared = withSort(resorted, "amount", undefined);
  assert.equal("sort" in cleared, false, "cleared means absent, not an empty array");
});

test("the direction is read back per field", () => {
  const sorted = withSort(base, "name", "desc");
  assert.equal(sortDirectionFor(sorted, "name"), "desc");
  assert.equal(sortDirectionFor(sorted, "amount"), undefined);
  assert.equal(sortDirectionFor(base, "name"), undefined);
});

test("a cleared search box is not a filter", () => {
  assert.equal(isFiltered(base), false);
  assert.equal(isFiltered({ ...base, filters: {} }), false);
  assert.equal(isFiltered({ ...base, filters: { name: "" } }), false);
  assert.equal(isFiltered({ ...base, filters: { name: undefined } }), false);
  assert.equal(isFiltered({ ...base, filters: { name: "a" } }), true);
  // False is a filter. "Only inactive records" narrows the question.
  assert.equal(isFiltered({ ...base, filters: { active: false } }), true);
  assert.equal(isFiltered({ ...base, range: { from: "2026-01-01" } }), true);
  assert.equal(isFiltered({ ...base, range: {} }), false);
});

test("an endpoint that does not sort accepts no sort field at all", () => {
  assert.deepEqual(acceptedSortFields({ pagination: "page-limit" }, ["name", "amount"]), []);
});

test("an endpoint that sorts accepts only the fields it lists", () => {
  const endpoint = { pagination: "page-size", sortable: ["name", "createdAt"] } as const;
  assert.deepEqual(acceptedSortFields(endpoint, ["name", "amount", "createdAt"]), [
    "name",
    "createdAt",
  ]);
  assert.deepEqual(acceptedSortFields(endpoint, ["amount"]), []);
});

/* ---- A query in the URL ------------------------------------------------- */

test("a default query produces a clean URL", () => {
  // A URL is read by people and pasted into chat windows. `?page=2` beats
  // `?page=2&pageSize=25&sort=&filters=%7B%7D`.
  assert.equal(listQueryToParams({ page: 1, pageSize: 25 }, { pageSize: 25 }).toString(), "");
  assert.equal(listQueryToParams({ page: 2, pageSize: 25 }, { pageSize: 25 }).toString(), "page=2");
  assert.equal(listHref("/records", { page: 1, pageSize: 25 }, { pageSize: 25 }), "/records");
});

test("a query round-trips through the URL", () => {
  const query: ListQuery = {
    page: 3,
    pageSize: 50,
    sort: [{ field: "name", dir: "desc" }],
    filters: { status: "active" },
    range: { from: "2026-01-01", to: "2026-02-01" },
  };
  const params = listQueryToParams(query, { pageSize: 25 });
  assert.deepEqual(
    listQueryFromParams(params, { pageSize: 25, pageSizes: [25, 50] }),
    query,
    "what went into the URL did not come back",
  );
});

test("a query owns six fixed parameters and the filter prefix, and nothing else", () => {
  for (const owned of ["page", "pageSize", "q", "sort", "from", "to", "f.status", "f."]) {
    assert.equal(isListQueryParam(owned), true, owned);
  }
  // The two that were being destroyed, and the shape of every future one: a
  // screen owns parameters a list query has never heard of.
  for (const foreign of ["view", "scope", "tab", "highlight", "f", "pagesize", "Q"]) {
    assert.equal(isListQueryParam(foreign), false, foreign);
  }
});

test("everything a list query does not own survives being written back", () => {
  // `useListQueryUrl` builds its next URL from `listQueryToParams`, which
  // returns a *fresh* `URLSearchParams` — so without this the hook deleted
  // every parameter beside the query. `SavedViews` documents `activeId` as
  // "the id in the URL, so a view is linkable", and one character typed into
  // the search box unlinked it.
  const current = new URLSearchParams("page=2&view=v_88&scope=trash&f.status=active");
  const next = listQueryToParams({ page: 1, pageSize: 25, search: "north" }, { pageSize: 25 });
  for (const [key, value] of current) if (!isListQueryParam(key)) next.append(key, value);

  assert.equal(next.get("view"), "v_88");
  assert.equal(next.get("scope"), "trash");
  assert.equal(next.get("q"), "north");
  // …and the query's own parameters are replaced rather than accumulated: the
  // page it was on and the filter it had are the *old* query's, not the new
  // one's, and carrying them through would page a fresh search to page 2.
  assert.equal(next.get("page"), null);
  assert.equal(next.get("f.status"), null);
});

test("descending sort uses the same `-field` form the wire does", () => {
  // One convention, not one for the wire and another for the URL.
  assert.equal(
    listQueryToParams({ page: 1, pageSize: 25, sort: [{ field: "amount", dir: "desc" }] }).get(
      "sort",
    ),
    "-amount",
  );
  assert.deepEqual(
    listQueryFromParams(new URLSearchParams("sort=-amount"), { pageSize: 25 }).sort,
    [{ field: "amount", dir: "desc" }],
  );
});

test("a URL is user input, and is parsed rather than trusted", () => {
  const read = (search: string) =>
    listQueryFromParams(new URLSearchParams(search), { pageSize: 25, pageSizes: [10, 25, 50] });

  // A typo produces these as readily as an attack does.
  assert.equal(read("page=-4").page, 1);
  assert.equal(read("page=abc").page, 1);
  assert.equal(read("page=0").page, 1);
  // Asking a server for a hundred thousand records because a URL said so is
  // the difference between a slow page and an outage.
  assert.equal(read("pageSize=100000").pageSize, 25);
  assert.equal(read("pageSize=-1").pageSize, 25);
  assert.equal(read("pageSize=50").pageSize, 50);
});

test("an empty filter in the URL is not a filter", () => {
  const query = listQueryFromParams(new URLSearchParams("f.name=&f.status=active"), {
    pageSize: 25,
  });
  assert.deepEqual(query.filters, { status: "active" });
  assert.equal(isFiltered(query), true);
  assert.equal(
    isFiltered(listQueryFromParams(new URLSearchParams("f.name="), { pageSize: 25 })),
    false,
  );
});

/* ---- Search, and the filters around it ---------------------------------- */

test("search is a field of its own, and clearing it removes the key", () => {
  // Not a filter, because the parameter's name is the backend's — `q` on
  // Quarkino — and filters go through the adapter untouched. A screen sending
  // `q` itself would silently return everything against a backend that names
  // it otherwise.
  const searched = withSearch(base, "widget");
  assert.equal(searched.search, "widget");
  assert.equal(searched.page, 1, "a new question starts at page 1");
  assert.equal("search" in withSearch(searched, ""), false);
  assert.equal("search" in withSearch(searched, "   "), false, "whitespace is not a query");
});

test("a search counts as filtering, so empty means nothing matched", () => {
  // If this disagreed with the bar's chips, the empty state and the chips
  // would be telling the operator different things.
  assert.equal(isFiltered(withSearch(base, "widget")), true);
  assert.equal(isFiltered(withSearch(base, "")), false);
});

test("setting a filter returns to page 1; clearing the last one removes the key", () => {
  const one = withFilter(base, "status", "active");
  assert.deepEqual(one.filters, { status: "active" });
  assert.equal(one.page, 1);

  const two = withFilter(one, "region", ["n", "e"]);
  assert.deepEqual(two.filters, { status: "active", region: ["n", "e"] });

  assert.deepEqual(withFilter(two, "region", undefined).filters, { status: "active" });
  // An empty array is not a filter — a multi-select with nothing chosen is not
  // a request for records matching nothing.
  assert.deepEqual(withFilter(two, "region", []).filters, { status: "active" });
  assert.equal("filters" in withFilter(withFilter(two, "region", []), "status", ""), false);
});

test("a range is set and cleared as one thing", () => {
  const ranged = withRange(base, { from: "2026-01-01" });
  assert.deepEqual(ranged.range, { from: "2026-01-01" });
  assert.equal(ranged.page, 1);
  assert.equal("range" in withRange(ranged, {}), false);
});

test("clearing keeps the page size, because that is not part of the question", () => {
  const busy = withFilter(withSearch({ ...base, pageSize: 100 }, "x"), "status", "active");
  assert.deepEqual(clearedQuery(busy), { page: 1, pageSize: 100 });
});

test("search survives the URL round-trip", () => {
  const query = withSearch(base, "north wing");
  const params = listQueryToParams(query, { pageSize: 25 });
  assert.equal(params.get("q"), "north wing");
  assert.equal(listQueryFromParams(params, { pageSize: 25 }).search, "north wing");
});
