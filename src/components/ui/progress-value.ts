/**
 * What a `Progress` bar is actually reporting, and the arithmetic behind it.
 *
 * Kept apart from the component for the reason `status-readout-side.ts` and
 * `editor-direction.ts` are: this is the half that can be *wrong* rather than
 * merely ugly, and it is the half a test can hold. jsdom lays nothing out, so
 * a component test cannot ask how wide the fill ended up — but it can ask what
 * these functions decide when handed the numbers, and that is where every
 * mistake worth catching lives.
 *
 * The mistake this file exists for is in both source treatments this was
 * ported from, which each wrote `Math.round(progress)`:
 *
 *   - at 99.6 % the readout says **100 %** while the upload is still running
 *   - at  0.4 % it says **0 %** while the upload is already running
 *
 * An operator watching a long import reads the number, not the pixels. A bar
 * that reaches 100 % and then keeps going is the panel telling them it is
 * finished when it is not, and a bar sitting at 0 % is the panel telling them
 * nothing has started. Both are rounding, and both are avoidable: the ends are
 * exact, and everything between them is nudged inwards.
 */

/** What a bar is reporting, once the numbers have been made sense of. */
export interface ProgressReading {
  /**
   * `null` when there is nothing to report a fraction of — either no `value`
   * was given (the task is running and its length is unknown) or `max` is
   * zero (there is nothing to do at all). The two are told apart by `kind`.
   */
  fraction: number | null;
  kind: ProgressKind;
  /** The clamped value, for `aria-valuenow`. `null` when indeterminate. */
  value: number | null;
  max: number;
}

/**
 * Three genuinely different things a bar can be saying, and `empty` is the one
 * that gets conflated.
 *
 * - `determinate` — a fraction is known.
 * - `indeterminate` — it is running and the fraction is not knowable. ARIA
 *   spells this as `role="progressbar"` with **no** `aria-valuenow`.
 * - `nothing` — `max` is zero: the queue is empty, so there is no progress to
 *   report. "0 of 0 files" is not "0 % of the files", and printing `0 %` for
 *   it is the same error as an empty state that says zero.
 */
export type ProgressKind = "determinate" | "indeterminate" | "nothing";

/**
 * Makes sense of `value` and `max` without trusting either.
 *
 * Both arrive from a server or from a subtraction, so both can be `NaN`,
 * negative, or past the top. A component is the wrong place to find that out.
 */
export function readProgress(value: number | undefined, max: number = 100): ProgressReading {
  // A max that is not a positive number is not a smaller bar, it is a
  // different statement: there is nothing to be part-way through.
  const safeMax = Number.isFinite(max) && max > 0 ? max : 0;

  if (safeMax === 0) return { fraction: null, kind: "nothing", value: null, max: 0 };
  if (value === undefined || !Number.isFinite(value)) {
    return { fraction: null, kind: "indeterminate", value: null, max: safeMax };
  }

  const clamped = Math.min(Math.max(value, 0), safeMax);
  return { fraction: clamped / safeMax, kind: "determinate", value: clamped, max: safeMax };
}

/**
 * The fraction as whole percent, with both ends left exact.
 *
 * `Math.round` is wrong here in both directions, so the ends are special-cased
 * and the middle is squeezed into 1–99: anything above zero shows at least
 * 1 %, anything below the top shows at most 99 %. The reader can then trust
 * the two numbers that mean something — 0 is "not started" and 100 is
 * "finished" — which is the whole reason to print a number beside a bar.
 */
export function progressPercent(fraction: number): number {
  if (fraction <= 0) return 0;
  if (fraction >= 1) return 100;
  return Math.min(99, Math.max(1, Math.round(fraction * 100)));
}

/**
 * How wide to draw the fill, as a percentage of the rail.
 *
 * Not the same number as the readout, and deliberately: the readout rounds to
 * whole percent so a person can read it, the fill keeps two places so the
 * movement stays smooth. Two rather than all of them, because `0.6234 * 100`
 * is `62.339999999999996` in binary floating point and that would go into the
 * `style` attribute verbatim — fourteen digits of noise in the DOM and in
 * every computed-style snapshot, for a difference no display can draw.
 *
 * What it does share with the readout is the floor: a bar that has genuinely
 * started shows a sliver rather than nothing, because "started" and "not
 * started" are the difference an operator is watching for and one pixel is
 * enough to carry it.
 */
export function progressFillPercent(fraction: number): number {
  if (fraction <= 0) return 0;
  if (fraction >= 1) return 100;
  return Math.max(1.5, Math.round(fraction * 10_000) / 100);
}
