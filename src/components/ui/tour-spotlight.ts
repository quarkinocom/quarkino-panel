/**
 * Where the tour's spotlight is drawn, and what corner it takes.
 *
 * Split out for the reason `editor-direction` and `status-readout-side` were:
 * jsdom lays nothing out, so arithmetic left inside the component is
 * arithmetic no test can hold — and this arithmetic can be wrong in a way
 * nothing else here would notice.
 *
 * The ring used to be `rounded-control`, a fixed 6px around **whatever** a
 * screen registered as an anchor: a button (6), a card (12), a bar (8). That
 * is that defect in its purest form — a legal role in the wrong place, which
 * `check-radius.mjs` cannot see, because the class is legal wherever it
 * appears.
 */

/** How far outside the target the ring is drawn, on every side. */
export const SPOTLIGHT_INSET = 4;

export interface SpotlightTarget {
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface SpotlightFrame {
  top: number;
  left: number;
  width: number;
  height: number;
  /** `undefined` where the target has no corner, so a square stays square. */
  borderRadius: number | undefined;
}

/**
 * The concentric rule, one layer out.
 *
 * A row *inside* a surface takes `surface − padding`; a ring *outside* a box
 * takes `radius + offset`, for the same reason — two curves stay parallel only
 * if the outer one is the inner one plus the distance between them. At 12px
 * and an inset of 4 the ring is 16, and a target with no corner gets a ring
 * with none: a rounded ring around a square box is the same mismatch pointing
 * the other way.
 */
export function spotlightFrame(target: SpotlightTarget, radius: number): SpotlightFrame {
  return {
    top: target.top - SPOTLIGHT_INSET,
    left: target.left - SPOTLIGHT_INSET,
    width: target.width + SPOTLIGHT_INSET * 2,
    height: target.height + SPOTLIGHT_INSET * 2,
    // A negative or nonsense radius is treated as none rather than clamped to
    // something plausible: the browser gave it to us, and inventing a corner
    // for a target that reported an impossible one hides the fault.
    borderRadius: radius > 0 ? radius + SPOTLIGHT_INSET : undefined,
  };
}
