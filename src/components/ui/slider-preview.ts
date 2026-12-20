/**
 * Where a press on a slider's track would land, and how much of the rail that
 * would repaint.
 *
 * Split out of `slider.tsx` for the reason `progress-value.ts`,
 * `sheet-dismiss.ts` and the rest were: jsdom lays nothing out, so a component
 * test cannot be asked how wide a band came out — but it can be asked what a
 * pointer 40 % along a right-to-left track resolves to, which is where every
 * mistake worth catching is.
 *
 * ## This is a prediction of what Radix will do, and that is the whole point
 *
 * The band is not decoration with an approximate position. It claims *if you
 * press here, the fill will end here*, and a claim that is a step out is worse
 * than no claim at all. So every function below mirrors a specific piece of
 * `@radix-ui/react-slider` rather than being written afresh:
 *
 * | here | Radix |
 * |---|---|
 * | {@link valueAtPointer} | `getValueFromPointer` — `linearScale([0, width], ltr ? [min, max] : [max, min])` over `clientX - rect.left` |
 * | {@link snapToStep} | `updateValues` — `roundValue(Math.round((v - min) / step) * step + min, decimalCount)`, then clamped |
 * | {@link decimalCount} | `getDecimalCount`, exponent form included |
 * | {@link nearestValueIndex} | `getClosestValueIndex` — smallest absolute distance, **first** index on a tie |
 *
 * If Radix's arithmetic ever moves, `tests/components/slider-preview.test.ts`
 * is where the divergence should be argued rather than discovered by somebody
 * watching a band stop one step short of where their click went.
 *
 * ## The direction fact, which is the one that cannot be seen in English
 *
 * A pointer position is physical. `clientX` grows to the right whatever the
 * writing direction, and so does a `DOMRect`. The *value* at that position does
 * not: Radix anchors the minimum to the right under `dir="rtl"`, so the same
 * pixel means `max` in Persian and `min` in English. Every block this was
 * ported from computed `(clientX - rect.left) / width` and mapped it straight
 * onto `[min, max]`, which draws the band growing away from the thumb in
 * Persian — mirror-image wrong, silent, and invisible in any screenshot taken
 * in English.
 *
 * `rtl` is a parameter rather than something measured here, and the caller
 * takes it from `useDirection()` — the identical call Radix's own root makes,
 * so the two cannot answer differently.
 *
 * ## What a band is measured in
 *
 * Percentages of the track, from the **minimum** end — never from the left. The
 * component turns one into `inset-inline-start`, and the element it sets that on
 * is inside the root Radix stamped its own `dir` on, so CSS resolves "start" to
 * whichever end Radix decided the minimum is. Nothing downstream has to know the
 * direction a second time.
 */

/** The rail a caller declares. Radix's own defaults, restated. */
export interface SliderBounds {
  min: number;
  max: number;
  step: number;
}

/**
 * The track as a browser reports it: physical inline offset and physical size.
 *
 * Taken from the **root**, not the rail, because that is the element Radix
 * measures in `getValueFromPointer`. The two coincide today — the rail is
 * `w-full grow` inside a root with no inline padding — and reading the same
 * element as Radix means they cannot stop coinciding without both moving.
 */
export interface SliderTrackBox {
  /** `getBoundingClientRect().left`. */
  start: number;
  /** `getBoundingClientRect().width`. */
  size: number;
}

/**
 * A stretch of rail, as percentages of the track measured from the minimum end.
 *
 * Percentages rather than fractions, and computed by Radix's own
 * `convertValueToPercentage` expression — `(100 / (max - min)) * (value - min)`
 * — rather than by dividing and multiplying by a hundred afterwards. The two
 * are the same number in arithmetic and not always the same `double`, and the
 * band's far edge is supposed to meet `Range`'s edge exactly when the two
 * coincide. Sharing the expression is what makes that true rather than nearly
 * true.
 */
export interface SliderPreviewBand {
  /** Distance from the minimum end to the band's near edge, `0`–`100`. */
  start: number;
  /** How much of the track the band covers, `0`–`100`. */
  size: number;
  /**
   * Where the *pointer's* value sits, `0`–`100` from the minimum end.
   *
   * A third number rather than `start + size`, because those two are ordered by
   * position and this one is not: a press that would **lower** the value puts
   * the target at `start` and the thumb at `start + size`. Found by opening the
   * page — in Persian, where the two ends are swapped again, a marker drawn at
   * `start + size` sat exactly on the knob it was supposed to be predicting
   * away from, which is a marker that says nothing while looking like it says
   * something.
   */
  edge: number;
}

/**
 * How many decimal places a step implies — Radix's `getDecimalCount`, including
 * the exponent branch.
 *
 * It exists so that a step of `0.1` produces `0.30000000000000004`-free values.
 * Without it the band's edge and the value a press actually sets are the same
 * number to fifteen places and different strings, and the readout beside the
 * rail is where anybody would notice.
 */
export function decimalCount(step: number): number {
  if (!Number.isFinite(step)) return 0;
  const text = String(step);
  if (text.includes("e")) {
    // `split` always returns at least one part, so the default is never taken.
    const [coefficient = "", exponent] = text.split("e");
    const decimals = coefficient.split(".")[1] ?? "";
    return Math.max(0, decimals.length - Number(exponent));
  }
  return text.split(".")[1]?.length ?? 0;
}

/** `Math.min(max, Math.max(min, value))`, with the bounds in the order they are declared. */
function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * The nearest legal value to `value` — snapped to the step and held inside the
 * bounds.
 *
 * A step that is not a positive finite number snaps nothing rather than
 * dividing by zero and returning `NaN`. Radix would produce the `NaN`; a band
 * whose edge is `NaN%` is an element the browser drops silently, which is the
 * failure `sparkline-path.ts` records for the same class of input.
 */
export function snapToStep(value: number, { min, max, step }: SliderBounds): number {
  if (!Number.isFinite(value) || !Number.isFinite(min) || !Number.isFinite(max)) return min;
  if (!Number.isFinite(step) || step <= 0) return clamp(value, min, max);
  // Radix's `updateValues`, in its own order: snap, then round to the step's
  // own precision, then clamp. Reordering the three is what turns 0.1 into
  // 0.30000000000000004 — the rounding has to see the sum, not the parts.
  const snapped = Math.round((value - min) / step) * step + min;
  const rounder = 10 ** decimalCount(step);
  return clamp(Math.round(snapped * rounder) / rounder, min, max);
}

/**
 * The value a press at this physical position would set, or `null` where the
 * question has no answer.
 *
 * `null` rather than a guess for a track of no width — which is what a cell
 * that has not been laid out yet reports, and every `display: none` ancestor
 * for ever. Mapping a pointer onto a zero-width rail gives `min` for every
 * position, which is a band that jumps to the start of the rail the moment the
 * mouse enters it.
 */
export function valueAtPointer(
  pointer: number,
  track: SliderTrackBox,
  bounds: SliderBounds,
  rtl: boolean,
): number | null {
  const { min, max } = bounds;
  if (!Number.isFinite(pointer) || !Number.isFinite(track.start)) return null;
  if (!Number.isFinite(track.size) || track.size <= 0) return null;
  if (!Number.isFinite(min) || !Number.isFinite(max) || min === max) return null;

  const travelled = clamp(pointer - track.start, 0, track.size) / track.size;
  // The direction fact, and the only line in this file that reads `rtl`.
  const raw = rtl ? max - travelled * (max - min) : min + travelled * (max - min);
  return snapToStep(raw, bounds);
}

/**
 * Which of the current values a press would move — Radix's
 * `getClosestValueIndex`.
 *
 * The tie-break is `indexOf` on the smallest distance, so a press exactly
 * between two thumbs moves the **lower-indexed** one. Mirrored rather than
 * chosen: a band that anchors to the other thumb of a tied pair is a band that
 * predicts the wrong half of the range, and the two are only ever a pixel apart
 * on screen, so the disagreement would show as a band that occasionally flips
 * sides under a stationary mouse.
 */
export function nearestValueIndex(values: readonly number[], target: number): number {
  if (values.length <= 1) return 0;
  let index = 0;
  let best = Number.POSITIVE_INFINITY;
  for (const [i, value] of values.entries()) {
    const distance = Math.abs(value - target);
    if (distance < best) {
      best = distance;
      index = i;
    }
  }
  return index;
}

/**
 * Where a value sits along the rail, `0` at the minimum end and `100` at the
 * maximum — Radix's `convertValueToPercentage`, expression included.
 */
export function valuePercent(value: number, { min, max }: SliderBounds): number {
  if (!Number.isFinite(value) || !Number.isFinite(min) || !Number.isFinite(max)) return 0;
  if (min === max) return 0;
  const percentPerStep = 100 / (max - min);
  return clamp(percentPerStep * (value - min), 0, 100);
}

/**
 * The band to paint: from the value that would move, to the value a press would
 * set it to.
 *
 * **One rule, and it is not the one the source blocks used.** They drew a band
 * only where the pointer was *outside* the current range and nothing at all
 * between two thumbs — but Radix moves the nearest thumb whichever side of it
 * you press, so a press between two thumbs does something and those blocks
 * predicted nothing for it. Anchoring to the nearest value instead is correct
 * for one thumb and for two, and needs no special case for either.
 *
 * `null` when the press would change nothing, so the component has one thing to
 * test rather than a zero-width element to paint. Compared exactly rather than
 * within a tolerance: both ends have been through {@link snapToStep}, so equal
 * values are equal numbers and there is no epsilon to pick.
 */
export function previewBand(
  values: readonly number[],
  target: number,
  bounds: SliderBounds,
): SliderPreviewBand | null {
  if (values.length === 0 || !Number.isFinite(target)) return null;
  const anchor = values[nearestValueIndex(values, target)];
  if (anchor === undefined || !Number.isFinite(anchor) || anchor === target) return null;

  const from = valuePercent(Math.min(anchor, target), bounds);
  const to = valuePercent(Math.max(anchor, target), bounds);
  if (to <= from) return null;
  return { start: from, size: to - from, edge: valuePercent(target, bounds) };
}
