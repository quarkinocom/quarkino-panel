/**
 * Where the divider goes, and which way it moves.
 *
 * Its own module because this is the whole of what can be **wrong**: a sign,
 * two clamps and a rounding. jsdom lays nothing out, so arithmetic left inside
 * a component is arithmetic no test can hold — `editor-direction.ts`,
 * `status-readout-side.ts`, `sheet-dismiss.ts` and `logical-side.ts` are all
 * here for the same reason, and `sheet-dismiss` is here for *exactly* this one:
 * getting a direction's sign backwards leaves something that works in English
 * and is silently immovable, or backwards, in Persian.
 *
 * Everything is a **fraction of the container**, never a pixel. A pixel split
 * is a split that stops meaning the same thing when the window is resized, and
 * a minimum in pixels is a minimum that swallows the whole pane on a narrow
 * viewport.
 */

/** The fraction of the container the **first** pane takes, 0–1. */
export type SplitFraction = number;

export interface SplitBounds {
  /** The container's length along the split's axis, in pixels. */
  length: number;
  /** The smallest the first pane may be, as a fraction. */
  min: SplitFraction;
  /** The largest the first pane may be, as a fraction. */
  max: SplitFraction;
}

/**
 * Keep a fraction inside its bounds, and inside 0–1 whatever the bounds say.
 *
 * The outer clamp is not paranoia: `min` and `max` come from a caller, and a
 * caller that asks for a minimum of 0.8 and a maximum of 0.6 should get a
 * usable split rather than a divider that jumps.
 */
export function clampFraction(fraction: SplitFraction, bounds: SplitBounds): SplitFraction {
  const min = Math.min(Math.max(bounds.min, 0), 1);
  const max = Math.min(Math.max(bounds.max, min), 1);
  return Math.min(Math.max(fraction, min), max);
}

/**
 * A pointer that moved `deltaPx` along the axis, as a new fraction.
 *
 * **`rtl` inverts it, and that is the only thing in this file that is about
 * direction.** In a right-to-left layout the first pane is on the *right*, so a
 * pointer travelling left (a negative delta in client coordinates) makes it
 * bigger. `react-resizable-panels` has no test for this anywhere in its bundle,
 * which is why this module exists rather than that package.
 *
 * Vertical splits do not mirror: `rtl` reverses the inline axis and a vertical
 * split runs down the block axis, where top is top in every writing direction.
 */
export function fractionAfterDrag(
  start: SplitFraction,
  deltaPx: number,
  bounds: SplitBounds,
  options: { rtl?: boolean; vertical?: boolean } = {},
): SplitFraction {
  if (bounds.length <= 0) return clampFraction(start, bounds);
  const mirrored = Boolean(options.rtl) && !options.vertical;
  const travelled = (mirrored ? -deltaPx : deltaPx) / bounds.length;
  return clampFraction(start + travelled, bounds);
}

/**
 * One press of an arrow key, in **logical** terms.
 *
 * The caller says *toward the start* or *toward the end* and this file never
 * learns which physical key that was — the component maps the key, because
 * which arrow is "toward the start" is a fact about the writing direction and
 * belongs beside the `dir` that settles it.
 */
export function fractionAfterStep(
  current: SplitFraction,
  toward: "start" | "end",
  bounds: SplitBounds,
  step = 0.05,
): SplitFraction {
  return clampFraction(current + (toward === "end" ? step : -step), bounds);
}

/**
 * What `aria-valuenow` says.
 *
 * A whole percent, because a separator's value is read aloud and "sixty-four
 * point three seven percent" is not a fact anybody needed. Rounded here rather
 * than at the call site so the announced number and the drawn width cannot
 * drift apart.
 */
export function percentOf(fraction: SplitFraction): number {
  return Math.round(fraction * 100);
}
