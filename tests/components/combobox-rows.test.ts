/**
 * The arrow ring, once the list is not only options.
 *
 * `Combobox` publishes its active row through `aria-activedescendant` rather
 * than by moving focus, so "which row is active" is state the component holds
 * and arithmetic decides. Adding a row that acts instead of choosing — block
 * 50's "New organization" — turned that ring from "the enabled options" into
 * "the enabled options and possibly one more thing that is not one of them",
 * and every off-by-one in it is silent: the wrong row highlights, Enter takes
 * it, and nothing throws.
 *
 * jsdom lays nothing out and a component test cannot see an index, so this is
 * the half that gets asserted directly.
 */
import assert from "node:assert/strict";
import test from "node:test";

import {
  defaultRow,
  navigableRows,
  rowAfter,
  sameRow,
  scrollTopFor,
  type RowRef,
} from "../../src/components/ui/combobox-rows.ts";

const option = (value: string): RowRef => ({ kind: "option", value });
const ACTION: RowRef = { kind: "action" };

test("the ring is the options, in the order they are drawn", () => {
  assert.deepEqual(navigableRows(["a", "b", "c"], false), [option("a"), option("b"), option("c")]);
});

test("the action goes last, so the first option is still what opens active", () => {
  assert.deepEqual(navigableRows(["a", "b"], true), [option("a"), option("b"), ACTION]);
  assert.deepEqual(defaultRow(navigableRows(["a", "b"], true)), option("a"));
});

test("with nothing matching, the action is the only row and is the active one", () => {
  // The case the row exists for: type a name that is not in the list, press
  // Enter, create it. Leaving nothing active here would make Enter do nothing
  // at the one moment the action is the only thing on offer.
  const rows = navigableRows([], true);
  assert.deepEqual(rows, [ACTION]);
  assert.deepEqual(defaultRow(rows), ACTION);
});

test("with nothing matching and no action, nothing is active and Enter is free", () => {
  // `combobox.tsx` only swallows Enter when a row is active, so this is what
  // lets Enter still submit the form from a combobox showing no results.
  assert.equal(defaultRow(navigableRows([], false)), null);
});

test("down walks the options and then reaches the action", () => {
  const rows = navigableRows(["a", "b"], true);
  assert.deepEqual(rowAfter(rows, option("a"), 1), option("b"));
  assert.deepEqual(rowAfter(rows, option("b"), 1), ACTION);
});

test("down wraps off the action back to the first option", () => {
  const rows = navigableRows(["a", "b"], true);
  assert.deepEqual(rowAfter(rows, ACTION, 1), option("a"));
});

test("up wraps off the first option onto the action, not onto the last option", () => {
  // The one an off-by-one gets wrong in the direction nobody checks: ArrowUp
  // from the top of a list with an action has to land on the action, because
  // the action is the last row.
  const rows = navigableRows(["a", "b"], true);
  assert.deepEqual(rowAfter(rows, option("a"), -1), ACTION);
  assert.deepEqual(rowAfter(navigableRows(["a", "b"], false), option("a"), -1), option("b"));
});

test("up from nothing starts at the bottom, down from nothing starts at the top", () => {
  // What an operator pressing ArrowUp on a field with no active row means, and
  // the reason this is not simply "index 0".
  const rows = navigableRows(["a", "b"], true);
  assert.deepEqual(rowAfter(rows, null, -1), ACTION);
  assert.deepEqual(rowAfter(rows, null, 1), option("a"));
});

test("a row that filtering removed is treated as no row at all", () => {
  // Every keystroke can drop the active option out of the list. The ring is
  // rebuilt from what survived, so a stale ref must not resolve to an index.
  const rows = navigableRows(["a", "b"], false);
  assert.deepEqual(rowAfter(rows, option("gone"), 1), option("a"));
});

test("an empty ring moves nowhere rather than to index zero of nothing", () => {
  assert.equal(rowAfter([], null, 1), null);
  assert.equal(rowAfter([], option("a"), -1), null);
});

test("a delta larger than the ring still lands inside it, in both directions", () => {
  // `%` on a negative number is negative in JS, which is the arithmetic this
  // module exists to have a test for.
  const rows = navigableRows(["a", "b", "c"], false);
  assert.deepEqual(rowAfter(rows, option("a"), -4), option("c"));
  assert.deepEqual(rowAfter(rows, option("a"), 4), option("b"));
});

test("two refs name the same row only when they are the same row", () => {
  assert.equal(sameRow(option("a"), option("a")), true);
  assert.equal(sameRow(option("a"), option("b")), false);
  assert.equal(sameRow(ACTION, ACTION), true);
  // An option whose value is the word "action" is still an option. This is the
  // reason the ring is a union rather than a sentinel string in the value
  // space: options come from a server, so there is no string no option can
  // ever carry — only strings nobody has sent yet.
  assert.equal(sameRow(option("action"), ACTION), false);
  assert.equal(sameRow(null, null), false);
  assert.equal(sameRow(ACTION, null), false);
});

/**
 * And where the list has to move for the active row to be visible.
 *
 * The list is 200 tall and sits at 100..300 in the viewport, which is what
 * `getBoundingClientRect` would report for a popover panel somewhere down the
 * page. A row's extent is in the same frame, so the arithmetic never has to
 * know where the panel is.
 */
const LIST = { start: 100, end: 300 };

test("a row already inside the list does not move it", () => {
  assert.equal(scrollTopFor(LIST, { start: 140, end: 172 }, 0), 0);
  // Flush against either edge is inside, not outside. Scrolling here would
  // nudge the list on every arrow press for no reason.
  assert.equal(scrollTopFor(LIST, { start: 100, end: 132 }, 40), 40);
  assert.equal(scrollTopFor(LIST, { start: 268, end: 300 }, 40), 40);
});

test("a row below the list scrolls down by exactly the overhang", () => {
  // The one that was broken: twelve rows into a long list, the highlight is
  // past the bottom edge and `scrollTop` never moved.
  assert.equal(scrollTopFor(LIST, { start: 290, end: 322 }, 0), 22);
});

test("a row above the list scrolls back up by exactly the shortfall", () => {
  assert.equal(scrollTopFor(LIST, { start: 76, end: 108 }, 40), 16);
});

test("a row taller than the list aligns its top rather than its bottom", () => {
  // A wrapped Persian label three lines deep in a short panel. Aligning the
  // bottom would park the reader in the middle of the sentence.
  assert.equal(scrollTopFor(LIST, { start: 60, end: 400 }, 100), 60);
});

test("scrolling is vertical only, so it is the same in both directions", () => {
  // Nothing here reads a direction, and that is the assertion: an RTL list
  // scrolls down like any other. A mirrored version of this arithmetic is a
  // bug waiting for a Persian operator to find it.
  assert.equal(scrollTopFor(LIST, { start: 310, end: 342 }, 5), 47);
});
