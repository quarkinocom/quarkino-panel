import assert from "node:assert/strict";
import test from "node:test";

import { toInstant, toWallClock } from "../../src/lib/forms/wall-clock.ts";

test("an instant is read on the zone's clock, and goes back as the same instant", () => {
  assert.equal(toWallClock("2026-07-21T21:30:00Z", "Asia/Tehran"), "2026-07-22T01:00");
  assert.equal(toInstant("2026-07-22T01:00", "Asia/Tehran"), "2026-07-21T21:30:00.000Z");
  assert.equal(toWallClock("2026-07-22T00:05:00+00:00", "UTC"), "2026-07-22T00:05");
});

test("a change of clocks does not move the time that was chosen", () => {
  // New York goes from -05:00 to -04:00 at 07:00Z on 8 March 2026.
  assert.equal(toInstant("2026-03-08T01:30", "America/New_York"), "2026-03-08T06:30:00.000Z");
  assert.equal(toInstant("2026-03-08T03:30", "America/New_York"), "2026-03-08T07:30:00.000Z");
});

test("a reading with no zone is kept, and what is not a date-time is nothing", () => {
  assert.equal(toWallClock("2026-07-21T08:30", "Asia/Tehran"), "2026-07-21T08:30");
  for (const nothing of [null, "", "soon", 12]) assert.equal(toWallClock(nothing), null);
  assert.equal(toInstant(null), null);
  assert.equal(toInstant("2026-07-21"), null);
});
