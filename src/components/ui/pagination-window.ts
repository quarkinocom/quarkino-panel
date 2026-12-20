/**
 * Which page numbers a pager draws, and what a typed page number means.
 *
 * Split out of `pagination.tsx` for the reason `status-readout-side.ts`,
 * `breadcrumb-trail.ts` and `aspect-ratio-value.ts` were: jsdom lays nothing
 * out, so arithmetic left inside a component is arithmetic no test can hold —
 * and every mistake worth catching in a pager is in here rather than in the
 * drawing.
 *
 * Two of the three sources this was ported from had no arithmetic at all. The
 * first rendered all five of its pages, because its demo had five; handed the
 * forty-eight of the third it draws forty-eight pills. The second windowed with
 * a `maxVisible = 5` written inline, and its window changes length as the page
 * moves, so the bar it sits in changes width while you use it.
 */

import { parseNumber } from "@/lib/format";

/** One slot in the row: a page you can go to, or the gap where pages were left out. */
export type PaginationSlot =
  { kind: "page"; page: number } | { kind: "gap"; key: "gap-start" | "gap-end" };

export interface PaginationWindowOptions {
  /** Pages either side of the current one. */
  siblings?: number;
  /** Pages pinned at each end, so the first and last are always reachable. */
  boundaries?: number;
}

export const DEFAULT_SIBLINGS = 1;
export const DEFAULT_BOUNDARIES = 1;

/**
 * How many slots the row holds once it is windowing at all.
 *
 * Both ends plus both sibling groups plus the current page plus the two gaps.
 * The number is **constant** above that size, which is the point: a pager whose
 * slot count changes as you page through it changes width under the pointer,
 * and the button you were about to press moves. The sources both did that.
 */
export function slotCount(siblings = DEFAULT_SIBLINGS, boundaries = DEFAULT_BOUNDARIES): number {
  return 2 * boundaries + 2 * siblings + 3;
}

/** Into range, and an integer. A page is a position in a list, not a measurement. */
export function clampPage(page: number, pageCount: number): number {
  const last = Math.max(1, Math.trunc(pageCount) || 1);
  if (!Number.isFinite(page)) return 1;
  return Math.min(Math.max(Math.trunc(page), 1), last);
}

/** `[from, to]`, inclusive, and empty when `to` is below `from`. */
function range(from: number, to: number): PaginationSlot[] {
  if (to < from) return [];
  return Array.from({ length: to - from + 1 }, (_, i) => ({ kind: "page", page: from + i }));
}

/**
 * The row of slots, for a page count that may be four or four thousand.
 *
 * The rule that is easy to get wrong and invisible when wrong: **a gap that
 * would hide exactly one page renders the page instead.** An ellipsis standing
 * in for a single number is strictly worse than the number — it is the same
 * width, it cannot be clicked, and it tells the reader less.
 */
export function paginationWindow(
  page: number,
  pageCount: number,
  { siblings = DEFAULT_SIBLINGS, boundaries = DEFAULT_BOUNDARIES }: PaginationWindowOptions = {},
): PaginationSlot[] {
  const last = Math.max(1, Math.trunc(pageCount) || 1);
  const current = clampPage(page, last);
  const slots = slotCount(siblings, boundaries);

  // Everything fits: no window, no gaps, and no decision to get wrong.
  if (last <= slots) return range(1, last);

  // The sibling block is centred on the current page and then pushed off the
  // ends, so the row keeps its length at page 1 and at page N rather than
  // shrinking into the corner.
  const blockStart = Math.max(
    Math.min(current - siblings, last - boundaries - siblings * 2 - 1),
    boundaries + 2,
  );
  const blockEnd = Math.min(
    Math.max(current + siblings, boundaries + siblings * 2 + 2),
    last - boundaries - 1,
  );

  const leading: PaginationSlot[] =
    blockStart > boundaries + 2
      ? [{ kind: "gap", key: "gap-start" }]
      : // Exactly one page would have been hidden. Draw it.
        range(boundaries + 1, Math.min(boundaries + 1, last - boundaries));

  const trailing: PaginationSlot[] =
    blockEnd < last - boundaries - 1
      ? [{ kind: "gap", key: "gap-end" }]
      : range(Math.max(last - boundaries, boundaries + 1), last - boundaries);

  return [
    ...range(1, boundaries),
    ...leading,
    ...range(blockStart, blockEnd),
    ...trailing,
    ...range(last - boundaries + 1, last),
  ];
}

/**
 * A page number the way an operator typed it, into a page this pager can go to.
 *
 * The source used `parseInt`, which reads `۱۲` as `NaN` — so a Persian operator
 * types a page number, the field silently resets to where it already was, and
 * nothing anywhere says why. `parseNumber` already knows both Persian digit
 * sets, the bidi marks `Intl` inserts and the separators that come with them,
 * and `a11y-rtl` forbids a `.replace()` per call site precisely so that this
 * kind of control cannot quietly grow its own half-right version.
 *
 * Out of range **clamps** rather than refusing: typing 999 into a 48-page list
 * means "the end", and the input announces its own bounds, so landing on 48 is
 * the answer the operator was told to expect. Anything that is not a whole
 * number at all returns `null` — `12.5` is a typo, not page twelve, and a
 * caller has to look at a `null` in a way it does not have to look at a `NaN`.
 */
export function parsePageInput(raw: string, pageCount: number): number | null {
  const value = parseNumber(raw);
  if (value === null || !Number.isInteger(value)) return null;
  return clampPage(value, pageCount);
}

/** What a numbered row measured, in CSS pixels, so a narrower window can be predicted. */
export interface PaginationMeasure {
  /** The bar around the numbers: the arrows, their gaps, the padding and the border. */
  fixed: number;
  /** One page button. */
  slot: number;
  /** The space between two of them. */
  gap: number;
}

/** How the numbered treatments draw in the room they have. */
export interface PaginationFit {
  siblings: number;
  /** Not even the narrowest window fits, so the row is `Page 7 of 12` between the arrows. */
  readout: boolean;
}

/**
 * The widest window that fits on one line, and the readout when none does.
 *
 * Fewer pages either side of the current one is the first thing given up —
 * `‹ 1 2 3 … 12 ›` reads as intended where a seventh page wrapped alone onto a
 * second line read as broken. The ends stay: the first and last pages being
 * one press away is the reason `boundaries` exists. Below that the numbers go
 * and the readout takes their place, which is `compact`, the treatment for a
 * row that cannot honestly hold the numbers. Only then does the row wrap.
 *
 * Every figure is measured rather than assumed, because the sizes move under
 * `--app-density` and grow to the tap target on a coarse pointer.
 */
export function fitPagination(
  available: number,
  measure: PaginationMeasure,
  pageCount: number,
  { siblings = DEFAULT_SIBLINGS, boundaries = DEFAULT_BOUNDARIES }: PaginationWindowOptions = {},
): PaginationFit {
  const last = Math.max(1, Math.trunc(pageCount) || 1);
  for (let s = Math.max(0, siblings); s >= 0; s--) {
    const slots = Math.min(last, slotCount(s, boundaries));
    const width = measure.fixed + slots * measure.slot + Math.max(0, slots - 1) * measure.gap;
    // Half a pixel of slack: both sides are fractional, and a row that fits
    // exactly must not lose a page to rounding.
    if (width <= available + 0.5) return { siblings: s, readout: false };
  }
  return { siblings: 0, readout: true };
}
