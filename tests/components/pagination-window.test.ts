import assert from "node:assert/strict";
import test from "node:test";

/**
 * The half of `Pagination` that can be wrong rather than merely ugly.
 *
 * Three claims are worth the file on their own. That **the row keeps its
 * length** once it is windowing — the sources both let it shrink at the ends,
 * which moves the button under the pointer while somebody is paging with it.
 * That **a gap never stands in for a single page**, which is the off-by-one
 * that costs the reader a number and gives them an ellipsis of the same width
 * in return. And that **a typed page number survives being Persian**, which the
 * source's `parseInt` did not: `۱۲` read as `NaN`, the field reset itself, and
 * nothing said why.
 */
import {
  clampPage,
  fitPagination,
  paginationWindow,
  parsePageInput,
  slotCount,
} from "../../src/components/ui/pagination-window.ts";

/** The row as a reader sees it: page numbers, and `null` where a gap is drawn. */
const row = (page: number, pageCount: number, options?: Parameters<typeof paginationWindow>[2]) =>
  paginationWindow(page, pageCount, options).map((slot) =>
    slot.kind === "gap" ? null : slot.page,
  );

/* ---- Clamping ------------------------------------------------------------ */

test("a page outside the list is pulled into it rather than drawn", () => {
  assert.equal(clampPage(0, 10), 1);
  assert.equal(clampPage(-4, 10), 1);
  assert.equal(clampPage(11, 10), 10);
  assert.equal(clampPage(7, 10), 7);
});

test("a page count of nothing is still a list with a page 1", () => {
  // `pageCount(0, 25)` in `list-query.ts` is 1 for the same reason: an empty
  // list is on page 1 of 1, not on page 1 of 0.
  assert.equal(clampPage(1, 0), 1);
  assert.deepEqual(row(1, 0), [1]);
});

test("a page that is not a number at all lands on the first, not on NaN", () => {
  assert.equal(clampPage(Number.NaN, 10), 1);
  assert.equal(clampPage(Number.POSITIVE_INFINITY, 10), 1);
  // A fractional page is a mistake somewhere upstream; truncating is the only
  // answer that produces a page that exists.
  assert.equal(clampPage(3.7, 10), 3);
});

/* ---- The window ---------------------------------------------------------- */

test("a list that fits is drawn whole, with no gaps to get wrong", () => {
  assert.deepEqual(row(1, 1), [1]);
  assert.deepEqual(row(3, 7), [1, 2, 3, 4, 5, 6, 7]);
});

test("the row keeps its length wherever the current page is", () => {
  const slots = slotCount();
  assert.equal(slots, 7);
  for (const page of [1, 2, 3, 4, 5, 24, 46, 47, 48]) {
    assert.equal(
      row(page, 48).length,
      slots,
      `page ${page} of 48 drew ${row(page, 48).length} slots`,
    );
  }
});

test("the ends push the window inwards instead of letting the row shrink", () => {
  assert.deepEqual(row(1, 48), [1, 2, 3, 4, 5, null, 48]);
  assert.deepEqual(row(48, 48), [1, null, 44, 45, 46, 47, 48]);
});

test("the middle carries a gap on each side and the current page between them", () => {
  assert.deepEqual(row(12, 48), [1, null, 11, 12, 13, null, 48]);
});

test("a gap that would hide exactly one page draws the page instead", () => {
  // Page 3 of 8. The leading gap would stand for page 2 alone — the same
  // width, not clickable, and saying less than the number does — so page 2 is
  // drawn and the row still holds its seven slots.
  assert.deepEqual(row(3, 8), [1, 2, 3, 4, 5, null, 8]);
  // And the same at the other end: the trailing gap would hide only page 7.
  assert.deepEqual(row(6, 8), [1, null, 4, 5, 6, 7, 8]);
});

test("more siblings widen the row, and the count still holds", () => {
  assert.equal(slotCount(2, 1), 9);
  assert.deepEqual(row(20, 48, { siblings: 2 }), [1, null, 18, 19, 20, 21, 22, null, 48]);
  assert.equal(row(1, 48, { siblings: 2 }).length, 9);
});

test("more boundaries pin more pages at each end", () => {
  assert.equal(slotCount(1, 2), 9);
  assert.deepEqual(row(20, 48, { boundaries: 2 }), [1, 2, null, 19, 20, 21, null, 47, 48]);
});

test("a current page outside the list still produces a row with a current page in it", () => {
  // The case a stale query makes: a filter narrows 48 pages to 6 while the URL
  // still says page 40. Clamping first is what stops the window centring on a
  // page that does not exist.
  assert.deepEqual(row(40, 6), [1, 2, 3, 4, 5, 6]);
});

test("four thousand pages is seven slots, not four thousand", () => {
  const slots = paginationWindow(2000, 4000);
  assert.equal(slots.length, 7);
  assert.deepEqual(row(2000, 4000), [1, null, 1999, 2000, 2001, null, 4000]);
});

/* ---- A typed page number ------------------------------------------------- */

test("a page typed in Persian digits is the page it says", () => {
  // The whole reason this does not use `parseInt`, which reads `۱۲` as NaN.
  assert.equal(parsePageInput("۱۲", 48), 12);
  assert.equal(parsePageInput("١٢", 48), 12);
  assert.equal(parsePageInput("12", 48), 12);
});

test("a typed page out of range clamps to the end it is nearest", () => {
  // The input announces its own bounds — "Go to page, 1 to 48" — so landing on
  // 48 is the answer the operator was told to expect.
  assert.equal(parsePageInput("999", 48), 48);
  assert.equal(parsePageInput("0", 48), 1);
  assert.equal(parsePageInput("-3", 48), 1);
});

test("something that is not a whole page is refused rather than guessed at", () => {
  assert.equal(parsePageInput("", 48), null);
  assert.equal(parsePageInput("   ", 48), null);
  assert.equal(parsePageInput("abc", 48), null);
  // `parseInt` reads this as 12, so a typo silently becomes a page change.
  assert.equal(parsePageInput("12abc", 48), null);
  // A page is a position, not a measurement. 12.5 is a typo, not page twelve.
  assert.equal(parsePageInput("12.5", 48), null);
});

test("the separators a keyboard puts in a four-figure page are read through", () => {
  assert.equal(parsePageInput("1,200", 4000), 1200);
  assert.equal(parsePageInput("۱٬۲۰۰", 4000), 1200);
});

/** The catalogue's sizes at density 0.85: a 30.6px button, a 3.4px gap, 80.2px of bar. */
const MEASURE = { fixed: 80.2, slot: 30.6, gap: 3.4 };

test("a narrower box gives up siblings first, then the numbers, and never the ends", () => {
  // Seven slots: 80.2 + 7 × 30.6 + 6 × 3.4 = 314.8.
  assert.deepEqual(fitPagination(320, MEASURE, 48), { siblings: 1, readout: false });
  // Five: 1 … 12 … 48 — the first and last are still one press away.
  assert.deepEqual(fitPagination(300, MEASURE, 48), { siblings: 0, readout: false });
  assert.deepEqual(fitPagination(246.8, MEASURE, 48), { siblings: 0, readout: false });
  // Below five slots there is no numbered row worth drawing.
  assert.deepEqual(fitPagination(240, MEASURE, 48), { siblings: 0, readout: true });
});

test("a short list fits whole at its own length, whatever the siblings asked for", () => {
  // Three pages are three slots at any window, so the window is not what is tried.
  assert.deepEqual(fitPagination(200, MEASURE, 3), { siblings: 1, readout: false });
  assert.deepEqual(fitPagination(150, MEASURE, 3), { siblings: 0, readout: true });
});

test("a caller's wider window steps down one sibling at a time", () => {
  // Nine slots at two siblings is 382.2; seven at one is 314.8.
  assert.deepEqual(fitPagination(390, MEASURE, 48, { siblings: 2 }), {
    siblings: 2,
    readout: false,
  });
  assert.deepEqual(fitPagination(350, MEASURE, 48, { siblings: 2 }), {
    siblings: 1,
    readout: false,
  });
});
