/**
 * A colour as a form holds it: `#RRGGBB`, upper case, or nothing.
 *
 * Kept as text rather than parsed into channels because that is what a server
 * stores and what an operator types. Three digits are shorthand and are
 * expanded, so `#4af` and `#44AAFF` are one value and a form does not report a
 * change nobody made.
 *
 * Lives beside the registry rather than in a component so a validator, which
 * never mounts, can use the same reading the control does.
 */
const HEX = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;

/** `#RRGGBB`, or `null` for anything that is not a hex colour. */
export function normaliseColor(text: string): string | null {
  const match = HEX.exec(text.trim());
  const digits = match?.[1]?.toUpperCase();
  if (!digits) return null;
  const full = digits.length === 3 ? [...digits].map((digit) => digit + digit).join("") : digits;
  return `#${full}`;
}

/** Whether a string is something `normaliseColor` can read. */
export function isColor(text: string): boolean {
  return normaliseColor(text) !== null;
}

/**
 * What a native colour picker is handed: it refuses everything but a lower-case
 * `#rrggbb`, and an empty field still has to open it on something.
 */
export function pickerColor(text: string): string {
  return (normaliseColor(text) ?? "#000000").toLowerCase();
}
