/** Days as instants, for the endpoints that take no bare day. */
import assert from "node:assert/strict";
import test from "node:test";

import { rangeParams } from "../../src/lib/api/adapter.ts";
import { emptyListQuery, withRange, type ListEndpoint } from "../../src/lib/api/list-query.ts";
import { instantsOf } from "../../src/lib/instant.ts";

const days = { from: "2026-12-01", to: "2026-12-31" };

test("a span of days ends when the day after it begins", () => {
  const { from, to } = instantsOf(days);
  assert.equal(Date.parse(to!) - Date.parse(from!), 31 * 86_400_000);
  assert.deepEqual(instantsOf({}), {});
});

test("an endpoint of instants is sent instants, and one of days its days", () => {
  const query = withRange(emptyListQuery(20), days);
  const endpoint = (range: ListEndpoint["range"]): ListEndpoint => ({
    pagination: "cursor",
    itemsKey: "items",
    range,
  });
  assert.deepEqual(rangeParams("test", query, endpoint({ from: "from", to: "to" })), days);
  assert.deepEqual(
    rangeParams("test", query, endpoint({ from: "from", to: "to", instants: true })),
    instantsOf(days),
  );
});
