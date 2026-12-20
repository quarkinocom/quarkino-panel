/**
 * Where the operator is in a wizard, how far they have got, and where they are
 * allowed to go next.
 *
 * Split out of `stepper.tsx` for the reason `carousel-scroll.ts`,
 * `pagination-window.ts` and `status-readout-side.ts` were: jsdom lays nothing
 * out, and arithmetic left inside a component is arithmetic no test can hold.
 * Everything here is a function of indices, so
 * `tests/components/stepper-reach.test.ts` can feed it every way of being
 * wrong without a browser.
 *
 * **There is no direction fact in this file, and that is deliberate.** All four
 * sources positioned their progress indicator by animating a physical
 * transform — `x: "${index * 100}%"`, `scaleX` off `origin-left` — which is
 * wrong in Persian with no CSS error to show for it, and would have put a
 * `rtl` flag in here beside the rest. The component animates a `layoutId`
 * instead, which measures the boxes the browser actually laid out, so the
 * question never reaches this module.
 */

/** How a step reads once its position and its caller's flags are taken together. */
export type StepperStepState = "done" | "current" | "upcoming" | "invalid";

/**
 * How far forward a person may jump by clicking a marker.
 *
 * `visited` is the default and the only one of the three the sources had no
 * spelling for: all four made every step clickable at all times, which in a
 * form wizard is an invitation to skip the validation of every step in front
 * of you.
 */
export type StepperReach = "visited" | "any" | "none";

/**
 * The index of the step with this id, or `-1`.
 *
 * `-1` rather than a thrown error or a coerced `0`: `Stepper` is driven by the
 * operator, so a `current` that names nothing is a caller whose state has gone
 * out of step with its own list — which happens legitimately while a step is
 * being removed. `StatusSteps` throws on the same input because *its* `current`
 * is the server's answer and a plausible sequence with nothing marked is the
 * failure that ships; here the component decides what to do, and this function
 * does not invent a step.
 */
export function stepAt(steps: readonly { id: string }[], id: string): number {
  return steps.findIndex((step) => step.id === id);
}

/** An index forced inside the list. `-1` for an empty list, matching `stepAt`. */
export function clampStep(index: number, count: number): number {
  if (count <= 0) return -1;
  return Math.min(count - 1, Math.max(0, index));
}

/**
 * The furthest step reached so far, which only ever grows.
 *
 * This is what makes going *back* non-destructive: return to step 1 of 4 with
 * three behind you and steps 2 and 3 still read as done, rather than reverting
 * to untouched the moment you look at something earlier. The sources had no
 * concept of it, because they derived everything from `activeStep` alone.
 */
export function highWater(furthest: number, current: number): number {
  return Math.max(furthest, current);
}

/**
 * The last index a marker may be clicked to.
 *
 * `visited` allows one step *past* the high-water mark rather than stopping at
 * it, and that is the load-bearing choice here: Next moves to `current + 1`,
 * so a limit of `furthest` would leave the marker for the next step inert
 * while the button beside it went there. Two controls that disagree about the
 * same move is how an operator learns not to trust either.
 *
 * `-1` for `none` — nothing is clickable, and the markers are not buttons at
 * all rather than buttons that refuse.
 */
export function reachLimit(furthest: number, reach: StepperReach, count: number): number {
  if (count <= 0) return -1;
  if (reach === "none") return -1;
  if (reach === "any") return count - 1;
  return Math.min(count - 1, highWater(furthest, 0) + 1);
}

/**
 * Whether a marker for this index can be pressed.
 *
 * The current step is never reachable — pressing the step you are on is a
 * no-op dressed as navigation, and a `<button>` that does nothing is worse
 * than a label. Everything behind the limit is, in every mode that has one.
 */
export function isReachable(
  index: number,
  current: number,
  furthest: number,
  reach: StepperReach,
  count: number,
): boolean {
  if (index < 0 || index >= count || index === current) return false;
  return index <= reachLimit(furthest, reach, count);
}

/**
 * How a step reads: done, current, upcoming, or in need of attention.
 *
 * Two rules, and the order between them is the decision:
 *
 * - **`invalid` outranks everything**, including `current`. A step you are
 *   standing on with errors in it is still the step with errors in it, and
 *   drawing it as merely current is how a wizard lets somebody walk away from
 *   a form that will not submit.
 * - **`done` is `index < furthest`, not `index < current`.** Past the
 *   high-water mark rather than past where you happen to be looking, so
 *   stepping back to review does not un-complete the three steps behind you.
 *   Note what this makes true at the frontier: standing *on* the furthest step
 *   is not being past it, so it reads as current and the ones after it as
 *   upcoming, which is the honest reading of "reached, not completed".
 */
export function stepState(
  index: number,
  current: number,
  furthest: number,
  invalid: boolean,
): StepperStepState {
  if (invalid) return "invalid";
  if (index === current) return "current";
  if (index < highWater(furthest, current)) return "done";
  return "upcoming";
}

/**
 * One step forward or back, clamped inside the list.
 *
 * The clamp is also what Back and Next read to decide whether they are
 * disabled: `stepAdvance(current, -1, count) === current` *is* the definition
 * of "there is nothing behind this". Asking the same function means a button
 * cannot be live for a move that will not happen — which in three of the four
 * sources it was, since they disabled Back on `activeStep === 0` and Continue
 * on `activeStep === steps.length - 1` as two separate expressions that
 * happened to agree.
 */
export function stepAdvance(current: number, step: number, count: number): number {
  if (count <= 0) return -1;
  return clampStep(current + step, count);
}
