/**
 * The list adapter against every pagination shape the spec actually contains.
 *
 * Driven from `tests/support/specs.ts` rather than from a list somebody typed.
 * The distinction is the whole issue: a hand-listed suite is right on the day
 * it is written, keeps passing after a spec is regenerated, and describes the
 * previous version of a contract while claiming to describe this one.
 *
 * What makes this a test rather than a tautology is that the enumeration
 * **classifies**. A parameter combination the adapter handles gets a dialect
 * name; anything else is `unknown`, and the first test below asserts there are
 * none. A regenerated spec that introduces a shape nobody wrote code for fails
 * here, by name.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { paginationParams, setUnsupportedHandler } from "../../src/lib/api/adapter.ts";
import type { ListEndpoint, ListQuery } from "../../src/lib/api/list-query.ts";
import { quarkinoAdapter } from "../../src/lib/api/adapters/quarkino.ts";
import { withFilter, withPage, withPageSize, withSort } from "../../src/lib/api/list-query.ts";
import { loadSpec, NOT_LISTS, paginatedEndpoints, type PaginationShape } from "../support/specs.ts";

const ENDPOINTS = paginatedEndpoints();

const query = (page: number, pageSize: number): ListQuery => ({ page, pageSize });

/** Every classified shape is one the type can express. */
const HANDLED: Record<Exclude<PaginationShape, "unknown">, true> = {
  "page-limit": true,
  "page-per-page": true,
  "page-size": true,
  "limit-offset": true,
  cursor: true,
  capped: true,
};

test("every pagination shape in the spec is one the adapter can describe", () => {
  const unknown = ENDPOINTS.filter((endpoint) => endpoint.shape === "unknown");

  assert.deepEqual(
    unknown.map(
      (endpoint) => `${endpoint.backend} ${endpoint.path} [${endpoint.params.join("+")}]`,
    ),
    [],
    "a spec documents a pagination shape ListEndpoint cannot express — add a dialect, " +
      "and decide what a page beyond the first means for it before you do",
  );

  for (const endpoint of ENDPOINTS) {
    assert.ok(
      endpoint.shape in HANDLED,
      `${endpoint.backend} ${endpoint.path}: ${endpoint.shape} is not a dialect paginationParams handles`,
    );
  }
});

test("the spec still contains the shapes the Quarkino adapter relies on", () => {
  // The other direction, and the one that rots quietly: Quarkino's list
  // endpoints take `page`+`pageSize`, and its capped ones take a bare
  // `limit`. If either disappears, the adapter's assumptions have moved on.
  const present = new Set(ENDPOINTS.map((endpoint) => endpoint.shape));
  for (const shape of ["page-size", "cursor", "capped"] as const) {
    assert.ok(
      present.has(shape),
      `no endpoint in the spec uses "${shape}" any more — the spec moved on`,
    );
  }
});

test("each shape sends exactly the parameters its endpoints declare", () => {
  // The parameters the adapter emits must be a subset of the ones the endpoint
  // documents. Sending an undocumented one is how `page` reaches an endpoint
  // that answers with the first rows regardless and looks like it worked.
  for (const endpoint of ENDPOINTS) {
    if (endpoint.shape === "unknown" || endpoint.shape === "capped") continue;

    const descriptor: ListEndpoint = { pagination: endpoint.shape };
    const sent = Object.keys(
      paginationParams(
        endpoint.backend,
        endpoint.shape === "cursor" ? { ...query(2, 25), cursor: "abc" } : query(2, 25),
        descriptor,
      ),
    );

    for (const name of sent) {
      assert.ok(
        endpoint.params.includes(name),
        `${endpoint.backend} ${endpoint.path} (${endpoint.shape}): the adapter sends "${name}", ` +
          `which this endpoint does not document. It declares [${endpoint.params.join(", ")}].`,
      );
    }
  }
});

test("limit-offset multiplies the page out rather than renaming it", () => {
  const offsets = paginationParams("quarkino", query(3, 20), { pagination: "limit-offset" });

  // An offset endpoint may take no `page` at all, so a page number that is
  // merely renamed produces a table repeating its first page forever.
  assert.deepEqual(offsets, { limit: "20", offset: "40" });
  assert.deepEqual(paginationParams("quarkino", query(1, 20), { pagination: "limit-offset" }), {
    limit: "20",
    offset: "0",
  });
});

test("a cursor endpoint sends the cursor it was given, and refuses a page without one", () => {
  const refusals: string[] = [];
  const previous = setUnsupportedHandler((error) => refusals.push(error.message));

  try {
    const cursor: ListEndpoint = { pagination: "cursor" };
    assert.deepEqual(paginationParams("quarkino", query(1, 20), cursor), { limit: "20" });
    assert.deepEqual(paginationParams("quarkino", { ...query(2, 20), cursor: "abc" }, cursor), {
      limit: "20",
      cursor: "abc",
    });
    assert.equal(refusals.length, 0);

    paginationParams("quarkino", query(2, 20), cursor);
    assert.equal(refusals.length, 1, "without its cursor, page 2 would be page 1 again");
  } finally {
    setUnsupportedHandler(previous);
  }
});

test("nextCursor alone says whether a cursor list has more", () => {
  const endpoint: ListEndpoint = { pagination: "cursor", itemsKey: "items" };
  const read = (nextCursor: string | null) =>
    quarkinoAdapter.fromResponse(
      { items: [{ id: 1 }, { id: 2 }], nextCursor, limit: 2 },
      query(1, 2),
      endpoint,
    );

  assert.equal(read("abc").hasMore, true);
  assert.equal(read("abc").nextCursor, "abc");
  // A full page that is the last one: counting rows would offer a next page.
  assert.equal(read(null).hasMore, false);
  assert.equal(read(null).nextCursor, null);
});

test("changing the question drops the cursor", () => {
  const asked: ListQuery = { page: 3, pageSize: 20, cursor: "abc" };
  for (const next of [
    withSort(asked, "createdAt", "desc"),
    withFilter(asked, "status", "PAID"),
    withPage(asked, 1),
    withPageSize(asked, 50),
  ]) {
    assert.ok(!("cursor" in next), "a cursor belongs to the question it was given for");
  }
});

test("the endpoints set aside as not lists are still in the spec", () => {
  for (const path of Object.keys(NOT_LISTS)) {
    assert.ok(loadSpec("quarkino").paths[path], `${path} left the spec; take it out of NOT_LISTS`);
  }
});

test("a capped endpoint sends only its limit, and refuses a second page", () => {
  const refusals: string[] = [];
  const previous = setUnsupportedHandler((error) => refusals.push(error.message));

  try {
    assert.deepEqual(paginationParams("quarkino", query(1, 20), { pagination: "capped" }), {
      limit: "20",
    });
    assert.equal(refusals.length, 0, "the first page is not a refusal");

    paginationParams("quarkino", query(2, 20), { pagination: "capped" });
    assert.equal(refusals.length, 1, "a page beyond the first must be refused, not answered");
    assert.match(refusals[0], /no page parameter/);
  } finally {
    setUnsupportedHandler(previous);
  }
});

test("the capped endpoints are the ones with a documented ceiling", () => {
  const capped = ENDPOINTS.filter((endpoint) => endpoint.shape === "capped");

  // Each states a maximum: /admin/search/ caps at 20, i18n coverage at 1000.
  // A page size above the documented maximum is a 400, so the cap belongs to the endpoint descriptor
  // rather than to a preference.
  assert.ok(capped.length > 0, "the enumeration found no capped endpoints at all");
  assert.ok(
    capped.some((endpoint) => typeof endpoint.maxSize === "number"),
    "a capped endpoint with no documented maximum would be a cap nobody can respect",
  );
});
