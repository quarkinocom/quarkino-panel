/**
 * Whether a sheet's body has content out of view, and on which side of it.
 *
 * The second half of `sheet-dismiss.ts`'s argument, one behaviour along: this
 * is the part of `SheetBody` that can be *wrong* rather than merely ugly, and
 * jsdom lays nothing out — a component test cannot ask how tall a panel ended
 * up, but it can ask what this decides when handed the three numbers a
 * scrolling element reports.
 *
 * **The mistake it exists to prevent is a comparison, not a sign.** Everybody
 * writes `scrollTop + clientHeight >= scrollHeight` for "scrolled to the
 * bottom", and every one of those is wrong on a real display: all three are
 * fractional. A body 1231.5px tall inside 591.33px of viewport, scrolled all
 * the way down, reports `scrollTop` 640.17 and the sum lands a few hundredths
 * short — so the panel says *there is more below* for ever and the line
 * marking it never goes away. It is the kind of defect that is invisible at
 * one zoom level, on one monitor, in one browser.
 */

/** The three numbers a scrolling element reports about itself. */
export interface ScrollMetrics {
  scrollTop: number;
  scrollHeight: number;
  clientHeight: number;
}

/**
 * Which side of the visible region has content the reader cannot see.
 *
 * `before` and `after` rather than `above` and `below`, because they are the
 * block axis's own names for its two ends — and because a name that says
 * *above* is a name somebody will one day reuse for an inline axis, where it
 * would be wrong in Persian. Nothing here mirrors: the block axis runs the
 * same way in both directions, which is exactly why `sheetDismissSign` takes
 * an `rtl` flag and this does not.
 */
export interface ScrollOverflow {
  before: boolean;
  after: boolean;
}

/**
 * The one shared "nothing is hidden" answer.
 *
 * A frozen constant rather than a fresh object, so `SheetBody` can compare the
 * previous state against the next one by identity and skip the render. A new
 * `{ before: false, after: false }` per measurement is a new object every
 * scroll event, and a `setState` on every scroll event of a panel that also
 * re-measures on render is the shape an infinite loop takes here.
 */
export const NO_OVERFLOW: ScrollOverflow = Object.freeze({ before: false, after: false });

/**
 * How many pixels of hidden content count as none.
 *
 * One device pixel. Below that the difference is sub-pixel rounding rather
 * than content: a border, a half-pixel line height, a browser that reports
 * `scrollHeight` as a rounded integer and `clientHeight` as a fraction.
 *
 * It is also what makes the divider **monotone**, which is the property that
 * stops this oscillating. Drawing a line shrinks the padding box it is drawn
 * on by 1px — `box-sizing: border-box`, and the body's outer height is fixed
 * by `flex-1` — so a border can only ever *increase* the amount hidden, never
 * decrease it. A predicate that adds a border when there is more than a pixel
 * hidden therefore cannot un-add it by adding it, and the render loop the
 * naive version has does not exist. The reverse transition needs the content
 * to change, which is a render either way.
 */
export const OVERFLOW_EPSILON = 1;

/**
 * What is hidden, from what a scrolling element reports.
 *
 * Guards the unmeasured case first and returns the shared constant for it. A
 * body that has not been laid out yet reports zeros, and zeros through the
 * arithmetic below would answer "nothing is hidden" anyway — but they would
 * answer it with a *fresh object*, on the first render of every sheet, which
 * is the identity check above being spent for nothing.
 *
 * Overscroll needs no clamp and deliberately has none. A rubber-banded
 * `scrollTop` goes negative at the top and past the maximum at the bottom, and
 * both fall out correctly: negative is not greater than the epsilon, and past
 * the maximum makes `hidden - scrollTop` negative, which is not either.
 */
export function scrollOverflow(metrics: ScrollMetrics): ScrollOverflow {
  const { scrollTop, scrollHeight, clientHeight } = metrics;

  if (
    !Number.isFinite(scrollTop) ||
    !Number.isFinite(scrollHeight) ||
    !Number.isFinite(clientHeight) ||
    clientHeight <= 0
  ) {
    return NO_OVERFLOW;
  }

  const hidden = scrollHeight - clientHeight;
  if (hidden <= OVERFLOW_EPSILON) return NO_OVERFLOW;

  const before = scrollTop > OVERFLOW_EPSILON;
  const after = hidden - scrollTop > OVERFLOW_EPSILON;
  if (!before && !after) return NO_OVERFLOW;

  return { before, after };
}

/** Whether two readings say the same thing, so a render can be skipped. */
export function sameOverflow(a: ScrollOverflow, b: ScrollOverflow): boolean {
  return a.before === b.before && a.after === b.after;
}
