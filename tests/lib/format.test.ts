/**
 * The formatter's stability, which is the part a browser cannot be trusted on.
 *
 * `formatDateRange` shipped a hydration mismatch the day it was written. Node
 * 22 shipped ICU 76 and Node 24 ships ICU 78.3, and both set an English range
 * as `Aug 24<THIN>–<THIN>30, 2026`; Chrome sets the same range with ordinary
 * spaces. The strings are identical on
 * screen and two code points apart, so React regenerated the tree on every load
 * and nothing in the source looked wrong.
 *
 * These assertions are the regression test for that, and the reason the module
 * states a policy about its own output rather than passing `Intl` straight
 * through.
 */
import test from "node:test";
import assert from "node:assert/strict";

import {
  formatCountdown,
  dayPeriodName,
  directionalArrows,
  displayText,
  isolateLatin,
  metaLine,
  toEnglishDigits,
  formatBytes,
  toLatinDigits,
  toLocaleDigits,
  formatCompactCurrency,
  formatCompactNumber,
  formatCurrency,
  formatDate,
  formatDay,
  formatInUnit,
  formatDateRange,
  formatDateTime,
  formatMoney,
  formatNumber,
  formatLanguage,
  formatRelativeTime,
  monthNames,
  parseNumber,
  weekdayName,
} from "../../src/lib/format.ts";

/** Anything that renders as a space but is not one. */
const AMBIGUOUS = /[    ]/;

const codePoints = (text: string) =>
  [...text].map((character) => character.codePointAt(0)!.toString(16)).join(" ");

test("a date carries no space that only one ICU build produces", () => {
  const samples = [
    formatDate("2026-08-24", { locale: "en" }),
    formatDate("2026-08-24", { locale: "fa" }),
    formatDateTime("2026-08-24T09:30:00Z", { locale: "en" }),
    formatDateRange("2026-08-24", "2026-08-30", { locale: "en" }),
    formatDateRange("2026-08-24", "2026-08-30", { locale: "fa" }),
    formatDateRange("2026-08-24", "2026-11-02", { locale: "en" }),
    formatDateRange("2025-12-30", "2026-01-02", { locale: "en" }),
  ];

  const offenders = samples.filter((sample) => AMBIGUOUS.test(sample));
  assert.deepEqual(
    offenders.map((sample) => `${JSON.stringify(sample)}  ${codePoints(sample)}`),
    [],
    "These render as ordinary text and hydrate as a mismatch, because the server's\n" +
      "ICU and the browser's disagree about which space goes around a range dash.",
  );
});

test("a range says the shared part once", () => {
  // The reason for using Intl's range formatting at all: two formatted dates
  // joined by a dash produce "2 Shahrivar 1405 — 8 Shahrivar 1405", which does
  // not fit a control and wrapped onto a second line inside a fixed-height
  // button.
  const en = formatDateRange("2026-08-24", "2026-08-30", { locale: "en" });
  assert.equal(en, "Aug 24 – 30, 2026");
  assert.ok(en.length < 20, `still long: ${en}`);

  const fa = formatDateRange("2026-08-24", "2026-08-30", { locale: "fa" });
  assert.ok(fa.includes("۱۴۰۵"), `not the Jalali year: ${fa}`);
  assert.equal((fa.match(/۱۴۰۵/g) ?? []).length, 1, `the year is repeated: ${fa}`);
});

test("a range that shares nothing still names both ends", () => {
  const spanning = formatDateRange("2025-12-30", "2026-01-02", { locale: "en" });
  assert.ok(spanning.includes("2025") && spanning.includes("2026"), spanning);
});

test("month names come from the reader's calendar, not a translation of ours", () => {
  const fa = monthNames({ locale: "fa" });
  const en = monthNames({ locale: "en" });

  assert.equal(fa.length, 12);
  assert.equal(fa[0], "فروردین");
  assert.equal(en[0], "January");
  // Short forms exist for an axis, where a long name does not fit under a bar.
  assert.equal(monthNames({ locale: "en", width: "short" })[0], "Jan");
});

test("digits follow the locale for numbers as well as dates", () => {
  assert.equal(formatNumber(3782, { locale: "fa" }), "۳٬۷۸۲");
  assert.equal(formatNumber(3782, { locale: "en" }), "3,782");
});

/* ---- Compact figures --------------------------------------------------- */

test("a compact number is short, and short in the reader's own words", () => {
  assert.equal(formatCompactNumber(20_000, { locale: "en" }), "20K");
  assert.equal(formatCompactNumber(200_000_000, { locale: "en" }), "200M");
  assert.equal(formatCompactNumber(3782, { locale: "en" }), "3.8K");

  // Persian abbreviates with a word, not a letter, and the locale decides
  // which — this module does not carry a table of suffixes.
  // The space is a no-break space on purpose: it keeps "۲۰" from wrapping
  // away from "هزار". Numbers keep theirs; only dates are normalised.
  assert.equal(formatCompactNumber(20_000, { locale: "fa" }), "۲۰\u00a0هزار");
  assert.equal(formatCompactNumber(200_000_000, { locale: "fa" }), "۲۰۰\u00a0میلیون");
});

test("compact money keeps the currency where the full form puts it", () => {
  // The reason this is assembled rather than asked for: Node's ICU renders the
  // Persian compact currency with the symbol trailing and Chrome's renders it
  // leading, so `Intl`'s own compact-currency output cannot survive hydration.
  assert.equal(formatCompactCurrency(20_000, { locale: "en", currency: "USD" }), "$20K");
  assert.equal(formatCompactCurrency(200_000_000, { locale: "en", currency: "USD" }), "$200M");

  const fa = formatCompactCurrency(20_000, { locale: "fa", currency: "USD" });
  const faFull = formatNumber(20_000, { locale: "fa", style: "currency", currency: "USD" });
  assert.ok(fa.includes("۲۰\u00a0هزار"), JSON.stringify(fa));
  // Same leading run — mark, symbol — as the full form, so the two agree about
  // which side the symbol sits on.
  assert.equal(
    fa.slice(0, 2),
    faFull.slice(0, 2),
    `${JSON.stringify(fa)} vs ${JSON.stringify(faFull)}`,
  );
});

test("a negative compact amount carries exactly one sign", () => {
  for (const locale of ["en", "fa"]) {
    const text = formatCompactCurrency(-4200, { locale, currency: "USD" });
    const signs = [...text].filter((character) => character === "-" || character === "−").length;
    assert.equal(signs, 1, `${locale}: ${JSON.stringify(text)}`);
  }
});

test("a compact figure drops the fraction a currency would force back on", () => {
  // maximumFractionDigits alone leaves `$20.0K`, which is longer than the
  // number it was meant to shorten.
  assert.ok(!formatCompactCurrency(20_000, { locale: "en", currency: "USD" }).includes(".0"));
});

/* ---- Reading a number back ---------------------------------------------- */

test("a number typed in Persian digits parses", async (t) => {
  const { parseNumber } = await import("../../src/lib/format.ts");
  // What `Intl` emits for `fa`, which is what the operator sees and edits.
  assert.equal(parseNumber("۱۲۳"), 123);
  assert.equal(parseNumber("۱٬۲۳۴"), 1234);
  assert.equal(parseNumber("۱۲٫۵"), 12.5);
  // Some keyboards send Arabic-Indic instead.
  assert.equal(parseNumber("١٢٣"), 123);
  assert.equal(parseNumber("-۴۲"), -42);
  void t;
});

test("a number typed in Latin digits parses the same way", async () => {
  const { parseNumber } = await import("../../src/lib/format.ts");
  assert.equal(parseNumber("123"), 123);
  assert.equal(parseNumber("1,234"), 1234);
  assert.equal(parseNumber("12.5"), 12.5);
  assert.equal(parseNumber(" 42 "), 42);
});

test("what cannot be read comes back as null, never NaN", async () => {
  const { parseNumber } = await import("../../src/lib/format.ts");
  // NaN compares false to everything including itself, so it survives a check
  // and lands in a payload. null is a value a caller has to look at.
  for (const input of ["", "   ", "-", ".", "abc", "12abc", "1.2.3", "--4"]) {
    assert.equal(parseNumber(input), null, `"${input}" should not parse`);
  }
});

test("parsing and formatting round-trip in both locales", async () => {
  const { parseNumber, formatNumber } = await import("../../src/lib/format.ts");
  for (const locale of ["en", "fa"]) {
    for (const value of [0, 7, 1234, -42, 12.5]) {
      const shown = formatNumber(value, { locale });
      assert.equal(
        parseNumber(shown),
        value,
        `${locale}: ${value} rendered as "${shown}" did not come back`,
      );
    }
  }
});

/*
 * The edges mutation testing found no test holding. Each of these was a
 * change to `format.ts` — an operator flipped, a boundary moved — that all 39
 * test files reaching the module passed.
 */

test("AM is the morning's word and PM the evening's, and a 24-hour locale has neither", () => {
  assert.equal(dayPeriodName("am", { locale: "en" }), "AM");
  assert.equal(dayPeriodName("pm", { locale: "en" }), "PM");
  assert.equal(dayPeriodName("am", { locale: "fa" }), "");
});

test("a weekday index is the day it names, from Sunday", () => {
  assert.deepEqual(
    [0, 1, 6].map((day) => weekdayName(day, { locale: "en" })),
    ["Sun", "Mon", "Sat"],
  );
});

test("a relative time takes the largest whole unit, from the exact boundary", () => {
  const now = Date.UTC(2026, 8, 24, 12, 0);
  const at = (offset: number) => formatRelativeTime(now + offset, { locale: "en", now });
  // Exactly an hour is an hour, not sixty minutes.
  assert.equal(at(-3_600_000), "1 hour ago");
  // Under a minute is seconds, counted as seconds.
  assert.equal(at(-30_000), "30 seconds ago");
  assert.equal(at(-59_000), "59 seconds ago");
  assert.equal(at(86_400_000), "tomorrow");
  // Just under the next unit stays in its own, and is never rounded up into it.
  assert.equal(at(-3_599_000), "59 minutes ago");
  assert.equal(at(-86_399_000), "23 hours ago");
});

test("a field that holds only a sign or a point is not a number yet", () => {
  // Each of these is what an operator has typed half-way through a number,
  // and `Number("")` is 0 — which would put a zero in the field under them.
  assert.equal(parseNumber(""), null);
  assert.equal(parseNumber("-"), null);
  assert.equal(parseNumber("."), null);
  assert.equal(parseNumber("-3.5"), -3.5);
});

test("a size is 1024-based, whole in bytes, one place above, and never past its last unit", () => {
  const bytes = (value: number | null | undefined) => formatBytes(value, { locale: "en" });
  // Nothing to show is a dash, never "0 B" and never "NaN B".
  for (const nothing of [null, undefined, Number.NaN, -1]) assert.equal(bytes(nothing), "—");
  assert.equal(bytes(0), "0 B");
  assert.equal(bytes(1023), "1,023 B");
  assert.equal(bytes(1024), "1 KB");
  assert.equal(bytes(1536), "1.5 KB");
  // The last unit takes whatever is left rather than running off the end.
  assert.equal(bytes(1024 ** 6), "1,024 PB");
  // Binary units under the familiar labels, which is how every file manager
  // and every upload limit in the wild reads: 1,500,000 bytes is 1.4 MB.
  assert.equal(bytes(1_500_000), "1.4 MB");
});

test("a size under a locale with its own digits reads in its own digits and its own words", () => {
  // `B` and `MB` are Latin symbols, wrong beside Persian digits. The
  // words are ICU's, not a table here.
  const bytes = (value: number) => formatBytes(value, { locale: "fa" });
  assert.equal(bytes(512), "۵۱۲ بایت");
  assert.equal(bytes(1536), "۱٫۵ کیلوبایت");
  assert.equal(bytes(2 * 1024 * 1024), "۲ مگابایت");
  assert.equal(bytes(1_500_000), "۱٫۴ مگابایت");
  assert.equal(bytes(3 * 1024 ** 3), "۳ گیگابایت");
  // Nothing to show is still a dash, in any locale.
  assert.equal(formatBytes(null, { locale: "fa" }), "—");
});

test("a code is drawn digit by digit in the locale's digits, and never grouped", () => {
  assert.equal(toLocaleDigits("482915", "fa"), "۴۸۲۹۱۵");
  // Only digits move; a letter in an alphanumeric code is left as it is.
  assert.equal(toLocaleDigits("A4B9", "fa"), "A۴B۹");
  // A locale that writes Latin digits gets its input back unchanged.
  assert.equal(toLocaleDigits("482915", "en"), "482915");
  // The round trip with the parser's half holds.
  assert.equal(toLatinDigits(toLocaleDigits("0123456789", "fa")), "0123456789");
});

/*
 * A currency written as a word follows the figure, and Toman is a display
 * unit rather than a currency. The word order is asserted as the order of the
 * code points, because the bidi marks ICU adds are part of what makes the
 * string lay out correctly and must survive the move.
 */
test("Rial under fa follows the figure, as Persian writes it", () => {
  const LRM = "\u200e";
  const NBSP = "\u00a0";
  assert.equal(
    formatCurrency(12_450_000, { locale: "fa", currency: "IRR" }),
    `${LRM}۱۲٬۴۵۰٬۰۰۰${NBSP}ریال`,
  );
  assert.equal(
    formatCurrency(-5000, { locale: "fa", currency: "IRR" }),
    `${LRM}−${LRM}۵٬۰۰۰${NBSP}ریال`,
  );
  assert.equal(
    formatCompactCurrency(12_450_000, { locale: "fa", currency: "IRR" }),
    `${LRM}۱۲٫۵${NBSP}میلیون${NBSP}ریال`,
  );
});

test("a symbol, a Latin code and a locale that already writes the word last are untouched", () => {
  const icu = (value: number, locale: string, currency: string) =>
    new Intl.NumberFormat(locale, { style: "currency", currency }).format(value);
  for (const [value, locale, currency] of [
    [20, "fa", "USD"],
    [1200, "fa", "AFN"],
    [12_450_000, "en", "IRR"],
    [12, "ar", "SAR"],
  ] as const) {
    assert.equal(formatCurrency(value, { locale, currency }), icu(value, locale, currency));
  }
});

test("Toman is written after the figure, in the reader's digits, and never converted", () => {
  const NBSP = "\u00a0";
  assert.equal(
    formatInUnit(12_450_000, { locale: "fa", unit: "toman", word: "تومان" }),
    `۱۲٬۴۵۰٬۰۰۰${NBSP}تومان`,
  );
  assert.equal(
    formatInUnit(12_450_000, { locale: "en", unit: "toman", word: "Toman" }),
    `12,450,000${NBSP}Toman`,
  );
  assert.equal(
    formatInUnit(12_450_000, { locale: "fa", unit: "toman", word: "تومان", compact: true }),
    `۱۲٫۵${NBSP}میلیون${NBSP}تومان`,
  );
  // Toman has no subunit in use, so a fraction is rounded away.
  assert.equal(
    formatInUnit(1500.6, { locale: "en", unit: "toman", word: "Toman" }),
    `1,501${NBSP}Toman`,
  );
  assert.equal(
    formatInUnit(-300, { locale: "en", unit: "toman", word: "Toman" }),
    `-300${NBSP}Toman`,
  );
});

test("a weekday goes where the locale puts it, beside the calendar's own date", () => {
  // ICU's own Persian-calendar `full` is «۱۴۰۵ شهریور ۳۱, سه‌شنبه»: year first,
  // Latin comma. The locale's Gregorian pattern places the weekday instead.
  assert.equal(
    formatDay("2026-09-22", { locale: "fa", weekday: "long" }),
    "سه‌شنبه ۳۱ شهریور ۱۴۰۵",
  );
  assert.equal(formatDay("2026-09-22", { locale: "en", weekday: "long" }), "Tuesday, Sep 22, 2026");
  assert.equal(formatDay("2026-09-22", { locale: "en", weekday: "short" }), "Tue, Sep 22, 2026");
  // Byte for byte what Intl gives for the same fields where its pattern is sound.
  assert.equal(
    formatDay("2026-09-22", { locale: "en", weekday: "long", style: "long" }),
    new Intl.DateTimeFormat("en", { dateStyle: "full", timeZone: "UTC" }).format(
      new Date("2026-09-22T00:00:00Z"),
    ),
  );
  assert.equal(
    formatDay("2026-09-22", { locale: "fa" }),
    "۳۱ شهریور ۱۴۰۵",
    "no weekday unless asked",
  );
});

test("a countdown reads as a clock face, in the locale's digits, and never below zero", () => {
  assert.equal(formatCountdown(65, { locale: "en" }), "1:05");
  assert.equal(formatCountdown(9, { locale: "en" }), "0:09");
  assert.equal(formatCountdown(0.2, { locale: "en" }), "0:01", "a started second is not over");
  assert.equal(formatCountdown(-3, { locale: "en" }), "0:00");
  assert.equal(formatCountdown(90, { locale: "fa" }), "۱:۳۰");
  assert.equal(formatCountdown(3600, { locale: "en" }), "60:00", "no grouping in a minute count");
});

/* ---- Money in the currency it came with --------------------------------- */

test("an ISO amount is Intl's, in the reader's digits, with the Rial word after the figure", () => {
  const NBSP = "\u00a0";
  assert.equal(formatMoney(1200, "USD", "en"), "$1,200.00");
  assert.equal(
    formatMoney(12_450_000, "irr", "fa"),
    formatCurrency(12_450_000, { locale: "fa", currency: "IRR" }),
  );
  assert.ok(formatMoney(12_450_000, "IRR", "fa").endsWith(`${NBSP}ریال`));
});

test("toman is not ISO: it is the display unit, with the caller's word or the code", () => {
  const NBSP = "\u00a0";
  assert.equal(formatMoney(1_840_000, "IRT", "en"), `1,840,000${NBSP}IRT`);
  assert.equal(formatMoney(1_840_000, "IRT", "fa", { word: "تومان" }), `۱٬۸۴۰٬۰۰۰${NBSP}تومان`);
  assert.equal(
    formatMoney(12_450_000, "IRT", "fa", { word: "تومان", compact: true }),
    `۱۲٫۵${NBSP}میلیون${NBSP}تومان`,
  );
});

test("minor units are divided by the currency's own exponent, never by a hundred", () => {
  assert.equal(formatMoney(123_456, "USD", "en", { minor: true }), "$1,234.56");
  assert.equal(formatMoney(123_456, "JPY", "en", { minor: true }), "¥123,456");
  // The backend can state the exponent, and it wins over ICU's.
  assert.equal(formatMoney(123_456, "USD", "en", { minor: true, exponent: 3 }), "$123.46");
  // Toman has no subunit, so its minor unit is itself.
  assert.equal(formatMoney(5000, "IRT", "en", { minor: true }), `5,000${"\u00a0"}IRT`);
  assert.throws(() => formatMoney(5, "USDT", "en", { minor: true }), /exponent/);
});

test("no currency is never a guessed one, and an odd code is written after the figure", () => {
  assert.equal(formatMoney(1234, "", "en"), "1,234");
  assert.equal(formatMoney(1234, null, "en"), "1,234");
  assert.equal(formatMoney(12_345, "USDT", "en"), `12,345${"\u00a0"}USDT`);
});

/* ---- Display text -------------------------------------------------------- */

test("a Latin run inside Persian text is isolated, and Persian-only text is left alone", () => {
  const LRI = "\u2066";
  const PDI = "\u2069";
  assert.equal(isolateLatin("سفارش QK-10471: ارسال شد"), `سفارش ${LRI}QK-10471${PDI}: ارسال شد`);
  assert.equal(isolateLatin("/s/spring"), "/s/spring");
  assert.equal(isolateLatin("آدرس /s/spring ثبت شد"), `آدرس ${LRI}/s/spring${PDI} ثبت شد`);
  assert.equal(isolateLatin("بدون لاتین"), "بدون لاتین");
  // Words beside each other keep their order: isolated one by one, they would turn round.
  assert.equal(isolateLatin("سلام، Instance Owner"), `سلام، ${LRI}Instance Owner${PDI}`);
  assert.equal(isolateLatin("نرخ VAT 22% فعال"), `نرخ ${LRI}VAT 22%${PDI} فعال`);
  assert.equal(isolateLatin("بخش 3 از 5"), "بخش 3 از 5");
  const once = isolateLatin("کد AB-12");
  assert.equal(isolateLatin(once), once);
});

test("an arrow turns round in Persian and nowhere else", () => {
  assert.equal(directionalArrows("الف → ب", { locale: "fa" }), "الف ← ب");
  assert.equal(directionalArrows("a → b", { locale: "en" }), "a → b");
});

test("English never shows Persian digits, even from the API", () => {
  assert.equal(toEnglishDigits("۱٬۲۰۰٫۵ و ٣"), "1,200.5 و 3");
  assert.equal(displayText("Order ۱۲۳", { locale: "en" }), "Order 123");
  assert.equal(displayText("۱۲ تیر", { locale: "fa" }), "۱۲ تیر");
  // `toLatinDigits` keeps its length promise for a mask.
  assert.equal(toLatinDigits("۱٬۲").length, 3);
});

test("a meta line joins with a bullet, drops what is empty and isolates each part", () => {
  const LRI = "\u2066";
  const PDI = "\u2069";
  assert.equal(
    metaLine(["QK-10471", "", null, "3 items", false], { locale: "en" }),
    "QK-10471 \u2022 3 items",
  );
  assert.equal(
    metaLine(["سفارش QK-10471", "۳ کالا"], { locale: "fa" }),
    `سفارش ${LRI}QK-10471${PDI} \u2022 ۳ کالا`,
  );
  assert.equal(metaLine([null, undefined, " "], { locale: "fa" }), "");
});

test("a language is named in the reader's language, and a non-code is left as it is", () => {
  assert.equal(formatLanguage("en", { locale: "fa" }), "انگلیسی");
  assert.equal(formatLanguage("fa", { locale: "en" }), "Persian");
  assert.equal(formatLanguage("not a code", { locale: "en" }), "not a code");
});
