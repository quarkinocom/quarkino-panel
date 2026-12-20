/**
 * The fixture layer, driven through the real pipeline.
 *
 * Every assertion goes through `ApiClient` and a real adapter rather than
 * calling the fixture directly. That is the point of building it as a
 * `Transport`: if the fixture spoke the normalised shape, it would skip the
 * adapter — the very thing under development — and a mapping bug would sail
 * through every test in this file.
 */
import test from "node:test";
import assert from "node:assert/strict";

import { quarkinoAdapter } from "../../src/lib/api/adapters/quarkino.ts";
import { isAppError, type AppError } from "../../src/lib/api/app-error.ts";
import { ApiClient } from "../../src/lib/api/transport.ts";
import {
  FIXTURE_ERRORS,
  fixtureTransport,
  partialResult,
} from "../../src/lib/api/fixtures/transport.ts";
import { seedRecords, type DemoRecord } from "../../src/lib/api/fixtures/records.ts";
import type { ListEndpoint, ListQuery } from "../../src/lib/api/list-query.ts";
import type { ScenarioName } from "../../src/lib/api/fixtures/scenarios.ts";

const ENDPOINT: ListEndpoint = { pagination: "page-size", itemsKey: "items" };
const QUERY: ListQuery = { page: 1, pageSize: 25 };

function client(scenario: ScenarioName, adapter = quarkinoAdapter, error?: AppError) {
  return new ApiClient({
    baseUrl: "https://fixtures.test",
    adapter,
    // `none` everywhere here: the latency default exists so a *developer* sees
    // loading states, and a test that waits 300ms per case is a test suite
    // nobody runs.
    transport: fixtureTransport({ adapter, scenario, latency: "none", error }),
    fallbackMessage: "Something went wrong.",
  });
}

/* ---- The six scenarios (AC 2) ------------------------------------------ */

test("populated: a full first page, with a total beyond it", async () => {
  const result = await client("populated").list<DemoRecord>("/x", ENDPOINT, QUERY);
  assert.equal(result.items.length, 25);
  assert.equal(result.total, 57);
  assert.equal(result.hasMore, true);
  assert.equal(result.items[0].id, "rec_0001");
});

test("second-page: genuinely different rows, not the first page relabelled", async () => {
  // The bug a page-2 fixture is supposed to catch. A fixture that returns the
  // same rows makes a broken offset look like a working one.
  const first = await client("populated").list<DemoRecord>("/x", ENDPOINT, QUERY);
  const second = await client("second-page").list<DemoRecord>("/x", ENDPOINT, QUERY);

  assert.equal(second.page, 2);
  assert.equal(second.items[0].id, "rec_0026");
  assert.notEqual(first.items[0].id, second.items[0].id);
});

test("the last page is short and says there is no more", async () => {
  const result = await client("populated").list<DemoRecord>("/x", ENDPOINT, {
    page: 3,
    pageSize: 25,
  });
  assert.equal(result.items.length, 7, "57 records is two full pages and a short one");
  assert.equal(result.hasMore, false);
});

test("empty: no records, and a total of zero", async () => {
  const result = await client("empty").list<DemoRecord>("/x", ENDPOINT, QUERY);
  assert.deepEqual(result.items, []);
  assert.equal(result.total, 0);
  assert.equal(result.hasMore, false);
});

test("error: every documented status is available, already normalised", async () => {
  // Measured in an earlier issue. A screen can be pointed at any of them without inventing
  // a payload.
  for (const status of [400, 401, 403, 404, 409, 410, 413, 415, 422, 428, 429, 500, 503]) {
    const failure = FIXTURE_ERRORS[status];
    assert.ok(failure, `no fixture for ${status}`);
    assert.ok(isAppError(failure), `${status} is not an AppError`);

    await assert.rejects(
      () => client("error", quarkinoAdapter, failure).list("/x", ENDPOINT, QUERY),
      (thrown: AppError) => {
        assert.equal(thrown.status, status);
        return true;
      },
    );
  }
});

test("the 422 carries a nested field error, because a flat one is not enough", async () => {
  // `schema-forms` recurses into GROUP fields. A form that has only ever seen
  // `{ name: "..." }` has not been built.
  const failure = FIXTURE_ERRORS[422];
  assert.equal(failure.fields?.["address.city"], "is required");
});

test("the 500 carries a requestId, so a screen has one to show", async () => {
  // A request id is what support asks for. A screen will not render it unless
  // something produces one.
  assert.equal(typeof FIXTURE_ERRORS[500].requestId, "string");
});

test("partial: a per-record verdict, never one aggregate", async () => {
  const result = partialResult(20, 3);
  assert.equal(result.outcomes.length, 20);
  assert.ok(result.failed > 0 && result.succeeded > 0, "a partial result needs both");
  assert.equal(result.succeeded + result.failed, 20);
  for (const outcome of result.outcomes.filter((o) => !o.ok)) {
    assert.ok(isAppError(outcome.error), "a failed row has no error to show");
  }
});

test("slow: latency is real enough for an indicator to appear", async () => {
  // `loading-and-feedback`: nothing shows under 200ms. A fixture that answers
  // instantly means every skeleton is first seen by an operator.
  const started = Date.now();
  await new ApiClient({
    baseUrl: "https://fixtures.test",
    adapter: quarkinoAdapter,
    transport: fixtureTransport({
      adapter: quarkinoAdapter,
      scenario: "populated",
      latency: "normal",
    }),
    fallbackMessage: "x",
  }).list("/x", ENDPOINT, QUERY);

  assert.ok(Date.now() - started >= 200, "a fixture answered too fast to see a loading state");
});

/* ---- It goes through the adapter, not around it ------------------------- */

test("the fixture speaks the backend's dialect, and the adapter reads it", async () => {
  // If the fixture answered in the normalised shape it would skip the adapter,
  // and an adapter bug would pass every test here.
  const raw = await fixtureTransport({
    adapter: quarkinoAdapter,
    scenario: "populated",
    latency: "none",
  })({ method: "GET", path: "/x", query: { page: "1", pageSize: "25" } }, "https://x.test");
  const body = raw.body as Record<string, unknown>;
  assert.deepEqual(Object.keys(body).sort(), ["items", "page", "pageSize", "total"]);
  assert.equal("hasMore" in body, false, "the fixture answered in the normalised shape");

  const result = await client("populated").list<DemoRecord>("/x", ENDPOINT, QUERY);
  assert.equal(result.hasMore, true, "the adapter did not derive what the backend leaves out");
});

test("the offset dialect is exercised, not just the page one", async () => {
  // An offset endpoint takes limit+offset and no page.
  const result = await client("populated").list<DemoRecord>(
    "/x",
    { pagination: "limit-offset", itemsKey: "items" },
    { page: 2, pageSize: 25 },
  );
  assert.equal(result.items[0].id, "rec_0026", "offset was ignored");
});

/* ---- Determinism (testing) ---------------------------------------------- */

test("the same page twice is the same page", async () => {
  // No Math.random, no Date.now. A fixture that changes between runs makes a
  // visual-regression diff useless and hydrates into a mismatch.
  assert.deepEqual(seedRecords(5), seedRecords(5));
  assert.deepEqual(seedRecords(5, 10), seedRecords(5, 10));
  assert.notDeepEqual(seedRecords(5), seedRecords(5, 10));
});

test("no clock is read, so the server and the browser agree", () => {
  const [record] = seedRecords(1);
  assert.match(record.createdAt, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(record.createdAt, seedRecords(1)[0].createdAt);
});

/* ---- No product vocabulary (AC 4) --------------------------------------- */

test("a seeded record could be dropped into any fork unchanged", () => {
  // `panel-foundation`'s own test, applied to the data rather than the file.
  const forbidden = /\b(order|coupon|taxonomy|sku|tenant|invoice|refund)\b/i;
  const serialised = JSON.stringify(seedRecords(12));

  assert.doesNotMatch(serialised, forbidden, "product vocabulary reached the fixtures");
  assert.deepEqual(Object.keys(seedRecords(1)[0]).sort(), [
    "amount",
    "createdAt",
    "id",
    "name",
    "status",
    "updatedAt",
  ]);
});

test("cancelling a slow fixture stops it, rather than resolving later", async () => {
  const controller = new AbortController();
  const transport = fixtureTransport({ adapter: quarkinoAdapter, scenario: "slow" });
  const pending = transport(
    { method: "GET", path: "/x", signal: controller.signal },
    "https://x.test",
  );

  controller.abort();
  await assert.rejects(() => pending, "a cancelled request resolved anyway");
});
