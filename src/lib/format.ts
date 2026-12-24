// Relative and extensioned, not `@/lib/calendar`: this module is imported by
// the test runner through Node's type stripping, which resolves neither the
// path alias nor an extensionless specifier. `allowImportingTsExtensions` in
// tsconfig.json is what makes the `.ts` legal to the compiler.
import { defaultTimeZone } from "../i18n/config.ts";
import { type CalendarSystem, fromCalendarDate, toCalendarDate } from "./calendar.ts";

/**
 * The one place that formats anything a person reads as a number or a date.
 *
 * No call site touches `Intl`, and none does digit substitution. Two reasons,
 * and the second is the one that bites: a panel where each screen formats its
 * own is inconsistent *within* a screen, and a `.replace()` that swaps Latin
 * digits for Persian ones also mangles the id sitting next to them.
 *
 * `Intl` does the work, including the Jalali calendar and Persian digits —
 * both are built into the platform, so this module is a policy layer rather
 * than an implementation.
 */

export type SupportedLocale = "en" | "fa";

/**
 * Which calendar a locale implies.
 *
 * A fork changes this line and nothing else. It is deliberately a lookup
 * rather than a guess from the language tag: a fork could well want Persian
 * text on a Gregorian calendar, and that is a product decision.
 */
export function calendarFor(locale: string): CalendarSystem {
  return locale.startsWith("fa") ? "persian" : "gregory";
}

/*
 * The zone an instant is presented in is `defaultTimeZone` from
 * `src/i18n/config.ts` — the constant a fork is told to change, and the one
 * next-intl is handed. Until then this file had its own copy, also `"UTC"`, so
 * a fork that set `Asia/Tehran` moved next-intl's dates and not these: an
 * event at `2026-09-22T21:00Z` read ۳۱ شهریور here and ۱ مهر there, on one
 * screen. One constant, read in both places, is the fix; a per-user zone,
 * when accounts carry one, is a later seam through the same two readers.
 *
 * **A calendar day is not an instant and has no zone.** `formatDay` and
 * `formatDayRange` below format one in UTC whatever the configured zone is,
 * because `src/lib/calendar.ts` builds every day as its UTC midnight: read in
 * a zone west of Greenwich, that is the evening before, and every stored date
 * would show a day early.
 */

export interface FormatOptions {
  locale: string;
  timeZone?: string;
  /** Force a calendar, for the rare place a raw value must be shown. */
  calendar?: CalendarSystem;
}

function localeWithCalendar(locale: string, calendar: CalendarSystem) {
  // `-u-ca-` is how a calendar is requested; `fa` already implies persian, but
  // stating it means an override actually overrides.
  return `${locale}-u-ca-${calendar}`;
}

/**
 * The spaces `Intl` uses inside a date, normalised to ordinary ones.
 *
 * ICU is not the same build on both sides of a render. Node 22 shipped ICU 76
 * and Node 24 ships ICU 78.3; **both** set an English date range as
 * `Aug 24<U+2009>–<U+2009>30, 2026` — thin spaces around the dash — and Chrome
 * sets the same range with ordinary spaces. The two strings are
 * indistinguishable on screen and different by two code points, which is a
 * hydration mismatch that no amount of reading the source finds. Re-measured on
 * the move to 24 rather than assumed: this half of the divergence did not move.
 *
 * So this module states a policy: **a date it returns contains only ordinary
 * spaces**, and is therefore byte-identical wherever it is formatted. Dates
 * only — a number's separator is not decoration, and in some locales it is
 * deliberately a narrow no-break space that stops a group wrapping mid-number.
 */
const AMBIGUOUS_SPACE = /[\u00a0\u2009\u202f\u2007]/g;
function stableSpaces(text: string): string {
  return text.replace(AMBIGUOUS_SPACE, " ");
}

const cache = new Map<
  string,
  | Intl.DateTimeFormat
  | Intl.NumberFormat
  | Intl.RelativeTimeFormat
  | Intl.ListFormat
  | Intl.DisplayNames
>();
function memo<
  T extends
    | Intl.DateTimeFormat
    | Intl.NumberFormat
    | Intl.RelativeTimeFormat
    | Intl.ListFormat
    | Intl.DisplayNames,
>(key: string, build: () => T): T {
  let value = cache.get(key) as T | undefined;
  if (!value) {
    value = build();
    cache.set(key, value);
  }
  return value;
}

/* ---- Dates ----------------------------------------------------------- */

export type DateStyle = "short" | "medium" | "long";

export function formatDate(
  value: Date | string | number,
  {
    locale,
    timeZone = defaultTimeZone,
    calendar,
    style = "medium",
    weekday,
  }: FormatOptions & { style?: DateStyle; weekday?: WeekdayStyle },
): string {
  const date = toDate(value);
  const cal = calendar ?? calendarFor(locale);
  const key = `d|${locale}|${cal}|${timeZone}|${style}`;
  const text = memo(
    key,
    () => new Intl.DateTimeFormat(localeWithCalendar(locale, cal), { dateStyle: style, timeZone }),
  ).format(date);
  if (!weekday) return stableSpaces(text);
  const name = memo(
    `w|${locale}|${cal}|${timeZone}|${weekday}`,
    () => new Intl.DateTimeFormat(localeWithCalendar(locale, cal), { weekday, timeZone }),
  ).format(date);
  const { first, literal } = weekdayPlacement(locale);
  return stableSpaces(first ? `${name}${literal}${text}` : `${text}${literal}${name}`);
}

export type WeekdayStyle = "long" | "short";

const placements = new Map<string, { first: boolean; literal: string }>();

/**
 * Where a locale puts the weekday beside a date, and what separates them
 *. Asked of the platform, like everything else here.
 *
 * **It is read from the locale's Gregorian pattern, whatever calendar the date
 * is shown in**, because the platform's own answer for the Persian calendar is
 * wrong. ICU 78's `dateStyle: "full"` for `fa-u-ca-persian` is
 * «۱۴۰۵ شهریور ۳۱, سه‌شنبه»: the year first and a Latin comma, which is CLDR's
 * generic pattern and not how anybody writes a Persian date. The same locale's
 * Gregorian pattern puts the weekday first, separated by a space, and the date
 * keeps the calendar's own `dateStyle`, so the result is «سه‌شنبه ۳۱ شهریور
 * ۱۴۰۵». Under `en` it is byte for byte what `Intl` gives for the same fields:
 * "Tuesday, Sep 22, 2026".
 */
function weekdayPlacement(locale: string): { first: boolean; literal: string } {
  let placement = placements.get(locale);
  if (!placement) {
    const parts = new Intl.DateTimeFormat(localeWithCalendar(locale, "gregory"), {
      dateStyle: "full",
      timeZone: "UTC",
    }).formatToParts(0);
    const index = parts.findIndex((part) => part.type === "weekday");
    const first = index === 0;
    const beside = parts[first ? 1 : index - 1];
    placement = { first, literal: beside?.type === "literal" ? beside.value : " " };
    placements.set(locale, placement);
  }
  return placement;
}

/**
 * A span of days, with whatever the two ends share said once.
 *
 * `Intl` collapses a range itself and knows which parts a locale repeats:
 * 2–8 Shahrivar 1405 rather than "2 Shahrivar 1405 — 8 Shahrivar 1405". Two
 * `formatDate` calls joined by a dash produce the long form, which is how a
 * date-range trigger ended up wrapping onto a second line and bursting out of
 * its own button.
 */
export function formatDateRange(
  from: Date | string | number,
  to: Date | string | number,
  {
    locale,
    timeZone = defaultTimeZone,
    calendar,
    style = "medium",
  }: FormatOptions & { style?: DateStyle },
): string {
  const cal = calendar ?? calendarFor(locale);
  const key = `d|${locale}|${cal}|${timeZone}|${style}`;
  return stableSpaces(
    memo(
      key,
      () =>
        new Intl.DateTimeFormat(localeWithCalendar(locale, cal), { dateStyle: style, timeZone }),
    ).formatRange(toDate(from), toDate(to)),
  );
}

/**
 * A calendar day — an ISO `YYYY-MM-DD`, or the UTC-midnight `Date` that
 * `src/lib/calendar.ts` builds for one — in words.
 *
 * Always in UTC, never in the configured zone: a day is a label, not a moment,
 * and presenting its UTC midnight in `America/New_York` would print the day
 * before. Use this for anything a date picker chose or a record stores as a
 * day; use `formatDate` for an instant.
 */
export function formatDay(
  day: Date | string,
  {
    locale,
    calendar,
    style = "medium",
    weekday,
  }: Omit<FormatOptions, "timeZone"> & { style?: DateStyle; weekday?: WeekdayStyle },
): string {
  return formatDate(dayAsDate(day), { locale, calendar, style, timeZone: "UTC", weekday });
}

/** Two calendar days as a span, on `formatDay`'s terms. */
export function formatDayRange(
  from: Date | string,
  to: Date | string,
  { locale, calendar, style = "medium" }: Omit<FormatOptions, "timeZone"> & { style?: DateStyle },
): string {
  return formatDateRange(dayAsDate(from), dayAsDate(to), {
    locale,
    calendar,
    style,
    timeZone: "UTC",
  });
}

/**
 * The calendar day an instant falls on in a zone, as an ISO `YYYY-MM-DD`.
 *
 * What "today" means for an operator in Tehran at 02:00, when UTC still says
 * yesterday — and what two notifications must share to be grouped under one
 * heading, when that heading is printed in the same zone.
 */
export function isoDayIn(value: Date | string | number, timeZone = defaultTimeZone): string {
  const parts = memo(
    `iso|${timeZone}`,
    () =>
      new Intl.DateTimeFormat("en-CA-u-ca-gregory-nu-latn", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        timeZone,
      }),
  ).formatToParts(toDate(value));
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return `${read("year")}-${read("month")}-${read("day")}`;
}

/** The time an instant reads on a zone's clock, as a 24-hour `HH:mm` in Latin digits. A value, not text to show. */
export function formatIsoTime(value: Date | string | number, timeZone = defaultTimeZone): string {
  return memo(
    `isot|${timeZone}`,
    () =>
      new Intl.DateTimeFormat("en-GB-u-nu-latn", {
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
        timeZone,
      }),
  ).format(toDate(value)) as string;
}

/** Today in the configured zone, as the UTC-midnight `Date` a day is everywhere else. */
export function todayIn(timeZone = defaultTimeZone, now: Date = new Date()): Date {
  return dayAsDate(isoDayIn(now, timeZone));
}

export function formatTime(
  value: Date | string | number,
  { locale, timeZone = defaultTimeZone }: FormatOptions,
): string {
  const key = `t|${locale}|${timeZone}`;
  return stableSpaces(
    memo(key, () => new Intl.DateTimeFormat(locale, { timeStyle: "short", timeZone })).format(
      toDate(value),
    ),
  );
}

/**
 * Whether this locale writes a day period beside the hour, **asked rather than
 * tabulated**.
 *
 * `src/lib/calendar.ts` does Jalali arithmetic by asking `Intl` so that leap
 * years are ICU's problem and no table here can rot; a list of which locales
 * run on a twelve-hour clock is longer than that one, changes, and is already
 * wrong for anybody who reads `en-GB`. 13:00 is the probe because it is the
 * one hour that cannot be written the same way on both clocks.
 */
export function hourCycleFor(locale: string): 12 | 24 {
  const key = `hc|${locale}`;
  const parts = memo(
    key,
    () => new Intl.DateTimeFormat(locale, { hour: "numeric", timeZone: "UTC" }),
  ).formatToParts(new Date(Date.UTC(2000, 0, 1, 13, 0)));
  return parts.some((part) => part.type === "dayPeriod") ? 12 : 24;
}

/**
 * What this locale calls the two halves of the day.
 *
 * Read out of a formatted hour rather than written down, for the reason above
 * and one more: the word is not always the pair of Latin abbreviations an
 * English reader expects, and a message key would put a *translation* of "AM"
 * in `messages/*.json` where the platform already holds the locale's own word.
 * Empty on a 24-hour locale, where there is nothing to name.
 */
export function dayPeriodName(
  half: "am" | "pm",
  { locale }: Pick<FormatOptions, "locale">,
): string {
  const key = `dp|${locale}`;
  const parts = memo(
    key,
    () => new Intl.DateTimeFormat(locale, { hour: "numeric", timeZone: "UTC" }),
  ).formatToParts(new Date(Date.UTC(2000, 0, 1, half === "am" ? 9 : 21, 0)));
  return parts.find((part) => part.type === "dayPeriod")?.value ?? "";
}

/**
 * Whether this locale writes the day period before the hour, as
 * Korean and Chinese do, rather than after it, as English does. Asked of the
 * same formatted hour `hourCycleFor` reads, so a typed time field lays its
 * segments out in the order the reading is written.
 */
export function dayPeriodLeads(locale: string): boolean {
  const parts = memo(
    `hc|${locale}`,
    () => new Intl.DateTimeFormat(locale, { hour: "numeric", timeZone: "UTC" }),
  ).formatToParts(new Date(Date.UTC(2000, 0, 1, 13, 0)));
  const period = parts.findIndex((part) => part.type === "dayPeriod");
  return period !== -1 && period < parts.findIndex((part) => part.type === "hour");
}

/**
 * The clock reading at an instant in a zone, as numbers: `{ hour: 14, minute:
 * 30 }`. What *Now* in a time picker means. The configured zone, as
 * `todayIn` uses, because a time of day is read off the operator's clock, not
 * off UTC and not off the machine's.
 */
export function clockIn(
  value: Date | string | number,
  timeZone = defaultTimeZone,
): { hour: number; minute: number } {
  const parts = memo(
    `clock|${timeZone}`,
    () =>
      new Intl.DateTimeFormat("en-u-nu-latn", {
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
        timeZone,
      }),
  ).formatToParts(toDate(value));
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);
  return { hour: read("hour"), minute: read("minute") };
}

export function formatDateTime(
  value: Date | string | number,
  { locale, timeZone = defaultTimeZone, calendar }: FormatOptions,
): string {
  const cal = calendar ?? calendarFor(locale);
  const key = `dt|${locale}|${cal}|${timeZone}`;
  return stableSpaces(
    memo(
      key,
      () =>
        new Intl.DateTimeFormat(localeWithCalendar(locale, cal), {
          dateStyle: "medium",
          timeStyle: "short",
          timeZone,
        }),
    ).format(toDate(value)),
  );
}

/** Month and weekday names for a picker header, in the active calendar. */
export function monthName(
  year: number,
  month: number,
  { locale, calendar }: FormatOptions,
): string {
  const cal = calendar ?? calendarFor(locale);
  // Built from a real date in that month so the name comes from the calendar
  // rather than from an index into a list this file would have to carry.
  const date = fromParts(year, month, cal);
  const key = `m|${locale}|${cal}`;
  return memo(
    key,
    () =>
      new Intl.DateTimeFormat(localeWithCalendar(locale, cal), {
        month: "long",
        timeZone: "UTC",
      }),
  ).format(date);
}

/**
 * All twelve month names in the active calendar, for an axis or a picker.
 *
 * Anchored to a fixed year rather than today's, because a month name does not
 * depend on the year and reading the clock during render is how a server and a
 * client hydrate into a mismatch. `short` exists for chart axes, where a long
 * Jalali or English name does not fit under a bar.
 */
export function monthNames({
  locale,
  calendar,
  width = "long",
}: Pick<FormatOptions, "locale" | "calendar"> & { width?: "long" | "short" }): string[] {
  const cal = calendar ?? calendarFor(locale);
  const anchor = cal === "persian" ? 1400 : 2020;
  const key = `ms|${locale}|${cal}|${width}`;
  const formatter = memo(
    key,
    () =>
      new Intl.DateTimeFormat(localeWithCalendar(locale, cal), {
        month: width,
        timeZone: "UTC",
      }),
  );
  return Array.from({ length: 12 }, (_, index) =>
    formatter.format(fromParts(anchor, index + 1, cal)),
  );
}

export function weekdayName(
  weekday: number,
  { locale }: Pick<FormatOptions, "locale">,
  width: "short" | "narrow" = "short",
): string {
  // 4 Jan 1970 was a Sunday, so `weekday` indexes straight off it.
  const date = new Date(Date.UTC(1970, 0, 4 + weekday));
  const key = `w|${locale}|${width}`;
  return memo(
    key,
    () => new Intl.DateTimeFormat(locale, { weekday: width, timeZone: "UTC" }),
  ).format(date);
}

/**
 * "3 days ago". Relative time is a formatter concern because the phrasing and
 * the thresholds differ per language, and a hand-rolled version always ends up
 * concatenating a number onto a translated word.
 */
/**
 * A relative time from a count and a unit, with no clock involved.
 *
 * `formatRelativeTime` needs to know when "now" is, and reading the clock
 * during render is how a server and a client hydrate into a mismatch. When the
 * distance is already known — a record that says "5 minutes ago", a fixture —
 * this formats it without asking what time it is.
 */
/**
 * A language named in the reader's own language: «انگلیسی» to a Persian reader,
 * "Persian" to an English one. A language switcher names each language in
 * itself; everywhere else a name in another script is a word the reader may not
 * be able to read. Something that is not a code is given back as it came.
 */
export function formatLanguage(code: string, { locale }: Pick<FormatOptions, "locale">): string {
  try {
    const names = memo(
      `lang|${locale}`,
      () => new Intl.DisplayNames([locale], { type: "language" }),
    );
    return names.of(code) ?? code;
  } catch {
    return code;
  }
}

export function formatRelativeUnit(
  value: number,
  unit: Intl.RelativeTimeFormatUnit,
  { locale }: Pick<FormatOptions, "locale">,
): string {
  const formatter = memo(
    `r|${locale}`,
    () => new Intl.RelativeTimeFormat(locale, { numeric: "auto" }),
  ) as Intl.RelativeTimeFormat;
  return formatter.format(value, unit);
}

export function formatRelativeTime(
  value: Date | string | number,
  { locale, now = Date.now() }: Pick<FormatOptions, "locale"> & { now?: number },
): string {
  const diff = toDate(value).getTime() - now;
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 31_536_000_000],
    ["month", 2_592_000_000],
    ["week", 604_800_000],
    ["day", 86_400_000],
    ["hour", 3_600_000],
    ["minute", 60_000],
  ];
  const formatter = memo(
    `r|${locale}`,
    () => new Intl.RelativeTimeFormat(locale, { numeric: "auto" }),
  ) as Intl.RelativeTimeFormat;

  // Whole units, cut and not rounded: 59 and a half minutes is 59 minutes, never
  // "60 minutes", which the unit above it would have said as an hour.
  for (const [unit, ms] of units) {
    if (Math.abs(diff) >= ms) return formatter.format(Math.trunc(diff / ms), unit);
  }
  return formatter.format(Math.trunc(diff / 1000), "second");
}

/**
 * A countdown's reading: `1:05`, `۱:۰۵`, and `0:09` for the last seconds.
 *
 * Minutes and two-digit seconds in the locale's own digits — the shape a
 * clock face takes, which is how a wait somebody is watching is read. Not
 * `Intl.DurationFormat`'s digital style, which is not in every engine this
 * panel meets. The colon is not localised because neither locale here writes
 * a clock with anything else.
 */
export function formatCountdown(
  seconds: number,
  { locale }: Pick<FormatOptions, "locale">,
): string {
  const whole = Math.max(0, Math.ceil(seconds));
  const minutes = memo(
    `cd|m|${locale}`,
    () => new Intl.NumberFormat(locale, { useGrouping: false }),
  );
  const padded = memo(
    `cd|s|${locale}`,
    () => new Intl.NumberFormat(locale, { minimumIntegerDigits: 2, useGrouping: false }),
  );
  return `${minutes.format(Math.floor(whole / 60))}:${padded.format(whole % 60)}`;
}

/* ---- Lists ----------------------------------------------------------- */

/**
 * Several names read as one phrase — "A, B or C" — with the locale's own
 * conjunction and separator. Persian joins with «و» and «یا» and its own
 * comma, so a separator written into a message would be wrong in one of the
 * two languages whichever it chose.
 */
export function formatList(
  items: readonly string[],
  {
    locale,
    type = "conjunction",
  }: Pick<FormatOptions, "locale"> & { type?: "conjunction" | "disjunction" },
): string {
  return memo(
    `l|${locale}|${type}`,
    () => new Intl.ListFormat(locale, { style: "long", type }),
  ).format(items) as string;
}

/* ---- Numbers --------------------------------------------------------- */

export function formatNumber(
  value: number,
  { locale, ...options }: Pick<FormatOptions, "locale"> & Intl.NumberFormatOptions,
): string {
  return memo(
    `n|${locale}|${JSON.stringify(options)}`,
    () => new Intl.NumberFormat(locale, options),
  ).format(value) as string;
}

export function formatPercent(
  value: number,
  { locale, fractionDigits = 0 }: Pick<FormatOptions, "locale"> & { fractionDigits?: number },
): string {
  return formatNumber(value, {
    locale,
    style: "percent",
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
}

/**
 * Money as this backend actually sends it: an integer in the currency's
 * smallest unit.
 *
 * **Measured against the contract rather than taken from the handbook, because
 * the handbook was describing a different one.** It proposes a unit *string*
 * with a `_cents` suffix — `EUR_cents` — and there is no such string anywhere
 * in either vendored spec. What Quarkino has is a **field-name** convention:
 * `totalCents`, `subtotalCents`, `discountCents`, `amountMinor`,
 * `balanceMinor`, `availableMinor`, every one of them `type: integer`, with a
 * sibling `currency` or `currencyCode`. So a rule
 * that looked for `_cents` in a unit string would never once fire here, and a
 * rule that divided by 100 whenever it saw a currency would be right for most
 * of the world and wrong twice over.
 *
 * **The divisor comes from ICU, not from a table.** `Intl` already knows that
 * JPY has no minor unit and KWD has three digits rather than two, the same
 * reason `calendar.ts` asks `Intl` about Jalali leap years instead of keeping
 * a table that rots. A hardcoded `/ 100` renders ¥123,456 as ¥1,234.56 and
 * د.ك123.456 as د.ك123,456.000 — both confidently, both wrong.
 *
 * An unknown three-letter code is not an error: `Intl` falls back to printing
 * the code itself, which is the right answer for a currency this panel has
 * never heard of.
 */
export function minorUnitsToMajor(
  minor: number,
  { locale, currency }: Pick<FormatOptions, "locale"> & { currency: string },
): number {
  const digits = memo(
    `cur|${locale}|${currency}`,
    () => new Intl.NumberFormat(locale, { style: "currency", currency }),
  ).resolvedOptions().maximumFractionDigits;
  return minor / 10 ** (digits ?? 2);
}

/**
 * How many digits a currency's smallest unit sits below the main one: two for
 * EUR, none for JPY. `IRT` is not an ISO code and has none.
 */
export function minorUnitDigits(currency: string): number {
  const code = currency.trim().toUpperCase();
  const unit = (UNIT_OF_CODE as Record<string, DisplayUnit | undefined>)[code];
  if (unit) return DISPLAY_UNITS[unit].fractionDigits;
  const { maximumFractionDigits } = memo(
    `cur|en|${code}`,
    () => new Intl.NumberFormat("en", { style: "currency", currency: code }),
  ).resolvedOptions();
  return maximumFractionDigits ?? 2;
}

/**
 * What a person typed, as the whole number a server keeps: 12.5 EUR is 1250.
 * `exponent` wins over the currency's own, as it does in `formatMoney`.
 */
export function majorToMinorUnits(
  major: number,
  currency: string,
  exponent = minorUnitDigits(currency),
): number {
  // Through the decimal text, because 1.005 * 100 is 100.49999999999999.
  return Math.round(Number(`${major}e${exponent}`));
}

/** And back, for a form that opens on what the server has. */
export function minorToMajorUnits(
  minor: number,
  currency: string,
  exponent = minorUnitDigits(currency),
): number {
  return minor / 10 ** exponent;
}

/**
 * The same number, short enough to sit in a card.
 *
 * `$20,000.00` is eleven characters that mostly say nothing; three figures of
 * it side by side burst out of the widget they were in. `20K` says the same
 * thing at a glance, and the locale decides what "K" is — Persian says
 * ۲۰ هزار, which is a word rather than a letter, because that is how the
 * language abbreviates.
 *
 * Use it wherever the reader is scanning: a metric card, an axis, a badge.
 * **Not** where the exact figure is the point — an invoice total, a balance, a
 * quantity someone will type back in. `NumberValue` pairs the two: compact on
 * screen, exact to a screen reader and on hover.
 */
export function formatCompactNumber(
  value: number,
  { locale, fractionDigits = 1 }: Pick<FormatOptions, "locale"> & { fractionDigits?: number },
): string {
  return formatNumber(value, {
    locale,
    notation: "compact",
    maximumFractionDigits: fractionDigits,
    // Without this a currency forces its own two digits back on and the result
    // is `$20.0K`, which is longer than the number it was shortening.
    minimumFractionDigits: 0,
  });
}

/** The parts of a formatted number that are the number itself. */
const NUMERIC_PART = new Set(["integer", "group", "decimal", "fraction"]);

/**
 * Compact money, assembled rather than asked for.
 *
 * `Intl`'s own compact-currency output **was not the same on a server and in a
 * browser**. Node 22 (ICU 76) rendered twenty thousand dollars in Persian as
 * `۲۰ هزار $` where Chrome 148 renders `‎$ ۲۰ هزار` — the symbol on
 * opposite sides. Not a spacing difference this module could normalise away;
 * rendered on the server and hydrated in the browser it was a mismatch with a
 * visible jump.
 *
 * **ICU 78, which Node 24 ships, agrees with Chrome**: the server now returns
 * `‎$ ۲۰ هزار` too. Measured on the upgrade, not assumed. The assembly
 * below therefore has no divergence left to repair on this pair of runtimes —
 * and it stays, because what it removes is the *class* of fault rather than
 * that instance: the placement is copied out of a form the two builds agree on,
 * so the next ICU bump cannot reintroduce it silently. Deleting it would trade
 * a policy for a coincidence that held on the day it was checked.
 *
 * So the currency's *placement* is taken from the full format, which the two
 * builds do agree on down to the byte — including the bidi marks Persian needs
 * around a Latin symbol — and only the digits are swapped for the compact
 * form, which they also agree on. Nothing here decides where a currency symbol
 * goes; it copies the decision out of a form that is stable.
 */
export function formatCompactCurrency(
  value: number,
  {
    locale,
    currency,
    fractionDigits = 1,
  }: Pick<FormatOptions, "locale"> & { currency: string; fractionDigits?: number },
): string {
  // The sign comes from the skeleton, so the compact digits are formatted
  // unsigned and cannot contribute a second minus.
  const digits = formatCompactNumber(Math.abs(value), { locale, fractionDigits });

  let written = false;
  return currencyParts(value, { locale, currency })
    .map((part) => {
      if (!NUMERIC_PART.has(part.type)) return part.value;
      if (written) return "";
      written = true;
      return digits;
    })
    .join("");
}

export function formatCurrency(
  value: number,
  { locale, currency }: Pick<FormatOptions, "locale"> & { currency: string },
): string {
  return currencyParts(value, { locale, currency })
    .map((part) => part.value)
    .join("");
}

/** A currency written as a word in an Arabic script: «ریال», not «؋» or «$». */
const ARABIC_SCRIPT_WORD = /\p{Script=Arabic}/u;
const LETTER = /\p{L}/u;

/**
 * A currency's parts, with one correction to where ICU puts the unit.
 *
 * ICU writes Rial under `fa` as `‎ریال ۱۲٬۴۵۰٬۰۰۰`, with the unit first, the
 * way it writes `$۲۰`. A symbol does go first, but a currency written as a
 * word does not: Persian writes «۱۲٬۴۵۰٬۰۰۰ ریال», as it writes «۳ کیلوگرم».
 * So a currency part that is a word in an Arabic script moves after the
 * figure, behind a no-break space, so the two cannot wrap apart. The bidi marks
 * ICU put around the sign stay where they are. A symbol (`$`, `؋`) and a Latin
 * code (`IRR` under `en`) are left alone, and so is a locale that already puts
 * the word last (`ar` writes `12.00 ر.س.‏`).
 */
function currencyParts(
  value: number,
  { locale, currency }: Pick<FormatOptions, "locale"> & { currency: string },
): Intl.NumberFormatPart[] {
  const parts = (
    memo(
      `c|${locale}|${currency}`,
      () => new Intl.NumberFormat(locale, { style: "currency", currency }),
    ) as Intl.NumberFormat
  ).formatToParts(value);

  const at = parts.findIndex((part) => part.type === "currency");
  const unit = parts[at];
  const leading = parts.slice(at + 1).some((part) => NUMERIC_PART.has(part.type));
  if (!unit || !leading || !ARABIC_SCRIPT_WORD.test(unit.value) || !LETTER.test(unit.value)) {
    return parts;
  }
  // The space ICU wrote between the word and the figure goes with the word.
  const gap = parts[at + 1]?.type === "literal" && /^\s+$/u.test(parts[at + 1]!.value) ? 1 : 0;
  const rest = [...parts.slice(0, at), ...parts.slice(at + 1 + gap)];
  return [...rest, { type: "literal", value: "\u00a0" }, unit];
}

/* ---- A unit that is not a currency ------------------------------------ */

/**
 * The display units the base ships, and the digits each is written to.
 *
 * **Toman is not ISO 4217**, so `Intl` cannot format it: `IRT` comes out as
 * `‎IRT ۱٫۰۰`. Every Iranian screen quotes a price in Toman all the same,
 * so the base carries it as a *display unit*: a figure in the reader's digits,
 * then the unit's word from `messages/*.json` (`number-value.unit.toman`).
 * It is not a product concept, since both products may bill in it.
 *
 * **The value is already in the unit shown.** Rial to Toman is a division by
 * ten, and only the adapter knows which of the two a backend field holds.
 * A formatter that converted would have to guess, so it does not. A fork with
 * another unit adds a row here and a word to both message files.
 */
export const DISPLAY_UNITS = {
  toman: { fractionDigits: 0 },
} as const satisfies Record<string, { fractionDigits: number }>;

export type DisplayUnit = keyof typeof DISPLAY_UNITS;

/**
 * `value` in a display unit: the figure in `locale`'s digits, a no-break
 * space, then `word`. The word is the caller's, already translated, which
 * keeps every word a person reads in `messages/*.json`. `compact` shortens the
 * figure the way `formatCompactNumber` does and leaves the word whole.
 */
export function formatInUnit(
  value: number,
  {
    locale,
    unit,
    word,
    compact = false,
    fractionDigits = 1,
  }: Pick<FormatOptions, "locale"> & {
    unit: DisplayUnit;
    word: string;
    compact?: boolean;
    fractionDigits?: number;
  },
): string {
  const figure = compact
    ? formatCompactNumber(value, { locale, fractionDigits })
    : formatNumber(value, {
        locale,
        maximumFractionDigits: DISPLAY_UNITS[unit].fractionDigits,
      });
  return `${figure}\u00a0${word}`;
}

/* ---- Money, in the currency it was sent with --------------------------- */

/** The codes that are display units rather than ISO currencies. */
const UNIT_OF_CODE = { IRT: "toman" } as const satisfies Record<string, DisplayUnit>;

export interface MoneyOptions {
  /**
   * `amount` is in the currency's smallest unit, as `totalCents` and
   * `amountMinor` are. Divided by the unit's own exponent: ICU's for an ISO
   * code, the display unit's for `IRT`, or `exponent` when the backend states
   * one.
   */
  minor?: boolean;
  /** Digits the smallest unit sits below the main one. Wins over ICU's answer. */
  exponent?: number;
  /**
   * The unit's word, already translated, for a code that is a display unit
   * (`IRT`: «تومان», `Toman`). Without it the code itself is written, which is
   * what an English reader of the design sees: `1,840,000 IRT`.
   */
  word?: string;
  /** Shorten the figure, as `formatCompactCurrency` does. */
  compact?: boolean;
  fractionDigits?: number;
}

/**
 * An amount with the currency that **came with it**.
 *
 * The panel is multi-currency and nothing here has a default: a missing code
 * prints the bare figure rather than a guessed unit, and a code this module
 * does not know is written after the figure rather than thrown at `Intl`.
 *
 * Routing, in this order: `IRT` is not an ISO code (`Intl` prints `IRT ۱٫۰۰`),
 * so it goes through the toman display unit before `Intl` is asked anything;
 * any other three-letter code is `Intl`'s, with the Rial word moved after the
 * figure; anything else is the figure and the code. `minor` needs an exponent
 * it can trust, so an unknown code with `minor` and no `exponent` throws,
 * which is a mistake in the caller and not in the data.
 */
export function formatMoney(
  amount: number,
  currency: string | null | undefined,
  locale: string,
  options: MoneyOptions = {},
): string {
  const code = (currency ?? "").trim().toUpperCase();
  const { minor = false, exponent, word, compact = false, fractionDigits } = options;
  if (code === "") return formatNumber(amount, { locale });

  const unit = (UNIT_OF_CODE as Record<string, DisplayUnit | undefined>)[code];
  const iso = /^[A-Z]{3}$/.test(code) && unit === undefined;

  let major = amount;
  if (minor) {
    const known = exponent ?? (unit ? DISPLAY_UNITS[unit].fractionDigits : undefined);
    if (known !== undefined) major = amount / 10 ** known;
    else if (iso) major = minorUnitsToMajor(amount, { locale, currency: code });
    else throw new TypeError(`formatMoney: minor units of ${code} need an exponent.`);
  }

  if (unit) {
    return formatInUnit(major, { locale, unit, word: word ?? code, compact, fractionDigits });
  }
  if (iso) {
    return compact
      ? formatCompactCurrency(major, { locale, currency: code, fractionDigits })
      : formatCurrency(major, { locale, currency: code });
  }
  const figure = compact
    ? formatCompactNumber(major, { locale, fractionDigits })
    : formatNumber(major, { locale });
  return `${figure}\u00a0${code}`;
}

/* ---- Identifiers ------------------------------------------------------ */

/**
 * An id, a version, a request id, an SKU.
 *
 * Not a quantity, so it takes no grouping separators and no Persian digits —
 * `req_8f2c41ab` with Persian digits is a different string, and an operator
 * quoting it to support would be quoting the wrong one.
 *
 * Returns the props to spread, not a string, because the isolation has to
 * happen in the DOM: `dir="ltr"` brings `unicode-bidi: isolate` with it, and
 * without that the surrounding Persian text reorders the id on screen.
 */
export function identifierProps(): { dir: "ltr"; className: string } {
  return { dir: "ltr", className: "font-mono tabular-nums" };
}

/* ---- Display text: direction, digits and joins ------------------------- */

const LRI = "\u2066";
const PDI = "\u2069";
const ARABIC_RANGE = /[\u0600-\u06ff]/;
const LATIN_LETTER = /[A-Za-z]/;
/**
 * A Latin run in Persian text: a path, an id, a handle, a version. It may
 * carry `- _ @ / # . :` and an ellipsis inside, but never ends on a colon or a
 * dot, so «QK-10471:» isolates the id and leaves the punctuation to the
 * sentence. A lone letter is a run of its own.
 *
 * Words beside each other are one run, or "Instance Owner" isolated word by
 * word would read "Owner Instance" in a Persian line. A percent sign belongs
 * to the figure before it.
 */
const LATIN_WORD =
  "(?:[A-Za-z0-9_@/#-][A-Za-z0-9_@/#.:\\u2026-]*[A-Za-z0-9_/\\u2026]|[A-Za-z0-9])%?";
const LATIN_RUN = new RegExp(`${LATIN_WORD}(?: +${LATIN_WORD})*`, "g");

/** Whether a locale writes right to left. The same lookup `calendarFor` makes. */
function writesRightToLeft(locale: string): boolean {
  return locale.startsWith("fa");
}

/**
 * Latin runs inside Persian text, isolated so a slash, an `@` or a colon stays
 * where it was typed.
 *
 * A string with no Arabic-script letter and no Latin letter is returned as it
 * came, and so is one that is already isolated. **For text a person reads,
 * never for an input's value or an id somebody will copy**: the marks are
 * invisible characters, and a value carrying them is a different string.
 */
export function isolateLatin(text: string): string {
  if (!ARABIC_RANGE.test(text) || !LATIN_LETTER.test(text) || text.includes(LRI)) return text;
  return text.replace(LATIN_RUN, (run) => (LATIN_LETTER.test(run) ? `${LRI}${run}${PDI}` : run));
}

/**
 * The direction of a piece of text somebody else named — a field's label, its
 * help, a server's message — read from its script rather than from its first
 * letter.
 *
 * `dir="auto"` takes the first strong letter, so a Persian line that opens on
 * a Latin word («JSONL برای …») is laid out left to right and reads backwards.
 * Any Arabic-script letter makes the text right to left; anything else keeps
 * `auto`, which is what an English label inside a Persian form needs. Pair it
 * with `isolateLatin` on the text, so the Latin runs keep their own order.
 */
export function scriptDirection(text: unknown): "rtl" | "auto" {
  return typeof text === "string" && ARABIC_RANGE.test(text) ? "rtl" : "auto";
}

/** «→» is «←» in Persian. Other locales keep the arrow they were given. */
export function directionalArrows(text: string, { locale }: Pick<FormatOptions, "locale">): string {
  return writesRightToLeft(locale) ? text.replace(/\u2192/g, "\u2190") : text;
}

/**
 * Persian digits and separators as Latin ones, for an English screen.
 *
 * `toLatinDigits` is the same table without the separators, and keeps its
 * one-character-for-one-character promise for `MaskedInput`; this one also
 * turns `٬` and `٫` back into `,` and `.`, so «۱٬۲۰۰٫۵» reads `1,200.5`.
 */
export function toEnglishDigits(text: string): string {
  return toLatinDigits(text)
    .replace(/\u066c/g, ",")
    .replace(/\u066b/g, ".");
}

/**
 * A string from the API, made fit to draw: Latin digits only in English,
 * isolated Latin runs and the right arrow in Persian. Text nodes only.
 */
export function displayText(text: string, { locale }: Pick<FormatOptions, "locale">): string {
  if (writesRightToLeft(locale)) return isolateLatin(directionalArrows(text, { locale }));
  return locale.startsWith("en") ? toEnglishDigits(text) : text;
}

/** What separates the items of a meta line: «•», never «·», which reads as a zero beside a digit. */
export const META_SEPARATOR = " \u2022 ";

/**
 * The small line under a title — `QK-10471 • ۳ کالا • ۱۲ تیر` — with empty
 * parts dropped and each part made fit to draw on its own, so an isolated id
 * cannot swallow the separator beside it.
 */
export function metaLine(
  parts: ReadonlyArray<string | null | undefined | false>,
  { locale }: Pick<FormatOptions, "locale">,
): string {
  return parts
    .filter((part): part is string => typeof part === "string" && part.trim() !== "")
    .map((part) => displayText(part.trim(), { locale }))
    .join(META_SEPARATOR);
}

/* ---- Internals -------------------------------------------------------- */

/** A day as its UTC midnight. An ISO day parsed in local time is a day early west of Greenwich. */
function dayAsDate(day: Date | string): Date {
  if (day instanceof Date) return day;
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? new Date(`${day}T00:00:00Z`) : toDate(day);
}

function toDate(value: Date | string | number): Date {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) throw new TypeError(`Not a date: ${String(value)}`);
  return date;
}

function fromParts(year: number, month: number, calendar: CalendarSystem): Date {
  return fromCalendarDate({ year, month, day: 1 }, calendar);
}

export { toCalendarDate };

/**
 * The two digit sets a Persian keyboard produces, as Latin digits.
 *
 * Extended Arabic-Indic `۰–۹` (U+06F0–06F9), which is what `Intl` emits for
 * `fa`, and Arabic-Indic `٠–٩` (U+0660–0669), which some keyboards send.
 * Nothing else is touched — **the length is preserved, one character for one
 * character**, which is what makes it safe to run over a string somebody is
 * mid-way through typing and still know where their caret was.
 *
 * Split out of `parseNumber` when `MaskedInput` arrived and needed the digit
 * half without the number half: a mask offers characters to a template one at a
 * time and has no opinion about separators, signs or whether the whole string
 * is a number. Folded rather than copied, because a second table of the same
 * two ranges is a second table to get wrong.
 */
export function toLatinDigits(input: string): string {
  return input
    .replace(/[\u06f0-\u06f9]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) - 0x0660));
}

/**
 * A string of digits drawn in the locale's digits: a code, not a number.
 *
 * The opposite direction of `toLatinDigits`, and for the same kind of value.
 * A one-time code, a step's position in a sequence or a slot in a mask is
 * text that happens to be digits: `formatNumber` would group `482915` into
 * `۴۸۲٬۹۱۵`, and a code with a separator in it is a different code.
 * So each digit is mapped on its own and nothing is inserted.
 *
 * The digits are ICU's, one `formatNumber` per digit, rather than a range
 * written here. What is *stored* stays Latin; this is for what is drawn.
 */
export function toLocaleDigits(input: string, locale: string): string {
  const digits = Array.from({ length: 10 }, (_, digit) =>
    formatNumber(digit, { locale, useGrouping: false }),
  );
  if (digits[0] === "0") return input;
  return input.replace(/[0-9]/g, (digit) => digits[Number(digit)] ?? digit);
}

/**
 * A number the way an operator typed it, back into a number.
 *
 * This is the one direction this module did not have, and NUMBER fields need
 * it. `<input type="number">` is not an option: it accepts **ASCII digits
 * only**, so a Persian operator typing ۱۲۳ gets an empty field and no
 * explanation. So the control is a text input and this reads what comes out.
 *
 * Handles both digit sets a Persian keyboard produces — Extended Arabic-Indic
 * `۰–۹` (U+06F0–06F9), which is what `Intl` emits for `fa`, and Arabic-Indic
 * `٠–٩` (U+0660–0669), which some keyboards send — plus the separators that
 * come with them: `٫` decimal, `٬` and `,` thousands. `a11y-rtl` forbids a
 * `.replace()` per call site, which is exactly why it is here and not there.
 *
 * Returns `null` rather than `NaN` for anything it cannot read. `NaN` compares
 * false to everything including itself, so it survives a check and lands in a
 * payload; `null` is a value a caller has to look at.
 *
 * **No locale parameter**, unlike everything else here, and that is the honest
 * signature rather than a symmetrical one: it accepts every digit set and
 * separator at once. A Persian operator can paste a number from an English
 * document, and refusing it because the panel is in Persian would be a rule
 * with nothing behind it.
 */
export function parseNumber(input: string): number | null {
  const normalised = input
    // Bidi marks first. `Intl` wraps a Persian negative in a LEFT-TO-RIGHT
    // MARK, and it is invisible — the round-trip test is the only thing that
    // ever saw it. Without this, an operator editing a negative number
    // watches the field go blank.
    .replace(/[\u200e\u200f\u061c]/g, "")
    // And the sign is a real MINUS SIGN (U+2212), not a hyphen.
    .replace(/[\u2212\ufe63\uff0d]/g, "-")
    // The two digit sets, through the one table that holds them.
    .replace(/[\u06f0-\u06f9\u0660-\u0669]/g, toLatinDigits)
    // Persian decimal separator, then every thousands separator there is —
    // ordinary space, non-breaking, narrow no-break, the lot.
    .replace(/\u066b/g, ".")
    .replace(/[,\u066c\u00a0\u202f\u2009\s]/g, "")
    .trim();

  if (normalised === "" || normalised === "-" || normalised === ".") return null;
  // Deliberately not `parseFloat`: it reads "12abc" as 12, so a typo becomes a
  // silent value. The whole string has to be a number or it is not one.
  if (!/^-?\d*\.?\d*$/.test(normalised)) return null;

  const value = Number(normalised);
  return Number.isFinite(value) ? value : null;
}

/**
 * A data size, in the units the reader already uses.
 *
 * Added from the spikes: a platform panel reads bytes on every
 * screen — memory limits, image sizes, volume capacity — and a CMS reads them
 * for uploads. Neither is product vocabulary, which is why this belongs here
 * and not in a fork. Both spikes wrote their own before it did, and the second
 * one would eventually have disagreed with the first about whether a kilobyte
 * is 1000 or 1024.
 *
 * It is 1024. The digits go through `formatNumber` so Persian gets Persian
 * digits and the grouping is the locale's.
 *
 * **The unit follows the digits.** `B`, `KB` and `MB` are Latin-script
 * symbols: right beside Latin digits, and wrong beside `۱٫۵`, where a Persian
 * reader writes and expects `مگابایت`. ICU has the words — `unit: "megabyte"`
 * with `unitDisplay: "long"` prints `۱٫۵ مگابایت` — but its *short* form for
 * `fa` is still `MB`, and its short form for `en` is `kB` and `512 byte`, which
 * is not what any upload limit an English reader has seen says. So the rule is
 * asked rather than tabulated, the way `calendar.ts` asks for a calendar: a
 * locale that writes its own digits gets ICU's unit in words, and a locale that
 * writes Latin digits keeps the familiar symbols.
 */
const BYTE_STEPS = ["B", "KB", "MB", "GB", "TB", "PB"] as const;
const BYTE_UNITS = ["byte", "kilobyte", "megabyte", "gigabyte", "terabyte", "petabyte"] as const;

/** Whether a locale writes numbers in digits other than 0–9. */
function writesOwnDigits(locale: string): boolean {
  return formatNumber(0, { locale }) !== "0";
}

export function formatBytes(
  bytes: number | null | undefined,
  { locale, maximumFractionDigits }: { locale: string; maximumFractionDigits?: number },
): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes) || bytes < 0) return "—";

  let value = bytes;
  let step = 0;
  while (value >= 1024 && step < BYTE_STEPS.length - 1) {
    value /= 1024;
    step += 1;
  }

  // Whole bytes have no fraction worth showing; everything above does.
  const fraction = maximumFractionDigits ?? (step === 0 ? 0 : 1);
  if (writesOwnDigits(locale)) {
    return new Intl.NumberFormat(locale, {
      style: "unit",
      unit: BYTE_UNITS[step],
      unitDisplay: "long",
      maximumFractionDigits: fraction,
    }).format(value);
  }
  return `${formatNumber(value, { locale, maximumFractionDigits: fraction })} ${BYTE_STEPS[step]}`;
}

/*
 * A number in words. The table of words is its own module, because it
 * is a vocabulary rather than a policy over `Intl`, which has no spell-out. It
 * is exported from here so a call site still has one place to import a
 * formatter from.
 */
export { formatNumberWords } from "./number-words.ts";

/**
 * A currency's or a country's name, in the reader's language.
 *
 * A server names its currencies and countries once, in its own language
 * (`Euro`, `Iran`), and a picker that shows that name shows English on a
 * Persian page. `Intl` names every ISO code in every locale, so a code it knows
 * is named by it; one it does not (`IRT`, a currency of the shop's own) keeps
 * the server's name, and failing that its code.
 */
export function currencyName(
  code: string,
  fallback: string | null | undefined,
  { locale }: Pick<FormatOptions, "locale">,
): string {
  return displayName("currency", code, locale) ?? (fallback || code);
}

/** {@link currencyName} for a country or region code (`IR`, `DE`). */
export function regionName(
  code: string,
  fallback: string | null | undefined,
  { locale }: Pick<FormatOptions, "locale">,
): string {
  return displayName("region", code, locale) ?? (fallback || code);
}

function displayName(type: "currency" | "region", code: string, locale: string) {
  const pattern = type === "currency" ? /^[A-Z]{3}$/ : /^[A-Z]{2}$/;
  if (!pattern.test(code)) return null;
  try {
    const name = new Intl.DisplayNames([locale], { type, fallback: "none" }).of(code);
    // Some builds answer an unknown code with the code itself.
    return name && name !== code ? name : null;
  } catch {
    return null;
  }
}
