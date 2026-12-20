/**
 * Where the carousel is, and how far it has to move to get somewhere else.
 *
 * Split out of `carousel.tsx` for the reason `status-readout-side.ts`,
 * `toolbar-hint.ts` and `aspect-ratio-value.ts` were: jsdom lays nothing out,
 * so a component test cannot ask which slide ended up in view. What it *can*
 * be asked is what these functions do with a set of boxes — which is where the
 * defect would be, because one of them has to know that the inline axis runs
 * the other way in Persian and physical pixels do not.
 *
 * Everything here takes **physical** coordinates, because that is what
 * `getBoundingClientRect` and `scrollBy` both speak. `scrollDelta` is the one
 * place direction enters, and it is the only function in this file that takes
 * an `rtl` flag — deliberately, so there is exactly one line to get wrong
 * rather than one per caller.
 */

/**
 * The inline edges of one box, as `getBoundingClientRect` reports them.
 *
 * Only the two that matter: the block axis never enters this: a carousel that
 * scrolled vertically would be a list.
 */
export interface SlideBox {
  left: number;
  right: number;
}

/**
 * How many pixels of `slide` lie inside `viewport`.
 *
 * Clamped at zero rather than allowed to go negative, because a slide entirely
 * off to one side would otherwise report a large *negative* overlap that sorts
 * differently depending on which side it is off — and "least far away" is not
 * the question being asked.
 */
export function visibleWidth(slide: SlideBox, viewport: SlideBox): number {
  return Math.max(0, Math.min(slide.right, viewport.right) - Math.max(slide.left, viewport.left));
}

/**
 * Which slide the carousel is showing: the one with the most of itself in view.
 *
 * Two properties this has that a "nearest snap point" rule would not:
 *
 * - **It needs no direction.** Overlap is the same number in either writing
 *   direction, so the answer is right in Persian without a branch that has to
 *   be remembered.
 * - **It survives more than one slide in view.** A caller that gives its slides
 *   `basis-1/2` gets the first of the two, because ties go to the lower index —
 *   `>` rather than `>=` — and the lower index is the earlier slide in reading
 *   order in *both* directions, since DOM order is logical order.
 *
 * `-1` when nothing is in view at all, which in practice means there are no
 * slides. The caller decides what to do with that; this function does not
 * invent a zero.
 */
export function activeSlide(slides: readonly SlideBox[], viewport: SlideBox): number {
  let best = -1;
  let mostSeen = 0;

  for (const [index, slide] of slides.entries()) {
    const seen = visibleWidth(slide, viewport);
    if (seen > mostSeen) {
      mostSeen = seen;
      best = index;
    }
  }

  return best;
}

/**
 * The physical pixels to scroll by so `slide` sits at the viewport's
 * **inline-start** edge — which is its left in English and its right in
 * Persian.
 *
 * This is the file's one direction fact, and the reason it is a function
 * rather than a subtraction at the call site. In English the two edges give
 * the same answer whenever every slide is the same width, which is the case
 * anybody testing by eye will look at first; they diverge the moment a slide
 * is narrower than the others, and the wrong one then leaves the carousel
 * resting between two snap points.
 *
 * Relative, not absolute: `scrollBy` takes a displacement and needs no view of
 * `scrollLeft`, whose sign in a right-to-left scroller has three historical
 * conventions and is the single most reliable way to get this wrong.
 */
export function scrollDelta(slide: SlideBox, viewport: SlideBox, rtl: boolean): number {
  return rtl ? slide.right - viewport.right : slide.left - viewport.left;
}

/**
 * One step from `current`, clamped inside the deck.
 *
 * **There is no loop, and the clamp is how that is said.** A carousel that
 * wraps makes "3 of 5" a claim about position that is not true, and takes away
 * the only signal that you have reached the end of what there is.
 *
 * The clamp is also what the arrows read to decide whether they are disabled:
 * `stepIndex(current, -1, count) === current` *is* the definition of "there is
 * nothing behind this". Asking the same function means a button cannot be
 * enabled for a step that will not happen — the two used to be separate
 * expressions in the source this came from, which is how a control ends up
 * live and inert at the same time.
 *
 * `-1` for an empty deck, matching `activeSlide`: no slides, no index.
 */
export function stepIndex(current: number, step: number, count: number): number {
  if (count <= 0) return -1;
  return Math.min(count - 1, Math.max(0, current + step));
}
