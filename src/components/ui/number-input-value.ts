/**
 * Where a stepped number lands: the clamp, the arithmetic, and whether a
 * control at a bound has anywhere left to go.
 *
 * Split out of `number-input.tsx` for the reason `phone-input-value.ts`,
 * `progress-value.ts` and `checkbox-hit-slop.ts` were: this is the half that
 * can be *silently* wrong, and a component is not a shape a test can hold it
 * in. Everything here is a function of numbers, so
 * `tests/components/number-input-value.test.ts` can feed it every way of being
 * wrong without a browser and without a locale.
 *
 * **There is no direction fact here, and none in the component either.** The
 * source treatment laid the decrement, the field and the increment out as
 * three flex siblings, and flex order follows `dir` — so the decrement sits at
 * the inline start in both writing directions with nothing to declare. That is
 * the rare case where the port had nothing to correct.
 *
 * **And no locale fact.** What an operator typed is read by `parseNumber` and
 * what they see is written by `formatNumber`; both already exist in
 * `src/lib/format.ts` and both already know that a Persian keyboard sends
 * ۱۲۳ and ٬ and ٫. A second digit table here would be a second one to get
 * wrong.
 */

/** The bounds and the size of one press. */
export interface NumberStepBounds {
  /** How far one press moves. Must be positive; a zero or negative step is refused. */
  step: number;
  min?: number;
  max?: number;
}

/**
 * A value held inside its bounds.
 *
 * `min` is applied last, so a caller that has handed over a contradictory pair
 * — `min: 10, max: 5` — gets `min`. That is a choice rather than an accident:
 * one of the two has to win, and the floor is the one a server rejects a value
 * for being under.
 */
export function clampNumber(value: number, { min, max }: Omit<NumberStepBounds, "step">): number {
  let held = value;
  if (max !== undefined) held = Math.min(held, max);
  if (min !== undefined) held = Math.max(held, min);
  return held;
}

/**
 * How many digits a number carries after its point.
 *
 * The exponential branch is not defensive padding: `Number(0.0000001)`
 * stringifies as `1e-7`, and reading the places off that string gives **0**,
 * which collapses the scale below to 1 and hands the caller back exactly the
 * float error this function exists to avoid.
 */
export function decimalPlaces(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const text = Math.abs(value).toString();
  const exponent = /e-(\d+)$/i.exec(text);
  if (exponent) {
    const mantissa = text.slice(0, text.indexOf("e"));
    const point = mantissa.indexOf(".");
    return Number(exponent[1]) + (point === -1 ? 0 : mantissa.length - point - 1);
  }
  const point = text.indexOf(".");
  return point === -1 ? 0 : text.length - point - 1;
}

/**
 * One press, in either direction.
 *
 * **Integer arithmetic on a scaled pair, never `value + step`.** In binary
 * floating point `0.1 + 0.2` is `0.30000000000000004`, so three presses of a
 * `step: 0.1` field write a number with seventeen significant digits into a
 * payload — and it survives every check, because it *is* a number. The source
 * treatment stepped by 1 and had not met this yet.
 *
 * **An empty field steps to its first legal value, in either direction.**
 * `min ?? 0`, not `min + step`: a person pressing `+` on an empty quantity
 * whose floor is 1 means "one", and pressing `−` on it cannot mean less than
 * the floor. Both presses therefore land on the same value, which is the only
 * answer that is not a surprise in one of the two directions.
 *
 * The value is **not** snapped to the step grid. A field holding 7 with a step
 * of 5 goes to 12, not to 10: 7 is what the server sent or what the operator
 * typed, and a control that quietly rounds it has edited a value nobody asked
 * it to edit.
 */
export function stepNumber(
  current: number | null,
  direction: 1 | -1,
  { step, min, max }: NumberStepBounds,
): number {
  if (!(step > 0) || !Number.isFinite(step)) {
    throw new Error(`A step must be a positive finite number; got ${step}.`);
  }
  if (current === null || !Number.isFinite(current)) return clampNumber(min ?? 0, { min, max });

  const scale = 10 ** Math.max(decimalPlaces(current), decimalPlaces(step));
  const next = (Math.round(current * scale) + direction * Math.round(step * scale)) / scale;
  return clampNumber(next, { min, max });
}

/**
 * Whether a press in that direction would move anything.
 *
 * Read rather than derived from `stepNumber`, because "the result equals what
 * we started with" is a float comparison and this is what disables a button: a
 * control that flickers between enabled and disabled on the last step is worse
 * than one that is honest about the bound.
 *
 * An empty field can always be stepped — that is what puts the first value in
 * it — unless its own floor and ceiling leave nowhere to land.
 */
export function canStepNumber(
  current: number | null,
  direction: 1 | -1,
  { min, max }: Omit<NumberStepBounds, "step">,
): boolean {
  if (current === null || !Number.isFinite(current)) return true;
  return direction === 1
    ? !(max !== undefined && current >= max)
    : !(min !== undefined && current <= min);
}
