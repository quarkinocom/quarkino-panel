/**
 * One time zone, read by next-intl and by `format.ts` alike.
 *
 * `src/i18n/config.ts` tells a fork to set `defaultTimeZone`. Until this
 * change `format.ts` had a second constant of its own, so the setting moved
 * next-intl's dates and not the ones every component draws through here — the
 * same instant a day apart on one screen, hidden only because both said UTC.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { createFormatter } from "next-intl";

import { defaultTimeZone } from "../../src/i18n/config.ts";
import { formatDate, formatDay, formatDayRange, isoDayIn, todayIn } from "../../src/lib/format.ts";
import { groupByDay } from "../../src/lib/notifications/types.ts";

/** Evening in UTC, and already the next day in Tehran (+03:30, no DST since 2022). */
const AT = new Date("2026-09-22T21:00:00Z");

function nextIntl(timeZone: string) {
  return createFormatter({ locale: "fa", timeZone }).dateTime(AT, { dateStyle: "medium" });
}

test("under Asia/Tehran, format.ts and next-intl both read ۱ مهر ۱۴۰۵", () => {
  const ours = formatDate(AT, { locale: "fa", timeZone: "Asia/Tehran" });
  assert.equal(ours, "۱ مهر ۱۴۰۵");
  assert.equal(ours, nextIntl("Asia/Tehran"));
});

test("under UTC, both read ۳۱ شهریور ۱۴۰۵", () => {
  const ours = formatDate(AT, { locale: "fa", timeZone: "UTC" });
  assert.equal(ours, "۳۱ شهریور ۱۴۰۵");
  assert.equal(ours, nextIntl("UTC"));
});

test("format.ts's default is the configured zone, so the two cannot drift", () => {
  assert.equal(formatDate(AT, { locale: "fa" }), nextIntl(defaultTimeZone));
  assert.equal(
    formatDate(AT, { locale: "fa" }),
    formatDate(AT, { locale: "fa", timeZone: defaultTimeZone }),
  );
});

test("there is exactly one time-zone constant in the source", () => {
  // A declaration that assigns a zone name, anywhere under src/. The i18n
  // config is where a fork is told to look, so it is the one allowed.
  const found: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) {
        if (name !== "generated") walk(path);
      } else if (/\.tsx?$/.test(name)) {
        const text = readFileSync(path, "utf8");
        if (/(?:const|let)\s+\w*[Tt]ime_?[Zz]one\w*\s*(?::[^=]+)?=\s*["']/.test(text)) {
          found.push(path);
        }
      }
    }
  };
  walk("src");
  assert.deepEqual(found, ["src/i18n/config.ts"]);
});

test("a calendar day is shown in no zone — it never moves a day", () => {
  // `calendar.ts` builds a day as its UTC midnight. Presented in a zone west
  // of Greenwich that is the evening before, which is what `formatDay` refuses.
  const westward = formatDate(new Date("2026-09-22T00:00:00Z"), {
    locale: "en",
    timeZone: "America/New_York",
  });
  assert.equal(westward, "Sep 21, 2026", "the hazard this exists for");

  assert.equal(formatDay("2026-09-22", { locale: "en" }), "Sep 22, 2026");
  assert.equal(formatDay(new Date("2026-09-22T00:00:00Z"), { locale: "en" }), "Sep 22, 2026");
  assert.equal(formatDay("2026-09-22", { locale: "fa" }), "۳۱ شهریور ۱۴۰۵");
  assert.equal(
    formatDayRange("2026-09-22", "2026-09-28", { locale: "en" }),
    formatDayRange(new Date("2026-09-22T00:00:00Z"), new Date("2026-09-28T00:00:00Z"), {
      locale: "en",
    }),
  );
});

test("today, and which day an instant falls on, are asked in a zone", () => {
  assert.equal(isoDayIn(AT, "Asia/Tehran"), "2026-09-23");
  assert.equal(isoDayIn(AT, "UTC"), "2026-09-22");
  assert.equal(isoDayIn(AT, "America/New_York"), "2026-09-22");
  // At 00:30 in Tehran, UTC still says yesterday; the picker's "today" must not.
  assert.equal(todayIn("Asia/Tehran", AT).toISOString(), "2026-09-23T00:00:00.000Z");
  assert.equal(todayIn("UTC", AT).toISOString(), "2026-09-22T00:00:00.000Z");
});

test("notifications are grouped by the day their heading is printed in", () => {
  const items = [
    { id: "a", title: "a", at: "2026-09-22T20:00:00Z", read: false },
    { id: "b", title: "b", at: "2026-09-22T21:00:00Z", read: false },
  ];
  // 23:30 and 00:30 in Tehran: two days there, one day in UTC.
  assert.equal(groupByDay(items, "Asia/Tehran").days.length, 2);
  assert.equal(groupByDay(items, "UTC").days.length, 1);
});
