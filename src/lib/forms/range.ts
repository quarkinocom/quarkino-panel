/**
 * A from/to pair, as a form holds it.
 *
 * Either end may be open: a price "from 10" and one "up to 50" are both
 * ranges, and `null` is the open end, not zero.
 */
export interface NumberRange {
  from: number | null;
  to: number | null;
}

/** An object with `from` and `to`, or a two-item list, as a range. Anything else is open at both ends. */
export function toRange(raw: unknown): NumberRange {
  const number = (entry: unknown) =>
    typeof entry === "number" && Number.isFinite(entry)
      ? entry
      : typeof entry === "string" && entry.trim() !== "" && Number.isFinite(Number(entry))
        ? Number(entry)
        : null;
  if (Array.isArray(raw)) return { from: number(raw[0]), to: number(raw[1]) };
  if (raw && typeof raw === "object") {
    const record = raw as Record<string, unknown>;
    return { from: number(record.from ?? record.min), to: number(record.to ?? record.max) };
  }
  return { from: null, to: null };
}

/** Whether both ends are given and the start is past the end. Equal ends are a range of one. */
export function isRangeReversed(range: NumberRange): boolean {
  return range.from !== null && range.to !== null && range.from > range.to;
}
