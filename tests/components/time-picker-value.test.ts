/**
 * The wire format is 24-hour `HH:mm`, in every locale and both modes.
 *
 * This is `DatePicker`'s rule one control over — the clock is a presentation
 * and the value is not — and the reason it needs a test of its own is that the
 * failure is quieter than the date one. An ISO day stored in the wrong calendar
 * is off by a day and looks wrong; a time stored as it was *drawn* is off by
 * twelve hours and still parses.
 */
import assert from "node:assert/strict";
import test from "node:test";

import {
  clampTime,
  displayHour,
  enterDigit,
  fromDisplayHour,
  isHourAllowed,
  isTimeAllowed,
  roundToStep,
  hourOptions,
  meridiemOf,
  minuteOptions,
  nearestMinuteOption,
  parseTime,
  serialiseTime,
  timeAsDate,
} from "../../src/components/ui/time-picker-value.ts";
import {
  clockIn,
  dayPeriodLeads,
  dayPeriodName,
  formatTime,
  hourCycleFor,
} from "../../src/lib/format.ts";

test("a time survives the round trip it is stored for", () => {
  for (const wire of ["00:00", "09:05", "13:30", "23:59"]) {
    const parts = parseTime(wire);
    assert.ok(parts, wire);
    assert.equal(serialiseTime(parts), wire);
  }
});

test("an hour that is out of range is refused, not clamped", () => {
  // The clamp is the tempting fix and it is the wrong one: it turns a value
  // that is visibly wrong into one that is plausibly wrong, which is how a bad
  // record survives a round trip.
  for (const wire of ["24:00", "12:60", "-1:00", "9:5", "noon", "", "9:00 PM"]) {
    assert.equal(parseTime(wire), null, wire);
  }
  assert.equal(parseTime(null), null);
  assert.equal(parseTime(undefined), null);
});

test("a single-digit hour is read and written back padded", () => {
  // What a native time input emits is already padded; what a hand-written
  // fixture or a backend emits is not always.
  assert.deepEqual(parseTime("9:05"), { hour: 9, minute: 5 });
  assert.equal(serialiseTime({ hour: 9, minute: 5 }), "09:05");
});

test("the twelve-hour column starts at 12, because midnight is 12 AM", () => {
  assert.deepEqual(hourOptions(12), [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  assert.deepEqual(
    hourOptions(24),
    Array.from({ length: 24 }, (_, i) => i),
  );
  // Putting 12 last would sort midnight and noon — the two hours somebody is
  // most likely to want — to the bottom of a scrolling column.
  assert.equal(hourOptions(12)[0], 12);
});

test("every hour of the day survives display and back on both cycles", () => {
  for (let hour = 0; hour < 24; hour += 1) {
    assert.equal(fromDisplayHour(displayHour(hour, 24), meridiemOf(hour), 24), hour, `24h ${hour}`);
    assert.equal(fromDisplayHour(displayHour(hour, 12), meridiemOf(hour), 12), hour, `12h ${hour}`);
  }
});

test("midnight and noon are the two the twelve-hour clock gets wrong", () => {
  // `hour % 12` is 0 for both, and the naive round trip turns 00:00 into 00:00
  // and 12:00 into 00:00 — the same value, twelve hours apart.
  assert.equal(displayHour(0, 12), 12);
  assert.equal(displayHour(12, 12), 12);
  assert.equal(meridiemOf(0), "am");
  assert.equal(meridiemOf(12), "pm");
  assert.equal(fromDisplayHour(12, "am", 12), 0);
  assert.equal(fromDisplayHour(12, "pm", 12), 12);
});

test("a minute step that does not divide 60 is refused", () => {
  assert.deepEqual(minuteOptions(15), [0, 15, 30, 45]);
  assert.deepEqual(minuteOptions(30), [0, 30]);
  assert.equal(minuteOptions(1).length, 60);
  for (const bad of [0, -5, 7, 11, 61, 2.5]) {
    assert.throws(() => minuteOptions(bad), RangeError, String(bad));
  }
});

test("a value off the step highlights its nearest row, and a tie goes down", () => {
  assert.equal(nearestMinuteOption(37, 15), 30);
  assert.equal(nearestMinuteOption(38, 15), 45);
  // The tie: 7.5 is not a minute, so 22 and 23 against a 15 step are the real
  // edge — and 22 must not round up past the value it is meant to be showing.
  assert.equal(nearestMinuteOption(22, 15), 15);
  assert.equal(nearestMinuteOption(23, 15), 30);
  assert.equal(nearestMinuteOption(0, 5), 0);
  assert.equal(nearestMinuteOption(59, 5), 55);
});

test("the date handed to the formatter carries the time and no timezone of its own", () => {
  // Built in UTC deliberately: `format.ts` formats at DEFAULT_TIME_ZONE, so a
  // date built in local time reads shifted by the machine's offset — the
  // timezone half of the fixture bug an earlier issue records.
  const date = timeAsDate({ hour: 14, minute: 30 });
  assert.equal(date.getUTCHours(), 14);
  assert.equal(date.getUTCMinutes(), 30);
});

test("the reading follows the locale and the value does not", () => {
  const parts = parseTime("14:30");
  assert.ok(parts);
  const date = timeAsDate(parts);

  assert.equal(hourCycleFor("en"), 12);
  assert.equal(hourCycleFor("fa"), 24);

  // The same stored value, two readings — which is the whole point of storing
  // the 24-hour form.
  assert.match(formatTime(date, { locale: "en" }), /2:30/);
  assert.match(formatTime(date, { locale: "fa" }), /۱۴|14/);
});

test("the day period is the locale's own word, not a translated 'AM'", () => {
  // Read out of a formatted hour rather than written into messages/*.json: the
  // platform already holds it, and a message key would put a translation of an
  // English abbreviation where the locale has its own.
  assert.notEqual(dayPeriodName("am", { locale: "en" }), "");
  assert.notEqual(dayPeriodName("am", { locale: "en" }), dayPeriodName("pm", { locale: "en" }));
  // Nothing to name on a 24-hour locale, and the column that would show it is
  // not rendered there.
  assert.equal(hourCycleFor("fa"), 24);
});

test("bounds are inclusive, and a min after max is a window across midnight", () => {
  const office = { min: "09:00", max: "18:00" };
  assert.equal(isTimeAllowed({ hour: 9, minute: 0 }, office), true);
  assert.equal(isTimeAllowed({ hour: 18, minute: 0 }, office), true);
  assert.equal(isTimeAllowed({ hour: 18, minute: 1 }, office), false);
  assert.equal(isTimeAllowed({ hour: 8, minute: 59 }, office), false);

  const night = { min: "22:00", max: "06:00" };
  assert.equal(isTimeAllowed({ hour: 23, minute: 30 }, night), true);
  assert.equal(isTimeAllowed({ hour: 3, minute: 0 }, night), true);
  assert.equal(isTimeAllowed({ hour: 12, minute: 0 }, night), false);

  assert.equal(isTimeAllowed({ hour: 3, minute: 0 }, { min: "02:00" }), true);
  assert.equal(isTimeAllowed({ hour: 3, minute: 0 }, {}), true);
});

test("an hour row is allowed when any minute in it is", () => {
  const bounds = { min: "09:30", max: "17:15" };
  assert.equal(isHourAllowed(9, bounds), true);
  assert.equal(isHourAllowed(17, bounds), true);
  assert.equal(isHourAllowed(8, bounds), false);
  assert.equal(isHourAllowed(18, bounds), false);
});

test("an edit outside the bounds lands on the nearest edge, across midnight too", () => {
  const office = { min: "09:30", max: "18:00" };
  assert.deepEqual(clampTime({ hour: 9, minute: 15 }, office), { hour: 9, minute: 30 });
  assert.deepEqual(clampTime({ hour: 19, minute: 0 }, office), { hour: 18, minute: 0 });
  assert.deepEqual(clampTime({ hour: 12, minute: 0 }, office), { hour: 12, minute: 0 });
  // 23:50 is ten minutes from 00:00 going round, and nine and a half hours back.
  assert.deepEqual(clampTime({ hour: 23, minute: 50 }, { min: "00:00", max: "20:00" }), {
    hour: 0,
    minute: 0,
  });
});

test("now is rounded to the step, a tie going up, and past midnight round again", () => {
  assert.deepEqual(roundToStep({ hour: 14, minute: 32 }, 5), { hour: 14, minute: 30 });
  assert.deepEqual(roundToStep({ hour: 14, minute: 37 }, 15), { hour: 14, minute: 30 });
  assert.deepEqual(roundToStep({ hour: 14, minute: 38 }, 15), { hour: 14, minute: 45 });
  assert.deepEqual(roundToStep({ hour: 23, minute: 58 }, 5), { hour: 0, minute: 0 });
});

test("a decisive first digit settles the segment, and one that overshoots starts again", () => {
  const hours24 = { low: 0, high: 23 };
  assert.deepEqual(enterDigit("", 3, hours24), { buffer: "3", value: 3, done: true });
  assert.deepEqual(enterDigit("", 2, hours24), { buffer: "2", value: 2, done: false });
  assert.deepEqual(enterDigit("2", 3, hours24), { buffer: "23", value: 23, done: true });
  assert.deepEqual(enterDigit("2", 7, hours24), { buffer: "7", value: 7, done: true });

  const hours12 = { low: 1, high: 12 };
  assert.deepEqual(enterDigit("", 0, hours12), { buffer: "0", value: null, done: false });
  assert.deepEqual(enterDigit("0", 5, hours12), { buffer: "05", value: 5, done: true });
  assert.deepEqual(enterDigit("1", 3, hours12), { buffer: "3", value: 3, done: true });

  const minutes = { low: 0, high: 59 };
  assert.deepEqual(enterDigit("", 6, minutes), { buffer: "6", value: 6, done: true });
  assert.deepEqual(enterDigit("", 4, minutes), { buffer: "4", value: 4, done: false });
  assert.deepEqual(enterDigit("4", 5, minutes), { buffer: "45", value: 45, done: true });
});

test("the day period's side and now's reading are asked of the platform", () => {
  assert.equal(dayPeriodLeads("en"), false);
  assert.equal(dayPeriodLeads("ko"), true);
  assert.equal(dayPeriodLeads("fa"), false);
  assert.deepEqual(clockIn(Date.UTC(2026, 8, 22, 20, 45), "Asia/Tehran"), { hour: 0, minute: 15 });
});
