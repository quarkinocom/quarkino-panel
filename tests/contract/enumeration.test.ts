/**
 * The test that makes the other contract tests worth having.
 *
 * A suite that reads a spec and asserts against the same spec is
 * unfalsifiable: it passes because its two halves agree, not because anything
 * is correct. What gives it teeth is the classifier — every parameter
 * combination has to *become* a dialect the adapter handles, and one that does
 * not becomes `unknown`.
 *
 * So the classifier is tested on shapes that are **not** in the spec today,
 * the same way `tests/gates/` runs each scanner against known-bad source. If a
 * backend starts paginating by cursor next month, this is what says so.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { classifyPagination, paginatedEndpoints } from "../support/specs.ts";

test("a shape the spec does not use today classifies as unknown", () => {
  // Cursor pagination is the obvious next thing a backend could adopt,
  // and it is the one the current adapter genuinely cannot express: there is
  // no page number to translate, and `ListQuery` carries no cursor.
  assert.equal(classifyPagination(["cursor", "limit"]), "unknown");
  assert.equal(classifyPagination(["after", "first"]), "unknown");
  // A page with no size beside it: no dialect says what to send for "how
  // many", and guessing a default is how a table asks for 20 rows from an
  // endpoint that returns 100.
  assert.equal(classifyPagination(["page"]), "unknown");
  // Nothing at all.
  assert.equal(classifyPagination([]), "unknown");
});

test("the classifier still recognises every dialect the adapter speaks", () => {
  // The other direction, so a narrowing that stops recognising a dialect
  // fails here rather than quietly reclassifying endpoints as unknown.
  assert.equal(classifyPagination(["page", "limit"]), "page-limit");
  assert.equal(classifyPagination(["page", "perPage"]), "page-per-page");
  assert.equal(classifyPagination(["page", "pageSize"]), "page-size");
  assert.equal(classifyPagination(["limit", "offset"]), "limit-offset");
  assert.equal(classifyPagination(["limit"]), "capped");
  // Any size parameter with no way of asking for a later page is a cap, not
  // just `limit` — the shape is what matters, not the spelling.
  assert.equal(classifyPagination(["count"]), "capped");
});

test("offset wins over page, for an endpoint that documents both", () => {
  // An endpoint taking `limit`, `offset` and `page`, treated as page-based,
  // would be sent a page number while it reads the offset, and the offset
  // would stay at zero — the first page, forever.
  assert.equal(classifyPagination(["limit", "offset", "page"]), "limit-offset");
});

test("the enumeration is reading the real spec, not an empty file", () => {
  // A path change, a rename, a JSON that parses to `{}`: every assertion above
  // would pass over nothing at all. This is the guard against a suite that is
  // green because it tested zero endpoints.
  const endpoints = paginatedEndpoints();
  assert.ok(
    endpoints.length > 50,
    `only ${endpoints.length} paginated endpoints found — the spec is not being read`,
  );
  assert.ok(endpoints.some((endpoint) => endpoint.backend === "quarkino"));
});
