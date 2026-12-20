/**
 * Which days a picker may offer, and the locale's week.
 */
import assert from "node:assert/strict";
import test from "node:test";

import {
  clampSpan,
  isDayAllowed,
  lastDays,
  monthSpan,
  seekAllowedDay,
  weekInfo,
} from "../../src/lib/calendar.ts";

test("the week is asked of the platform, and numbered as getUTCDay numbers it", () => {
  // Measured on Node 24 / ICU 78 before this was written. A table keyed on
  // the calendar system would have got en-GB's Monday wrong.
  assert.deepEqual(weekInfo("fa"), { firstDay: 6, weekend: [5] });
  assert.deepEqual(weekInfo("en"), { firstDay: 0, weekend: [6, 0] });
  assert.deepEqual(weekInfo("en-GB"), { firstDay: 1, weekend: [6, 0] });
});

test("the answer is one object per locale, which useSyncExternalStore needs", () => {
  assert.equal(weekInfo("fa"), weekInfo("fa"));
});

test("a locale the platform cannot read is no week, not a throw", () => {
  assert.equal(weekInfo("not a locale"), null);
});

test("bounds are inclusive ISO days, and isDisabled refuses the rest", () => {
  const bounds = {
    min: "2026-03-10",
    max: "2026-03-20",
    isDisabled: (day: string) => day === "2026-03-15",
  };
  assert.equal(isDayAllowed("2026-03-10", bounds), true);
  assert.equal(isDayAllowed("2026-03-20", bounds), true);
  assert.equal(isDayAllowed("2026-03-09", bounds), false);
  assert.equal(isDayAllowed("2026-03-21", bounds), false);
  assert.equal(isDayAllowed("2026-03-15", bounds), false);
  assert.equal(isDayAllowed("2026-03-15", {}), true);
});

test("seeking steps over a refused day and stops at a bound", () => {
  const bounds = {
    min: "2026-03-10",
    max: "2026-03-20",
    isDisabled: (day: string) => day === "2026-03-15" || day === "2026-03-16",
  };
  assert.equal(seekAllowedDay("2026-03-14", 1, bounds), "2026-03-17");
  assert.equal(seekAllowedDay("2026-03-17", -1, bounds), "2026-03-14");
  assert.equal(
    seekAllowedDay("2026-03-08", 7, bounds),
    null,
    "the 15th refused, the 22nd past max",
  );
  assert.equal(seekAllowedDay("2026-03-11", -1, bounds), "2026-03-10");
  assert.equal(seekAllowedDay("2026-03-10", -1, bounds), null);
  assert.equal(seekAllowedDay("2026-03-20", 1, bounds), null);
  // A week at a time keeps the column: the 8th is before min, the 15th refused.
  assert.equal(seekAllowedDay("2026-03-01", 7, { ...bounds, max: "2026-03-31" }), "2026-03-22");
});

test("a caller refusing every day costs a year of looking, not for ever", () => {
  assert.equal(seekAllowedDay("2026-03-10", 1, { isDisabled: () => true }), null);
});

test("a month crosses a year, in ISO days", () => {
  assert.equal(seekAllowedDay("2026-12-31", 1, {}), "2027-01-01");
  assert.equal(seekAllowedDay("2028-02-28", 1, {}), "2028-02-29");
});

test("the last n days end on today and count it", () => {
  assert.deepEqual(lastDays("2026-03-02", 7), { from: "2026-02-24", to: "2026-03-02" });
  assert.deepEqual(lastDays("2026-03-02", 1), { from: "2026-03-02", to: "2026-03-02" });
});

test("this month is the display calendar's month", () => {
  // 25 March 2026 is 5 Farvardin 1405, and Farvardin runs 21 March – 20 April.
  assert.deepEqual(monthSpan("2026-03-25", "persian"), { from: "2026-03-21", to: "2026-04-20" });
  assert.deepEqual(monthSpan("2026-03-25", "gregory"), { from: "2026-03-01", to: "2026-03-31" });
  // Esfand in a leap year has 30 days: 1403 is one.
  assert.deepEqual(monthSpan("2025-03-10", "persian"), { from: "2025-02-19", to: "2025-03-20" });
});

test("a span is cut to the bounds, and one they leave nothing of is null", () => {
  const span = { from: "2026-03-01", to: "2026-03-31" };
  assert.deepEqual(clampSpan(span, { min: "2026-03-10" }), {
    from: "2026-03-10",
    to: "2026-03-31",
  });
  assert.deepEqual(clampSpan(span, { max: "2026-03-05" }), {
    from: "2026-03-01",
    to: "2026-03-05",
  });
  assert.equal(clampSpan(span, { min: "2026-04-01" }), null);
});
