/**
 * Which way a `Sheet` is dragged shut, and how far it has to go.
 *
 * Kept apart from the component for the reason `status-readout-side.ts` and
 * `editor-direction.ts` are: this is the half that can be *wrong* rather than
 * merely ugly. jsdom lays nothing out, so a component test cannot ask where a
 * panel ended up — but it can ask what these functions decide when handed the
 * measurements, and every mistake worth catching lives there.
 *
 * The mistake this file exists to prevent is a **sign**. `start` is the
 * physical left in an English panel and the physical right in a Persian one, so
 * a sheet dragged shut by moving it to negative x is dismissible in one locale
 * and immovable in the other — and it would be immovable *silently*, because
 * nothing errors and the panel simply springs back. The source blocks this was
 * ported from wrote `swipeDirection="right"` and had no second locale to be
 * wrong in.
 */
import { hitSlop } from "@/components/ui/hit-slop";

/** The four sides `sheetVariants` draws, named the way the prop names them. */
export type SheetSide = "bottom" | "top" | "start" | "end";

/**
 * The axis the panel travels along.
 *
 * `x` and `y` rather than inline and block, because this answer is handed
 * straight to a drag gesture, which works in physical screen space whatever the
 * writing direction. Translating out of logical space is this module's job and
 * the reason it exists.
 */
export type SheetDragAxis = "x" | "y";

export function sheetDragAxis(side: SheetSide): SheetDragAxis {
  return side === "start" || side === "end" ? "x" : "y";
}

/**
 * `1` when dismissing moves the panel in the **positive** direction of its
 * axis, `-1` when it moves in the negative one.
 *
 * A sheet is dismissed by pushing it back out of the edge it came in from, so
 * the sign is the direction of that edge — down for a `bottom` sheet, up for a
 * `top` one, and for the two logical sides, whichever physical edge the reading
 * direction put them against.
 */
export function sheetDismissSign(side: SheetSide, rtl: boolean): 1 | -1 {
  switch (side) {
    case "bottom":
      // Positive y is down the screen, and down is out.
      return 1;
    case "top":
      return -1;
    case "start":
      // The start edge is the left in English and the right in Persian, so out
      // is negative x in one and positive x in the other.
      return rtl ? 1 : -1;
    case "end":
      return rtl ? -1 : 1;
  }
}

/**
 * How far the panel has to travel before letting go dismisses it: **a quarter
 * of its own extent**, floored and capped.
 *
 * A bare fraction is wrong at both ends of the range. A 120px filter sheet
 * would go at 30px, which is inside the slop of an ordinary tap — one twitch
 * while reaching for a control and the panel is gone, and a sheet is a thing an
 * operator has just spent a gesture opening. A full-height drawer would want
 * 200px, which is most of a thumb's reach on a phone held one-handed.
 *
 * So a floor and a ceiling, and both are ordinary numbers rather than tokens:
 * nothing is drawn at either of them, they are the distance a hand moves.
 */
export const DISMISS_FRACTION = 0.25;
export const DISMISS_MINIMUM = 48;
export const DISMISS_MAXIMUM = 160;

export function sheetDismissDistance(extent: number): number {
  if (!Number.isFinite(extent) || extent <= 0) return DISMISS_MINIMUM;
  return Math.min(Math.max(extent * DISMISS_FRACTION, DISMISS_MINIMUM), DISMISS_MAXIMUM);
}

/**
 * A flick: fast enough that the distance stops mattering.
 *
 * Pixels per second, which is what a pointer gesture reports. 500 is about the
 * speed of a deliberate flick and roughly twice a careful drag — measured
 * against the same gesture in the browser rather than picked, because the two
 * have to be separable or every slow drag ends up dismissing.
 */
export const DISMISS_VELOCITY = 500;

export interface SheetDismissInput {
  side: SheetSide;
  rtl: boolean;
  /** How far the pointer moved on each axis since the drag began. */
  offset: { x: number; y: number };
  /** Pixels per second on each axis at the moment the pointer was released. */
  velocity: { x: number; y: number };
  /** The panel's own size along its drag axis. */
  extent: number;
}

/**
 * Whether letting go here closes the sheet.
 *
 * **The velocity clause only counts when the drag actually went outward**, and
 * that guard is the whole difference between a flick and a snap-back: a hand
 * that pulls the panel *into* the screen and releases is moving fast in a
 * direction that means "no", and a bare speed test reads its magnitude and
 * closes the panel the operator was holding open.
 */
export function sheetDismissed({
  side,
  rtl,
  offset,
  velocity,
  extent,
}: SheetDismissInput): boolean {
  const axis = sheetDragAxis(side);
  const sign = sheetDismissSign(side, rtl);

  // How far, and how fast, in the one direction that means "let it go".
  const travelled = offset[axis] * sign;
  const speed = velocity[axis] * sign;

  if (travelled <= 0) return false;
  if (travelled >= sheetDismissDistance(extent)) return true;
  return speed >= DISMISS_VELOCITY;
}

/**
 * The constraint box that stops the panel being dragged *into* the screen.
 *
 * Only the outward direction is free. Dragging a bottom sheet upward would lift
 * it off the edge it is attached to and show a strip of page underneath, which
 * is not a state the component has — and a rubber-band on the wrong axis reads
 * as a component that came loose.
 *
 * Returned in the physical `top`/`right`/`bottom`/`left` a drag gesture takes.
 * A side that is left out is unconstrained, which is what makes this a half-open
 * box rather than a very large number.
 */
export function sheetDragConstraints(
  side: SheetSide,
  rtl: boolean,
): { top?: number; right?: number; bottom?: number; left?: number } {
  const axis = sheetDragAxis(side);
  const sign = sheetDismissSign(side, rtl);

  if (axis === "y") {
    // Free in the direction of `sign`, pinned at 0 in the other.
    return sign === 1 ? { top: 0 } : { bottom: 0 };
  }
  return sign === 1 ? { left: 0 } : { right: 0 };
}

/**
 * The handle's drawn thickness, in pixels — `h-1` on a block edge and `w-1` on
 * an inline one, which is 4 on this repo's spacing scale.
 *
 * Declared here beside the arithmetic that consumes it, the way
 * `CHECKBOX_CONTROL_SIZE` and `SLIDER_TRACK_SIZE` are, rather than being read
 * back out of a class string — which nothing can do at runtime anyway.
 */
export const SHEET_HANDLE_THICKNESS = 4;

/**
 * What the grab target grows by on each side under a coarse pointer.
 *
 * The third caller of `hit-slop.ts`, and the one with the furthest to go: 4px
 * drawn against a 44px minimum is 20px of padding on each side, where the
 * checkbox needed 12 and the slider 19. A handle is the one control on a sheet
 * that a thumb reaches for *deliberately*, so it is the last one that can
 * afford to be a hairline.
 */
export const SHEET_HANDLE_COARSE_PADDING = hitSlop(SHEET_HANDLE_THICKNESS);

/**
 * And the class that spends it.
 *
 * A literal, and it has to be one: Tailwind reads class names out of the source
 * as text, so a string built from `SHEET_HANDLE_COARSE_PADDING` at runtime
 * produces no CSS at all — the failure `toggle-group.tsx` records for its twelve
 * pairs and `slider.tsx` for its row. So the number is written twice and
 * `tests/components/sheet-dismiss.test.ts` decodes this one back into pixels
 * and holds it against `hitSlop`; change the drawn thickness and the test fails
 * until this changes with it.
 *
 * `p-` on both axes rather than one per orientation, because the thin axis is
 * the one that needs the 44 and the long one is 40 — under the minimum either
 * way. One class that satisfies both beats two that each satisfy half, and the
 * grab strip has nothing beside it to overlap.
 *
 * CSS rather than `useMediaQuery`, for `slider.tsx`'s reason: the hook's server
 * snapshot is `false` for every query, so a JavaScript answer would draw the
 * small target on the first paint and move the panel's content on the second.
 */
export const SHEET_HANDLE_COARSE_CLASS = "pointer-coarse:p-5";
