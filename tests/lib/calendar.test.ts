/**
 * The calendar arithmetic, round-tripped.
 *
 * This was `scripts/check-calendar.mjs` — 2,922 assertions with a hand-rolled
 * `check()` and a failure count printed at the end. It was a unit test wearing
 * a script costume, written that way only because the repo had no runner. It
 * has one now.
 *
 * It still imports `src/lib/calendar.ts` directly rather than restating the
 * algorithm: the first version of the script carried its own copy of the rules,
 * which meant it could pass while the module it guarded drifted underneath.
 */
import test from "node:test";
import assert from "node:assert/strict";

import {
  addCalendarMonths,
  daysInCalendarMonth as daysInMonth,
  fromCalendarDate,
  isSameCalendarDay,
  monthGrid,
  toCalendarDate,
  weekdayOrder,
  weekStartsOn,
} from "../../src/lib/calendar.ts";

const isoOf = (year: number, month: number, day: number, calendar: "persian" | "gregory") =>
  fromCalendarDate({ year, month, day }, calendar).toISOString().slice(0, 10);

test("every day of eight Jalali years survives a round trip", () => {
  // Leap years are the point: 1399 and 1403 are leap, 1400 and 1401 are not.
  let roundTripped = 0;
  const wrong: string[] = [];
  for (let year = 1398; year <= 1405; year++) {
    for (let month = 1; month <= 12; month++) {
      for (let day = 1; day <= daysInMonth(year, month, "persian"); day++) {
        const back = toCalendarDate(fromCalendarDate({ year, month, day }, "persian"), "persian");
        if (back.year !== year || back.month !== month || back.day !== day) {
          wrong.push(`${year}-${month}-${day} came back as ${JSON.stringify(back)}`);
        }
        roundTripped++;
      }
    }
  }
  assert.deepEqual(wrong, [], wrong.join("\n"));
  assert.equal(
    roundTripped,
    2922,
    "the range itself moved, so this test now covers something else",
  );
});

test("a leap year has a thirty-day Esfand and a common year has twenty-nine", () => {
  assert.equal(daysInMonth(1399, 12, "persian"), 30);
  assert.equal(daysInMonth(1403, 12, "persian"), 30);
  assert.equal(daysInMonth(1400, 12, "persian"), 29);
  assert.equal(daysInMonth(1401, 12, "persian"), 29);
  assert.equal(daysInMonth(1405, 12, "persian"), 29);
});

test("the first six Jalali months have 31 days and the next five have 30", () => {
  assert.equal(daysInMonth(1404, 1, "persian"), 31);
  assert.equal(daysInMonth(1404, 6, "persian"), 31);
  assert.equal(daysInMonth(1404, 7, "persian"), 30);
  assert.equal(daysInMonth(1404, 11, "persian"), 30);
});

test("Nowruz lands where the leap year before it puts it", () => {
  // 1403 is leap, so its Esfand runs to the 30th and pushes Nowruz 1404 to the
  // 21st. 1404 is common, so 29 Esfand 1404 is the 20th. Getting these two
  // backwards is exactly the off-by-one this test exists to catch — and it did
  // catch it, in the author rather than in the code.
  assert.equal(isoOf(1403, 12, 30, "persian"), "2025-03-20");
  assert.equal(isoOf(1404, 1, 1, "persian"), "2025-03-21");
  assert.equal(isoOf(1405, 1, 1, "persian"), "2026-03-21");
  assert.equal(isoOf(1404, 12, 29, "persian"), "2026-03-20");
});

test("the UTC anchor still names the right day in Tehran", () => {
  // The arithmetic is anchored to UTC midnight on purpose: a calendar day is a
  // label, not an instant, and the picker chooses labels. Tehran is the zone
  // that would expose a drift.
  const inTehran = (iso: string) =>
    new Intl.DateTimeFormat("en-u-ca-persian", {
      year: "numeric",
      month: "numeric",
      day: "numeric",
      timeZone: "Asia/Tehran",
    }).format(new Date(iso));

  assert.equal(inTehran("2026-03-21T00:00:00Z"), "1/1/1405 AP");
  assert.equal(inTehran("2026-03-20T00:00:00Z"), "12/29/1404 AP");
});

test("the two calendars disagree about where a month starts", () => {
  assert.equal(isoOf(1404, 7, 1, "persian"), "2025-09-23");
});

test("Gregorian still works, including its own leap day", () => {
  assert.deepEqual(
    toCalendarDate(fromCalendarDate({ year: 2024, month: 2, day: 29 }, "gregory"), "gregory"),
    { year: 2024, month: 2, day: 29 },
  );
  assert.equal(daysInMonth(2024, 2, "gregory"), 29);
  assert.equal(daysInMonth(2025, 2, "gregory"), 28);
});

test("one instant is a different day label in each calendar", () => {
  const nowruz = new Date("2026-03-21T00:00:00Z");
  assert.deepEqual(toCalendarDate(nowruz, "persian"), { year: 1405, month: 1, day: 1 });
  assert.deepEqual(toCalendarDate(nowruz, "gregory"), { year: 2026, month: 3, day: 21 });
});

test("digits follow the locale", () => {
  assert.equal(new Intl.NumberFormat("fa").format(1234), "\u06F1\u066C\u06F2\u06F3\u06F4");
  assert.equal(new Intl.NumberFormat("en").format(1234), "1,234");
});

test("a Persian month outside 1–12 is refused by name, not turned into an invalid date", () => {
  // `noUncheckedIndexedAccess` found this: the month indexes a table of
  // twelve rows, and a thirteenth read `undefined`, became NaN, and surfaced
  // as Intl's "Invalid time value" three calls later.
  for (const month of [0, 13, 1.5]) {
    assert.throws(
      () => fromCalendarDate({ year: 1403, month, day: 1 }, "persian"),
      (error: unknown) =>
        error instanceof RangeError && error.message === `No persian date for 1403-${month}-1`,
      `month ${month}`,
    );
  }
});

/*
 * The half of this module a picker is drawn with. The round trip above
 * held the conversion to 2,922 days and nothing held these — mutation testing
 * found 21 changes to them that no test in the suite noticed, including every
 * operator in the grid's arithmetic.
 */

test("a Persian week starts on Saturday and an English one on Sunday", () => {
  // Wrong here errors nowhere: it offsets every column of the grid by a day.
  assert.equal(weekStartsOn("persian"), 6);
  assert.equal(weekStartsOn("gregory"), 0);
  assert.deepEqual(weekdayOrder("persian"), [6, 0, 1, 2, 3, 4, 5]);
  assert.deepEqual(weekdayOrder("gregory"), [0, 1, 2, 3, 4, 5, 6]);
});

test("a month's grid is whole weeks from the week start, with the month inside it", () => {
  const cases = [
    // September 2026 begins on a Tuesday: two days of August lead it.
    { year: 2026, month: 9, calendar: "gregory", first: "2026-08-30", cells: 35 },
    // Mehr 1405 begins on 23 September, a Wednesday: four days lead from Saturday.
    { year: 1405, month: 7, calendar: "persian", first: "2026-09-19", cells: 35 },
    // February 2026 begins on a Sunday and has 28 days: exactly four weeks, no lead.
    { year: 2026, month: 2, calendar: "gregory", first: "2026-02-01", cells: 28 },
  ] as const;
  for (const { year, month, calendar, first, cells } of cases) {
    const grid = monthGrid(year, month, calendar);
    const label = `${calendar} ${year}-${month}`;
    assert.equal(grid.length, cells, `${label}: cells`);
    assert.equal(grid[0]!.toISOString().slice(0, 10), first, `${label}: first cell`);
    assert.equal(grid[0]!.getUTCDay(), weekStartsOn(calendar), `${label}: starts the week`);
    // One day apart, every cell.
    for (let index = 1; index < grid.length; index++) {
      assert.equal(grid[index]!.getTime() - grid[index - 1]!.getTime(), 86_400_000);
    }
    // The first and the last of the month are both in it.
    const days = grid.map((date) => toCalendarDate(date, calendar));
    assert.ok(
      days.some((d) => d.month === month && d.day === 1),
      `${label}: has the 1st`,
    );
    const last = daysInMonth(year, month, calendar);
    assert.ok(
      days.some((d) => d.month === month && d.day === last),
      `${label}: has the ${last}th`,
    );
  }
});

test("paging a month clamps the day and carries the year, both ways", () => {
  // The 31st of a month that has 30 stays in that month rather than rolling on.
  assert.deepEqual(addCalendarMonths({ year: 2026, month: 1, day: 31 }, 1, "gregory"), {
    year: 2026,
    month: 2,
    day: 28,
  });
  assert.deepEqual(addCalendarMonths({ year: 2026, month: 3, day: 15 }, -3, "gregory"), {
    year: 2025,
    month: 12,
    day: 15,
  });
  assert.deepEqual(addCalendarMonths({ year: 2026, month: 3, day: 15 }, 24, "gregory"), {
    year: 2028,
    month: 3,
    day: 15,
  });
  // Esfand into Farvardin, and Farvardin's 31st back into a 29-day Esfand.
  assert.deepEqual(addCalendarMonths({ year: 1405, month: 12, day: 29 }, 1, "persian"), {
    year: 1406,
    month: 1,
    day: 29,
  });
  assert.deepEqual(addCalendarMonths({ year: 1405, month: 1, day: 31 }, -1, "persian"), {
    year: 1404,
    month: 12,
    day: 29,
  });
});

test("the same calendar day is the same UTC day, whatever the hour", () => {
  const morning = new Date(Date.UTC(2026, 8, 23, 0, 0));
  const night = new Date(Date.UTC(2026, 8, 23, 23, 59));
  const next = new Date(Date.UTC(2026, 8, 24, 0, 0));
  assert.equal(isSameCalendarDay(morning, night), true);
  assert.equal(isSameCalendarDay(night, next), false);
  assert.equal(isSameCalendarDay(next, morning), false);
});
