import assert from "node:assert/strict";
import test from "node:test";

import { joinDateTime, splitDateTime } from "../../src/components/ui/datetime-input-value.ts";

test("a stored value is read as its two halves", () => {
  assert.deepEqual(splitDateTime("2026-09-22T14:30"), { day: "2026-09-22", time: "14:30" });
  assert.deepEqual(splitDateTime("2026-09-22 09:05"), { day: "2026-09-22", time: "09:05" });
});

test("seconds and a zone are cut away, not trusted", () => {
  assert.deepEqual(splitDateTime("2026-09-22T14:30:45Z"), { day: "2026-09-22", time: "14:30" });
  assert.deepEqual(splitDateTime("2026-09-22T14:30:00+03:30"), {
    day: "2026-09-22",
    time: "14:30",
  });
});

test("a bad half is none, and nothing is none", () => {
  assert.deepEqual(splitDateTime("2026-09-22"), { day: "2026-09-22", time: null });
  assert.deepEqual(splitDateTime("2026-09-22T25:00"), { day: "2026-09-22", time: null });
  assert.deepEqual(splitDateTime("22/09/2026T14:30"), { day: null, time: "14:30" });
  assert.deepEqual(splitDateTime(null), { day: null, time: null });
  assert.deepEqual(splitDateTime(undefined), { day: null, time: null });
  assert.deepEqual(splitDateTime(""), { day: null, time: null });
});

test("half a datetime is not a datetime", () => {
  assert.equal(joinDateTime({ day: "2026-09-22", time: "14:30" }), "2026-09-22T14:30");
  assert.equal(joinDateTime({ day: "2026-09-22", time: null }), null);
  assert.equal(joinDateTime({ day: null, time: "14:30" }), null);
});
