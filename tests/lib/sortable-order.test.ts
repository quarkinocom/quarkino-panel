import assert from "node:assert/strict";
import test from "node:test";

import { moveBy, moveOver, moveTo } from "../../src/lib/sortable/order.ts";

const LIST = ["a", "b", "c", "d"];

test("moving by one place is a move, and the position is 1-based", () => {
  assert.deepEqual(moveBy(LIST, "a", 1), { order: ["b", "a", "c", "d"], position: 2, total: 4 });
  assert.deepEqual(moveBy(LIST, "d", -1), { order: ["a", "b", "d", "c"], position: 3, total: 4 });
});

test("a keyboard move off either end is refused, not clamped", () => {
  // The caller needs the difference between "moved to where it was" and "did
  // not move": one is announced and the other is silence.
  assert.equal(moveBy(LIST, "a", -1), null);
  assert.equal(moveBy(LIST, "d", 1), null);
});

test("an id the list does not hold moves nothing", () => {
  assert.equal(moveBy(LIST, "z", 1), null);
  assert.equal(moveTo(LIST, "z", 0), null);
  assert.equal(moveOver(LIST, "a", "z"), null);
});

test("a drop past the end is a drop at the end, because that is what it meant", () => {
  assert.deepEqual(moveTo(LIST, "a", 99), { order: ["b", "c", "d", "a"], position: 4, total: 4 });
  assert.deepEqual(moveTo(LIST, "d", -5), { order: ["d", "a", "b", "c"], position: 1, total: 4 });
});

test("a drop where the item already is changes nothing and says so", () => {
  assert.equal(moveTo(LIST, "b", 1), null);
  assert.equal(moveOver(LIST, "b", "b"), null);
});

test("dropping over an item lands on that item's place, in both directions", () => {
  // Forwards: the item is removed first, so `c` at index 2 is still index 2.
  assert.deepEqual(moveOver(LIST, "a", "c"), {
    order: ["b", "c", "a", "d"],
    position: 3,
    total: 4,
  });
  // Backwards, where the naive version off-by-ones.
  assert.deepEqual(moveOver(LIST, "d", "b"), {
    order: ["a", "d", "b", "c"],
    position: 2,
    total: 4,
  });
});

test("the list it is handed is never mutated", () => {
  const original = [...LIST];
  moveBy(LIST, "a", 1);
  moveTo(LIST, "a", 3);
  moveOver(LIST, "a", "c");
  assert.deepEqual(LIST, original);
});

test("a one-item list cannot be reordered, and says so rather than throwing", () => {
  assert.equal(moveBy(["only"], "only", 1), null);
  assert.equal(moveBy(["only"], "only", -1), null);
  assert.equal(moveTo(["only"], "only", 0), null);
});
