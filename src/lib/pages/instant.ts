import { defaultTimeZone } from "@/i18n/config";
import { clockIn, isoDayIn } from "@/lib/format";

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

/** Minutes the clock of `zone` is ahead of UTC at that instant. */
function offsetMinutes(at: Date, zone: string): number {
  const { hour, minute } = clockIn(at, zone);
  const local = Date.parse(`${isoDayIn(at, zone)}T00:00:00Z`) + (hour * 60 + minute) * 60_000;
  return Math.round((local - at.getTime()) / 60_000);
}
