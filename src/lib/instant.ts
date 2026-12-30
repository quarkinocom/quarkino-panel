import { defaultTimeZone } from "../i18n/config.ts";
import { clockIn, isoDayIn } from "./format.ts";

/**
 * A day and a time on the panel's clock, as the instant they name.
 *
 * Its own module, apart from the page form's fields, because screens build
 * instants in places that draw no form — a binding, a dialog's answer — and
 * importing it from the fields put every field control in those routes' first
 * load.
 */
export function instantOf(day: string, time: string, zone = defaultTimeZone): string {
  const guess = new Date(`${day}T${time}:00Z`);
  // Twice, because the offset at the guess and at the answer differ across a
  // change of clocks.
  const first = new Date(guess.getTime() - offsetMinutes(guess, zone) * 60_000);
  return new Date(guess.getTime() - offsetMinutes(first, zone) * 60_000).toISOString();
}

/** The instants a span of days begins and ends at: its end is the moment the day after it begins. */
export const instantsOf = ({ from, to }: { from?: string; to?: string }) => ({
  ...(from ? { from: instantOf(from, "00:00") } : {}),
  ...(to ? { to: instantOf(dayAfter(to), "00:00") } : {}),
});

const dayAfter = (day: string) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

/** Minutes the clock of `zone` is ahead of UTC at that instant. */
function offsetMinutes(at: Date, zone: string): number {
  const { hour, minute } = clockIn(at, zone);
  const local = Date.parse(`${isoDayIn(at, zone)}T00:00:00Z`) + (hour * 60 + minute) * 60_000;
  return Math.round((local - at.getTime()) / 60_000);
}
