/**
 * Which way a `StatusReadout` opens, and the arithmetic behind picking it.
 *
 * Kept apart from the component for the reason `editor-direction.ts` is: this
 * is the half that can be *wrong* rather than merely ugly, and it is the half a
 * test can hold. jsdom lays nothing out, so a component test cannot ask where
 * a panel ended up — but it can ask what these functions decide when handed the
 * measurements, which is where every mistake worth catching lives.
 */

import { OPPOSITE_SIDE, type LogicalSide } from "@/components/ui/logical-side";

/**
 * The four sides, named logically.
 *
 * The source this was ported from took `"top" | "right" | "bottom" | "left"`
 * and wrote those directions into the animation, which is exactly the failure
 * `a11y-rtl` describes: nothing errors, and a Persian panel opens off the wrong
 * edge of its trigger. The names and the translation moved to
 * `logical-side.ts` when `Tooltip` turned out to need the same two things —
 * they are a property of the writing direction, not of this component — and
 * these aliases stay so a reader of `status-readout.tsx` still finds the word
 * the props use.
 */
export type StatusReadoutSide = LogicalSide;

/** `"auto"` measures the room and picks; anything else is a request, not an order. */
export type StatusReadoutSideProp = StatusReadoutSide | "auto";

export type { PhysicalSide } from "@/components/ui/logical-side";
export { physicalSide } from "@/components/ui/logical-side";

/**
 * Preference order when nothing was asked for.
 *
 * Block first: a readout usually sits in a row of things, where there is room
 * above and below and the neighbours are to the sides.
 */
export const READOUT_SIDES: readonly StatusReadoutSide[] = [
  "block-start",
  "block-end",
  "inline-end",
  "inline-start",
];

export { OPPOSITE_SIDE } from "@/components/ui/logical-side";

export type SideMeasurements = Record<StatusReadoutSide, number>;

/**
 * Pick a side from what fits, in logical terms.
 *
 * A named side is honoured if it fits, and otherwise flipped to its opposite
 * before anything else is considered — a caller that said `block-start` and got
 * `inline-end` has been overruled further than it asked for.
 *
 * When nothing fits, the fallback is the side with the largest **surplus**
 * rather than the most room. The two disagree exactly where it matters: a panel
 * needing 94px with 90px above it is nearly right, and one needing 200px with
 * 120px beside it is not, even though 120 is the bigger number. Picking by room
 * alone would open sideways and cut a third of the panel off.
 */
export function chooseSide(
  requested: StatusReadoutSideProp,
  room: SideMeasurements,
  needed: SideMeasurements,
): StatusReadoutSide {
  const fits = (side: StatusReadoutSide) => room[side] >= needed[side];

  if (requested !== "auto") {
    if (fits(requested)) return requested;
    if (fits(OPPOSITE_SIDE[requested])) return OPPOSITE_SIDE[requested];
  }

  const roomiest = READOUT_SIDES.reduce((best, side) =>
    room[side] - needed[side] > room[best] - needed[best] ? side : best,
  );
  return READOUT_SIDES.find(fits) ?? roomiest;
}
