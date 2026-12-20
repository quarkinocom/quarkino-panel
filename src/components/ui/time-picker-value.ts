/**
 * A time of day, its wire format, and the three columns a picker draws it in.
 *
 * Split out from `time-picker.tsx` for the reason `phone-input-value.ts` and
 * `editor-direction.ts` are modules: jsdom lays nothing out, so a column's
 * arithmetic left inside the component is arithmetic no test can hold. What is
 * here is every decision that can be *wrong*; what is left there is what is
 * drawn.
 */

/**
 * `HH:mm`, zero-padded, **always on a 24-hour clock**, or null.
 *
 * The rule is `DatePicker`'s, one control over: the value is the wire format
 * and the reading is a presentation. An operator on `en` picks `2:30 PM` and
 * an operator on `fa` picks `۱۴:۳۰`, and both forms hold `"14:30"`. Storing
 * what was drawn is how one instant becomes two records — and unlike a date,
 * where the same mistake costs a day, here it costs twelve hours in a value
 * that still parses.
 *
 * Seconds are deliberately absent. Neither backend has a `TIME` field at all
 * (both spec enums stop at `DATE`), so there is no schema asking for them, and
 * a picker that offers sixty more options to answer a question nobody posed is
 * a picker that is slower for everyone.
 */
export type TimeValue = string | null;

export interface TimeParts {
  /** 0–23. */
  hour: number;
  /** 0–59. */
  minute: number;
}

/** Which half of the day a 24-hour hour falls in. Only meaningful on a 12-hour locale. */
export type Meridiem = "am" | "pm";

/**
 * How a locale writes the hour. 12 means it also writes a day period.
 *
 * The cycle is *asked for* rather than decided here — `hourCycleFor` in
 * `src/lib/format.ts`, because that file owns every `Intl` call in the panel
 * and this one is a formatting question wearing an arithmetic hat. Everything
 * below takes the answer as a parameter, which is also what makes it testable
 * without a locale.
 */
export type HourCycle = 12 | 24;

const WIRE = /^(\d{1,2}):(\d{2})$/;

/**
 * Read `HH:mm`, or null for anything that is not a time.
 *
 * **Out-of-range is rejected rather than clamped.** `"25:00"` and `"12:60"`
 * parse as two integers and a colon, and a clamp would silently turn a wrong
 * value into a plausible one — which is the failure mode that makes a bad
 * record survive a round trip. A caller handed nonsense gets `null` and can
 * say so.
 */
export function parseTime(value: TimeValue | undefined): TimeParts | null {
  if (!value) return null;
  const match = WIRE.exec(value.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return { hour, minute };
}

/** Back to `HH:mm`. The inverse of `parseTime` for every value it accepts. */
export function serialiseTime({ hour, minute }: TimeParts): string {
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

/**
 * The hour column, in the order it is read.
 *
 * A 12-hour clock runs 12, 1, 2 … 11 and not 1 … 12, because midnight is
 * `12 AM` and noon is `12 PM` — putting 12 last would sort the two hours a
 * person is most likely to want to the bottom of the column.
 */
export function hourOptions(cycle: HourCycle): number[] {
  if (cycle === 24) return Array.from({ length: 24 }, (_, index) => index);
  return [12, ...Array.from({ length: 11 }, (_, index) => index + 1)];
}

/**
 * The minute column at a given granularity.
 *
 * A step that does not divide 60 is a step whose last option is closer to the
 * next hour than to its neighbour, so it is refused rather than rounded: an
 * `11` would give 0, 11, 22, 33, 44, 55 and then a five-minute gap nobody
 * chose.
 */
export function minuteOptions(step: number): number[] {
  if (!Number.isInteger(step) || step < 1 || step > 60 || 60 % step !== 0) {
    throw new RangeError(`minuteStep must be a whole divisor of 60, got ${step}`);
  }
  return Array.from({ length: 60 / step }, (_, index) => index * step);
}

/** The hour as this cycle writes it: 0–23, or 12, 1–11. */
export function displayHour(hour: number, cycle: HourCycle): number {
  if (cycle === 24) return hour;
  const twelve = hour % 12;
  return twelve === 0 ? 12 : twelve;
}

/** Which half of the day a 24-hour hour is in. */
export function meridiemOf(hour: number): Meridiem {
  return hour < 12 ? "am" : "pm";
}

/**
 * Back to 0–23 from what a column shows.
 *
 * `meridiem` is ignored on a 24-hour cycle rather than refused, because the
 * component keeps the current value's meridiem around while the columns are
 * open and the cycle is the locale's answer, not the caller's.
 */
export function fromDisplayHour(shown: number, meridiem: Meridiem, cycle: HourCycle): number {
  if (cycle === 24) return shown;
  const base = shown % 12;
  return meridiem === "pm" ? base + 12 : base;
}

/**
 * The option a value lands on when the column is coarser than the value.
 *
 * **Nearest, and a tie goes down.** A value of `07:33` against a 15-minute
 * column highlights `30`, not `45`: the column is a way of *reaching* a value,
 * and moving the highlight forward past the value it is meant to be showing
 * reads as the picker having already changed something. Nothing is written —
 * this only decides which row is marked and scrolled to.
 */
export function nearestMinuteOption(minute: number, step: number): number {
  // `minuteOptions` throws rather than return an empty column, so there is
  // always a first option to start from. A strict `<` keeps the earlier of two
  // equally near options, which is the tie going down.
  return minuteOptions(step).reduce((best, option) =>
    Math.abs(option - minute) < Math.abs(best - minute) ? option : best,
  );
}

/**
 * A `Date` carrying this time, for the formatter.
 *
 * Fixed at 2000-01-01 **UTC**, and formatted in UTC by `TimePicker`: a time
 * of day is a clock reading, not an instant, so it must not move with the
 * configured zone or with the machine's — which is the timezone half of
 * the bug the `NotificationCentre` fixture had: a fixed instant a zone could
 * move.
 */
export function timeAsDate({ hour, minute }: TimeParts): Date {
  return new Date(Date.UTC(2000, 0, 1, hour, minute));
}

/**
 * The earliest and latest time that may be chosen, as `HH:mm`, inclusive
 *. Office hours, a maintenance window, a delivery slot.
 *
 * **A `min` later than `max` is a window across midnight**, 22:00 to 06:00,
 * which is the shape a maintenance window usually has. It is read that way
 * rather than refused, because a time has no date to carry the wrap.
 */
export interface TimeBounds {
  min?: string;
  max?: string;
}

const minutesOf = ({ hour, minute }: TimeParts) => hour * 60 + minute;

export function isTimeAllowed(parts: TimeParts, { min, max }: TimeBounds): boolean {
  const at = minutesOf(parts);
  const low = parseTime(min);
  const high = parseTime(max);
  if (low && high && minutesOf(low) > minutesOf(high)) {
    return at >= minutesOf(low) || at <= minutesOf(high);
  }
  return (!low || at >= minutesOf(low)) && (!high || at <= minutesOf(high));
}

/** Whether any minute of a 24-hour hour may be chosen: a column's hour row. */
export function isHourAllowed(hour: number, bounds: TimeBounds): boolean {
  return Array.from({ length: 60 }, (_, minute) => minute).some((minute) =>
    isTimeAllowed({ hour, minute }, bounds),
  );
}

/**
 * The allowed time nearest to `parts`, or `parts` itself when it is allowed.
 *
 * What a column edit lands on when the hour it picked is allowed and the
 * minute it kept is not: at 09:30–18:00, moving 10:15 to 9 gives 09:30 rather
 * than an 09:15 the field would then have to call wrong.
 */
export function clampTime(parts: TimeParts, bounds: TimeBounds): TimeParts {
  if (isTimeAllowed(parts, bounds)) return parts;
  const at = minutesOf(parts);
  const distance = (other: number) => Math.min(Math.abs(other - at), 1440 - Math.abs(other - at));
  const edges = [parseTime(bounds.min), parseTime(bounds.max)].filter(
    (edge): edge is TimeParts => edge !== null,
  );
  return edges.reduce((best, edge) =>
    distance(minutesOf(edge)) < distance(minutesOf(best)) ? edge : best,
  );
}

/**
 * A reading rounded to the nearest `step` minutes, a tie going up, and past
 * 23:59 back round to midnight. What *Now* means in a column that only has
 * every fifth minute.
 */
export function roundToStep({ hour, minute }: TimeParts, step: number): TimeParts {
  const total = Math.round((hour * 60 + minute) / step) * step;
  const wrapped = ((total % 1440) + 1440) % 1440;
  return { hour: Math.floor(wrapped / 60), minute: wrapped % 60 };
}

/** What a typed segment holds so far, and whether the digits settled it. */
export interface SegmentEntry {
  /** The digits typed into the segment since it took focus. */
  buffer: string;
  /** The segment's value as they stand, or null while they name nothing yet. */
  value: number | null;
  /** No further digit could change it, so the caret moves on. */
  done: boolean;
}

/**
 * One digit typed into a segment whose values run `low` to `high`.
 *
 * A first digit is **decisive** when no second one could follow it: with
 * hours to 23, a 3 can only be 3, so it settles and the caret moves on, and a
 * 2 waits, because 20–23 are still open. A second digit that would pass `high`
 * starts the segment again from that digit, which is what a platform time
 * field does: typing 2 then 7 is 7, not an error.
 */
export function enterDigit(
  previous: string,
  digit: number,
  { low, high }: { low: number; high: number },
): SegmentEntry {
  const settle = (buffer: string): SegmentEntry => {
    const value = Number(buffer);
    const inRange = value >= low && value <= high;
    return {
      buffer,
      value: inRange ? value : null,
      done: buffer.length === 2 || value * 10 > high,
    };
  };
  if (previous.length === 1) {
    const joined = Number(previous) * 10 + digit;
    if (joined >= low && joined <= high) return settle(previous + String(digit));
  }
  return settle(String(digit));
}
