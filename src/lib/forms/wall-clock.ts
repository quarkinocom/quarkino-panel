import { defaultTimeZone } from "../../i18n/config.ts";
import { formatIsoTime, isoDayIn } from "../format.ts";

/**
 * Between the instant a server stores and the clock an operator reads.
 *
 * A date-time control holds `YYYY-MM-DDTHH:mm` with no zone. The panel draws
 * every instant in `defaultTimeZone`, so a field has to read and write in the
 * same one, or the time beside the field and the time inside it disagree.
 */
const ZONED = /(?:Z|[+-]\d{2}:?\d{2})$/i;
const WALL = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/;

/** A server's date-time as the clock reads in the zone. One with no offset is already that. */
export function toWallClock(raw: unknown, timeZone = defaultTimeZone): string | null {
  if (typeof raw !== "string") return null;
  const text = raw.trim();
  const wall = WALL.exec(text);
  if (!wall) return null;
  if (!ZONED.test(text)) return `${wall[1]}T${wall[2]}`;
  const instant = new Date(text);
  if (Number.isNaN(instant.getTime())) return null;
  return `${isoDayIn(instant, timeZone)}T${formatIsoTime(instant, timeZone)}`;
}

/** The clock's reading as an instant, in UTC. `null` for nothing, or half a reading. */
export function toInstant(
  wall: string | null | undefined,
  timeZone = defaultTimeZone,
): string | null {
  const match = WALL.exec(wall ?? "");
  if (!match) return null;
  const asUtc = Date.parse(`${match[1]}T${match[2]}:00Z`);
  if (Number.isNaN(asUtc)) return null;
  // The offset is looked up at the guess and again at the answer, because the
  // two can stand on either side of a change of clocks.
  const offsetAt = (time: number) =>
    Date.parse(`${toWallClock(new Date(time).toISOString(), timeZone)}:00Z`) - time;
  const first = asUtc - offsetAt(asUtc);
  return new Date(asUtc - offsetAt(first)).toISOString();
}
