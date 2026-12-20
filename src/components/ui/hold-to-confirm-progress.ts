/**
 * How far through a press-and-hold we are, as arithmetic rather than as a
 * component.
 *
 * Split out for the reason `editor-direction.ts` and `status-readout-side.ts`
 * were: jsdom lays nothing out and never runs a frame, so arithmetic left
 * inside the component is arithmetic no test can hold. Everything here is a
 * function of two numbers a clock reported, and every way of being wrong below
 * was a real possibility in the source this came from — a clock that goes
 * backwards drew a negative fill, and a stray frame arriving after the release
 * resurrected a hold that had already been let go.
 */

/** How long a hold lasts when the caller does not say. */
export const HOLD_DURATION_MS = 1500;

export interface HoldState {
  /**
   * The reading of the frame clock when the press began, or `null` when
   * nothing is being held.
   *
   * `null` rather than `0`, because `0` is a value `performance.now()` can
   * legitimately report and "not holding" has to be distinguishable from
   * "holding since the very first tick".
   */
  startedAt: number | null;
  /** How much of the hold has elapsed, 0 to 1. */
  progress: number;
}

export const IDLE_HOLD: HoldState = { startedAt: null, progress: 0 };

/** The press landed. */
export function beginHold(now: number): HoldState {
  return { startedAt: now, progress: 0 };
}

/**
 * A frame arrived.
 *
 * Returns the state unchanged when nothing is being held, so a frame that was
 * already queued when the pointer came up cannot restart the hold — the source
 * cancelled its animation frame and then read a stale `startTimeRef` anyway.
 */
export function advanceHold(state: HoldState, now: number, durationMs: number): HoldState {
  if (state.startedAt === null) return state;

  // A hold of no length is complete on arrival rather than a division by zero:
  // `elapsed / 0` is `Infinity`, and `0 / 0` is `NaN`, which compares false
  // against everything and would leave the hold running for ever.
  if (durationMs <= 0) return { startedAt: state.startedAt, progress: 1 };

  // Clamped at both ends. The floor is not defensive: `performance.now()` is
  // monotonic but a caller may pass `Date.now()`, which is not, and a fill of
  // a negative width is a control that looks broken rather than one that looks
  // early.
  const elapsed = Math.max(0, now - state.startedAt);
  return { startedAt: state.startedAt, progress: Math.min(1, elapsed / durationMs) };
}

/**
 * The press ended before it finished, or was taken away — a `pointercancel`
 * from a scroll, focus leaving, the key coming up.
 *
 * A partial hold is discarded rather than kept. Resuming from where it stopped
 * would let somebody complete a destructive action in several small presses,
 * which is exactly the thing the hold exists to make them not do by accident.
 */
export function releaseHold(): HoldState {
  return IDLE_HOLD;
}

/** Whether this state has earned the action. */
export function isComplete(state: HoldState): boolean {
  return state.startedAt !== null && state.progress >= 1;
}
