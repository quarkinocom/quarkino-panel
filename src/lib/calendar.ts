/**
 * Jalali and Gregorian arithmetic, with `Intl` as the authority.
 *
 * The conversion is not hand-written. Every question about which day a month
 * starts on, and which years are leap, is answered by asking the platform's own
 * calendar implementation through `Intl.DateTimeFormat` — so Jalali leap years
 * are ICU's problem rather than a table in this repo that goes wrong in 2033.
 *
 * Everything here works in UTC. A calendar day is a label, not an instant, and
 * doing the arithmetic in local time means a date silently shifts by one across
 * a DST boundary or for an operator in another timezone.
 */

export type CalendarSystem = "persian" | "gregory";

export interface CalendarDate {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
}

const MS_PER_DAY = 86_400_000;

// `en` so the parts come back as Latin digits we can parse. The *display*
// locale is a separate decision, made in `format.ts`.
const partsFormatter = new Map<CalendarSystem, Intl.DateTimeFormat>();

function formatterFor(calendar: CalendarSystem) {
  let formatter = partsFormatter.get(calendar);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(`en-u-ca-${calendar}`, {
      year: "numeric",
      month: "numeric",
      day: "numeric",
      timeZone: "UTC",
    });
    partsFormatter.set(calendar, formatter);
  }
  return formatter;
}

/** The calendar day a given instant falls on, in the given calendar system. */
export function toCalendarDate(date: Date, calendar: CalendarSystem): CalendarDate {
  const parts = formatterFor(calendar).formatToParts(date);
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);
  return { year: read("year"), month: read("month"), day: read("day") };
}

const CUMULATIVE_JALALI_DAYS = [0, 31, 62, 93, 124, 155, 186, 216, 246, 276, 306, 336];

/**
 * The UTC instant at the start of a calendar day.
 *
 * For Jalali it lands near the answer arithmetically, then walks to it — and
 * confirms the result by converting back. An approximation that quietly lands
 * a day out is exactly the bug that makes a date picker untrustworthy, so this
 * throws rather than returning something plausible.
 */
export function fromCalendarDate(
  { year, month, day }: CalendarDate,
  calendar: CalendarSystem,
): Date {
  if (calendar === "gregory") return new Date(Date.UTC(year, month - 1, day));

  // A month outside 1–12 has no row in the table. Without this it became a NaN
  // guess and surfaced as Intl's "Invalid time value", which names nothing.
  const daysBefore = CUMULATIVE_JALALI_DAYS[month - 1];
  if (daysBefore === undefined)
    throw new RangeError(`No ${calendar} date for ${year}-${month}-${day}`);

  // Farvardin 1 falls on 20 or 21 March of (year + 621).
  const guess = Date.UTC(year + 621, 2, 20) + (daysBefore + day - 1) * MS_PER_DAY;

  for (let offset = 0; offset <= 5; offset++) {
    for (const direction of offset === 0 ? [0] : [1, -1]) {
      const candidate = new Date(guess + direction * offset * MS_PER_DAY);
      const actual = toCalendarDate(candidate, calendar);
      if (actual.year === year && actual.month === month && actual.day === day) {
        return candidate;
      }
    }
  }
  throw new RangeError(`No ${calendar} date for ${year}-${month}-${day}`);
}

/** How many days the month has. Asked, not tabulated. */
export function daysInCalendarMonth(year: number, month: number, calendar: CalendarSystem): number {
  const first = fromCalendarDate({ year, month, day: 1 }, calendar);
  // Step to the 28th, then forward until the month rolls over. Every calendar
  // this base supports has at least 28 and at most 31 days in a month.
  for (let day = 28; day <= 31; day++) {
    const candidate = new Date(first.getTime() + day * MS_PER_DAY);
    if (toCalendarDate(candidate, calendar).month !== month) return day;
  }
  return 31;
}

export function addCalendarMonths(
  { year, month, day }: CalendarDate,
  delta: number,
  calendar: CalendarSystem,
): CalendarDate {
  const total = year * 12 + (month - 1) + delta;
  const nextYear = Math.floor(total / 12);
  const nextMonth = (total % 12) + 1;
  // The 31st of a month is not a day in every month. Clamp rather than roll
  // over into the next one, which is what an operator paging through months
  // expects: they asked for the next month, not for five weeks later.
  return {
    year: nextYear,
    month: nextMonth,
    day: Math.min(day, daysInCalendarMonth(nextYear, nextMonth, calendar)),
  };
}

export function addCalendarDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * MS_PER_DAY);
}

export function isSameCalendarDay(a: Date, b: Date): boolean {
  return Math.floor(a.getTime() / MS_PER_DAY) === Math.floor(b.getTime() / MS_PER_DAY);
}

/**
 * Which weekday a week starts on, as `Date.getUTCDay()` returns it.
 *
 * Saturday for a Persian week, Sunday for an English one. Getting this wrong
 * does not error — it silently offsets every column of the grid by a day.
 */
export function weekStartsOn(calendar: CalendarSystem): number {
  return calendar === "persian" ? 6 : 0;
}

/** The seven weekday indices in display order for the calendar's week start. */
export function weekdayOrder(calendar: CalendarSystem): number[] {
  const start = weekStartsOn(calendar);
  return Array.from({ length: 7 }, (_, index) => (start + index) % 7);
}

/**
 * The grid a month picker renders: whole weeks, with the days either side of
 * the month included so the shape does not jump between months.
 */
export function monthGrid(year: number, month: number, calendar: CalendarSystem): Date[] {
  const first = fromCalendarDate({ year, month, day: 1 }, calendar);
  const start = weekStartsOn(calendar);
  const lead = (first.getUTCDay() - start + 7) % 7;
  const gridStart = addCalendarDays(first, -lead);
  const total = Math.ceil((lead + daysInCalendarMonth(year, month, calendar)) / 7) * 7;
  return Array.from({ length: total }, (_, index) => addCalendarDays(gridStart, index));
}

/** The ISO `YYYY-MM-DD` a calendar day is stored as. The inverse of {@link fromIsoDay}. */
export function toIsoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** An ISO day as its UTC midnight, which is what every function here works in. */
export function fromIsoDay(day: string): Date {
  return new Date(`${day}T00:00:00Z`);
}

/**
 * Which days a picker may offer. Every bound is an ISO day, compared as a
 * string — `YYYY-MM-DD` sorts the way the days do, in either calendar, because
 * the calendar is only ever a presentation of it.
 */
export interface DayBounds {
  /** The earliest day that may be chosen, inclusive. */
  min?: string;
  /** The latest day that may be chosen, inclusive. */
  max?: string;
  /** Any other day that may not be: a holiday, a full slot. Data, never a table here. */
  isDisabled?: (isoDay: string) => boolean;
}

export function isDayAllowed(day: string, { min, max, isDisabled }: DayBounds): boolean {
  if (min && day < min) return false;
  if (max && day > max) return false;
  return !isDisabled?.(day);
}

/**
 * The nearest allowed day `step` days at a time from `from`, not counting
 * `from` itself, or `null` when the bounds end first.
 *
 * A year of steps is the ceiling rather than a guess at one. A caller whose
 * `isDisabled` refuses every day would otherwise walk for ever, and no key
 * press is worth more than a year of looking.
 */
export function seekAllowedDay(from: string, step: number, bounds: DayBounds): string | null {
  let date = fromIsoDay(from);
  for (let taken = 0; taken < 366; taken++) {
    date = addCalendarDays(date, step);
    const day = toIsoDay(date);
    if (step < 0 && bounds.min && day < bounds.min) return null;
    if (step > 0 && bounds.max && day > bounds.max) return null;
    if (isDayAllowed(day, bounds)) return day;
  }
  return null;
}

/** A locale's week, with days numbered as `Date.getUTCDay()` numbers them. */
export interface WeekInfo {
  firstDay: number;
  weekend: number[];
}

type LocaleWithWeek = Intl.Locale & {
  getWeekInfo?: () => { firstDay: number; weekend: number[] };
  weekInfo?: { firstDay: number; weekend: number[] };
};

const weekInfos = new Map<string, WeekInfo | null>();

/**
 * The locale's week, **asked of the platform and never tabulated**.
 *
 * `Intl.Locale.prototype.getWeekInfo` is CLDR's answer: measured on Node 24 /
 * ICU 78, `fa` is a Saturday week with Friday off, `en` a Sunday week with
 * Saturday and Sunday off, and `en-GB` a Monday week — which a table keyed on
 * the calendar system would have got wrong. Safari shipped it first as a
 * `weekInfo` getter, so both are read.
 *
 * `null` where the engine has neither. Memoised per locale, so the answer is
 * the same object on every call, which is what lets a component read it
 * through `useSyncExternalStore`.
 */
export function weekInfo(locale: string): WeekInfo | null {
  if (!weekInfos.has(locale)) {
    let info: WeekInfo | null = null;
    try {
      const intl = new Intl.Locale(locale) as LocaleWithWeek;
      const raw = intl.getWeekInfo?.() ?? intl.weekInfo;
      // ISO numbers the week 1–7 from Monday; `getUTCDay` 0–6 from Sunday.
      if (raw) info = { firstDay: raw.firstDay % 7, weekend: raw.weekend.map((day) => day % 7) };
    } catch {
      info = null;
    }
    weekInfos.set(locale, info);
  }
  return weekInfos.get(locale) ?? null;
}

/** A span of ISO days, both ends inclusive. */
export interface DaySpan {
  from: string;
  to: string;
}

/** The last `count` days, ending on (and including) `today`. */
export function lastDays(today: string, count: number): DaySpan {
  return { from: toIsoDay(addCalendarDays(fromIsoDay(today), -(count - 1))), to: today };
}

/**
 * The whole month `day` falls in, **in the display calendar**.
 *
 * "This month" under `fa` is Farvardin, which runs from 21 March to 20 April.
 * A Gregorian month here would be a filter that quietly spans two Persian
 * months, and nothing on screen would say so.
 */
export function monthSpan(day: string, calendar: CalendarSystem): DaySpan {
  const { year, month } = toCalendarDate(fromIsoDay(day), calendar);
  return {
    from: toIsoDay(fromCalendarDate({ year, month, day: 1 }, calendar)),
    to: toIsoDay(
      fromCalendarDate({ year, month, day: daysInCalendarMonth(year, month, calendar) }, calendar),
    ),
  };
}

/**
 * A span cut to `min` and `max`, or `null` when nothing of it is left. Days
 * `isDisabled` refuses inside it are kept: a range may cross a closed day.
 */
export function clampSpan(span: DaySpan, { min, max }: DayBounds): DaySpan | null {
  const from = min && span.from < min ? min : span.from;
  const to = max && span.to > max ? max : span.to;
  return from <= to ? { from, to } : null;
}
