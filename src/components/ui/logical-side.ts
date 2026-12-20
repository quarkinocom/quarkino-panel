/**
 * The four sides of a box, named logically, and where each one lands.
 *
 * Extracted from `status-readout-side.ts` when a third component needed the
 * same arithmetic, on the argument `hit-slop.ts` already carries: a rule about
 * direction that lives inside one component is a rule the next component
 * re-derives, and the second derivation is where it goes wrong. `StatusReadout`
 * keeps its own module for the part that is genuinely its — which side to open
 * on, given how much room each has — and takes these four names from here.
 *
 * The translation exists because a viewport does not have an inline axis.
 * `inline-start` is the left in English and the right in Persian, and CSS
 * resolves that everywhere except where a measurement is involved: a bounding
 * rectangle is physical whatever the writing direction, and so is every
 * positioning library's `side` prop. Radix mirrors `align` under
 * `DirectionProvider` and does **not** mirror `side`, so a component that hands
 * a physical side straight through opens off the wrong edge of its trigger in
 * Persian — silently, with nothing to fail.
 */

/** The four sides, named the way CSS names them. */
export type LogicalSide = "block-start" | "block-end" | "inline-start" | "inline-end";

/** What a browser, a rectangle and a positioner all speak instead. */
export type PhysicalSide = "top" | "bottom" | "left" | "right";

export const OPPOSITE_SIDE: Record<LogicalSide, LogicalSide> = {
  "block-start": "block-end",
  "block-end": "block-start",
  "inline-start": "inline-end",
  "inline-end": "inline-start",
};

/** Where a logical side lands on a physical screen, given the writing direction. */
export function physicalSide(side: LogicalSide, rtl: boolean): PhysicalSide {
  switch (side) {
    case "block-start":
      return "top";
    case "block-end":
      return "bottom";
    case "inline-start":
      return rtl ? "right" : "left";
    case "inline-end":
      return rtl ? "left" : "right";
  }
}
