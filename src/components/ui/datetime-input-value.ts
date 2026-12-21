/**
 * A date and a time as one value.
 *
 * `YYYY-MM-DDTHH:mm`: **a wall-clock reading, with no zone and no offset**. It
 * is the day a person chose and the time on their clock, which is what a
 * picker can honestly return; which zone that clock is in is the product's
 * decision (`defaultTimeZone`), and turning it into an instant is the adapter's
 * job, in one place. Storing an offset here would claim the control knew one.
 *
 * Split out of `datetime-input.tsx` so the half that can be silently wrong has
 * a shape a test can hold without a browser.
 */
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export interface DateTimeParts {
  day: string | null;
  time: string | null;
}

/** A stored value as its two halves. A seconds part, a zone or a `Z` is cut away; a bad half is none. */
export function splitDateTime(value: string | null | undefined): DateTimeParts {
  if (typeof value !== "string") return { day: null, time: null };
  const [day, clock] = value.trim().split(/[T ]/);
  const time = clock?.slice(0, 5);
  return {
    day: day && DAY.test(day) ? day : null,
    time: time && TIME.test(time) ? time : null,
  };
}

/** The two halves as one value, or `null` while either is missing. */
export function joinDateTime({ day, time }: DateTimeParts): string | null {
  return day && time ? `${day}T${time}` : null;
}
