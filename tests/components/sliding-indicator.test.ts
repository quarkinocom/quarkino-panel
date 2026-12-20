import assert from "node:assert/strict";
import test from "node:test";

import { indicatorBox, type ContainerFrame } from "../../src/components/ui/sliding-indicator.ts";

/**
 * The geometry `ToggleGroup` and `Tabs` share. jsdom lays nothing out,
 * so the arithmetic is held here on rectangles written by hand.
 */

const flat: ContainerFrame = {
  rtl: false,
  scrollLeft: 0,
  scrollTop: 0,
  borderInlineStart: 0,
  borderBlockStart: 0,
};
const rect = (left: number, top: number, width: number, height: number) => ({
  left,
  top,
  width,
  height,
  right: left + width,
});

const container = rect(100, 50, 400, 40);
const item = rect(180, 54, 60, 32);

test("left to right, the offset is from the left edge", () => {
  assert.deepEqual(indicatorBox(container, item, flat), {
    inlineStart: 80,
    blockStart: 4,
    inlineSize: 60,
    blockSize: 32,
  });
});

test("right to left, the offset is from the right edge, for inset-inline-start", () => {
  assert.equal(indicatorBox(container, item, { ...flat, rtl: true }).inlineStart, 260);
});

test("the container's border is taken off, because an inset starts inside it", () => {
  // The defect this module fixed in ToggleGroup: a 1px tray border put the
  // pill 1px off on both axes.
  const box = indicatorBox(container, item, { ...flat, borderInlineStart: 1, borderBlockStart: 1 });
  assert.equal(box.inlineStart, 79);
  assert.equal(box.blockStart, 3);
});

test("a scrolled list places the box in its content, in either direction", () => {
  // Scrolled 120px towards the end: the item's rectangle has moved back by 120,
  // and its place in the content has not.
  const moved = rect(60, 54, 60, 32);
  assert.equal(indicatorBox(container, moved, { ...flat, scrollLeft: 120 }).inlineStart, 80);
  // Right to left, scrollLeft runs negative and the item moves right.
  const rtlItem = rect(360, 54, 60, 32);
  const rtlMoved = rect(480, 54, 60, 32);
  assert.equal(
    indicatorBox(container, rtlMoved, { ...flat, rtl: true, scrollLeft: -120 }).inlineStart,
    indicatorBox(container, rtlItem, { ...flat, rtl: true }).inlineStart,
  );
});
