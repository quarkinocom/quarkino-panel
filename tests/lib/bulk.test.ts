/**
 * The bulk result, and the two things that go wrong with it.
 *
 * `ux` and `operator-experience` both demand per-record results rather than
 * one aggregate verdict, and both give the same reason: "3 of 10 failed" sends
 * an operator hunting for which three. So the failures worth testing are the
 * ones that quietly destroy that answer — a fan-out that loses which id a
 * rejection belonged to, and a rejection whose own text leaks onto a screen.
 */
import test from "node:test";
import assert from "node:assert/strict";

import { TRANSPORT_ERROR } from "../../src/lib/api/app-error.ts";
import {
  collectBulkResults,
  failuresFirst,
  summariseBulk,
  type BulkRecordResult,
} from "../../src/lib/api/bulk.ts";

const records: BulkRecordResult[] = [
  { id: "a", ok: true },
  { id: "b", ok: false, error: "refused" },
  { id: "c", ok: true },
  { id: "d", ok: false },
];

test("the counts are derived from the records, not taken on trust", () => {
  // The same call `data-layer` makes about `hasMore`: one derivation beats two
  // sources that can disagree. If a server ever miscounts, the summary still
  // matches the list printed under it.
  const summary = summariseBulk("archive", records);
  assert.equal(summary.processed, 4);
  assert.equal(summary.succeeded, 2);
  assert.equal(summary.failed, 2);
  assert.equal(summary.dryRun, false);
  assert.equal(summary.action, "archive");
});

test("a failure with no message is still a failure", () => {
  // `{ id, ok }` is all the spec requires; `error` is optional. Counting only
  // the ones that explained themselves would under-report.
  assert.equal(summariseBulk("x", [{ id: "d", ok: false }]).failed, 1);
});

test("a dry run says so in the result", () => {
  // An operator who thinks a preview was the real thing runs it twice.
  assert.equal(summariseBulk("x", records, true).dryRun, true);
});

test("failures come first, and order within a group is left alone", () => {
  assert.deepEqual(
    failuresFirst(records).map((record) => record.id),
    ["b", "d", "a", "c"],
  );
});

test("a fan-out attributes every rejection to its own record", () => {
  // This is the whole point. Twenty-five requests that report "some failed"
  // have thrown away the answer the operator came for.
  return collectBulkResults("retry", ["a", "b", "c"], async (id) => {
    if (id === "b") {
      throw { code: TRANSPORT_ERROR.NETWORK, message: "no route to host", status: 0 };
    }
    return id;
  }).then((result) => {
    assert.equal(result.processed, 3);
    assert.equal(result.failed, 1);
    assert.deepEqual(result.results, [
      { id: "a", ok: true },
      { id: "b", ok: false, error: "no route to host" },
      { id: "c", ok: true },
    ]);
  });
});

test("a rejection that is not an AppError contributes no message", async () => {
  // A thrown Error's text is not localised, and on some runtimes it carries
  // the request URL — which is how a token in a query string reaches a
  // screenshot. `data-layer` makes the same rule for single requests.
  const result = await collectBulkResults("retry", ["a"], async () => {
    throw new Error("fetch failed: https://api.internal/x?token=sekrit");
  });
  assert.deepEqual(result.results, [{ id: "a", ok: false }]);
  assert.equal(JSON.stringify(result).includes("sekrit"), false);
});

test("a fan-out waits for all of them, including the ones that failed early", async () => {
  // `Promise.all` would reject on the first failure and lose every later
  // result — the failure mode that turns a partial success into no answer.
  const seen: string[] = [];
  const result = await collectBulkResults("retry", ["a", "b", "c"], async (id) => {
    seen.push(id);
    if (id === "a") throw new Error("first");
    return id;
  });
  assert.deepEqual(seen, ["a", "b", "c"]);
  assert.equal(result.processed, 3);
  assert.equal(result.succeeded, 2);
});
