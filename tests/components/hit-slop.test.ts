import assert from "node:assert/strict";
import test from "node:test";

/**
 * The half of the two coarse-pointer targets that can be wrong rather than
 * merely ugly.
 *
 * jsdom lays nothing out, so a component test cannot ask how big the tap target
 * ended up — which is exactly why the number was moved out of the component.
 * Everything worth catching is in the deciding, and the deciding is four lines.
 */
import {
  BADGE_REMOVE_CONTROL_SIZE,
  CHECKBOX_CONTROL_SIZE,
  COARSE_POINTER_TARGET,
  COARSE_TARGET_SEPARATION,
  ROW_SWITCH_COARSE_PADDING,
  ROW_SWITCH_COARSE_PADDING_CLASS,
  SWITCH_COARSE_REACH,
  SWITCH_CONTROL_BLOCK_SIZE,
  hitSlop,
  OVERFLOW_COUNT_SIZE,
  SLIDER_COARSE_PADDING,
  SLIDER_COARSE_TARGET_CLASS,
  SLIDER_TRACK_SIZE,
  SPACING_UNIT,
} from "../../src/components/ui/hit-slop.ts";

test("the drawn control plus its slop reaches the minimum on both sides", () => {
  // The case the component actually renders: a 20px square that has to become
  // a 44px target. Twelve each side, not twenty-four.
  const slop = hitSlop(CHECKBOX_CONTROL_SIZE);
  assert.equal(slop, 12);
  assert.equal(CHECKBOX_CONTROL_SIZE + slop * 2, COARSE_POINTER_TARGET);
});

test("a control already big enough is left alone, never shrunk", () => {
  // The mistake a bare (minimum - size) / 2 makes. A negative slop would pull
  // the target *inside* the control — smaller than the thing you can see.
  assert.equal(hitSlop(COARSE_POINTER_TARGET), 0);
  assert.equal(hitSlop(64), 0);
  assert.equal(hitSlop(45), 0);
});

test("an odd gap rounds up, because half a pixel short is short", () => {
  // 44 - 21 = 23, and 11.5 rounded down would give a 43px target that reads as
  // compliant in a comment and is not.
  assert.equal(hitSlop(21), 12);
  assert.equal(21 + hitSlop(21) * 2 >= COARSE_POINTER_TARGET, true);
  assert.equal(hitSlop(43), 1);
});

test("the minimum is an argument, so a caller measuring something else can say so", () => {
  // 24 is the floor `responsive` allows for a target inline in text. Nothing in
  // this repo passes it today; the point is that the number is not welded in.
  assert.equal(hitSlop(20, 24), 2);
  assert.equal(hitSlop(20, 20), 0);
});

test("a size that is not a number produces no slop rather than NaN", () => {
  // A NaN would reach the style object as `insetInline: NaN` — React drops it
  // silently and the target is quietly the drawn size again.
  assert.equal(hitSlop(Number.NaN), 0);
  assert.equal(hitSlop(Number.POSITIVE_INFINITY), 0);
  assert.equal(hitSlop(20, Number.NaN), 0);
});

test("the slider's row plus its padding reaches the minimum too", () => {
  // The 6px track is the whole of the row's height — the 16px knob is
  // absolutely positioned and contributes nothing — so this is 19 each side,
  // not the checkbox's 12.
  assert.equal(SLIDER_COARSE_PADDING, 19);
  assert.equal(SLIDER_TRACK_SIZE + SLIDER_COARSE_PADDING * 2, COARSE_POINTER_TARGET);
});

/**
 * The number is written twice, and this is why that is safe.
 *
 * Tailwind reads class names out of the source as literal text, so the class
 * cannot be built from `SLIDER_COARSE_PADDING` — a string assembled at runtime
 * produces no CSS at all. What can be done is the other direction: decode the
 * literal back into pixels and hold it against the arithmetic. Change
 * `SLIDER_TRACK_SIZE` and this fails until the class changes with it, which is
 * the failure mode the module exists to prevent.
 */
test("the class the slider applies decodes back to exactly that padding", () => {
  const match = /^pointer-coarse:py-(\d+(?:\.\d+)?)$/.exec(SLIDER_COARSE_TARGET_CLASS);
  assert.ok(match, `unreadable class: ${SLIDER_COARSE_TARGET_CLASS}`);
  assert.equal(Number(match[1]) * SPACING_UNIT, SLIDER_COARSE_PADDING);
});

/**
 * And that the step is one Tailwind can actually emit.
 *
 * `py-1.125` shipped here once and emitted nothing: the spacing scale takes
 * quarter steps, so a value between them compiles, lints, and paints no
 * padding. A gate that only checked the arithmetic would have passed it.
 */
test("the step is a quarter, because Tailwind emits nothing for anything finer", () => {
  const step = SLIDER_COARSE_PADDING / SPACING_UNIT;
  assert.equal((step * 4) % 1, 0, `${step} is not a quarter step`);
});

/**
 * The fourth caller, and the first that is not a form control.
 *
 * `OverflowGroup`'s *+N* is drawn at the height of the avatars it stands beside
 * rather than at a number picked for it, so the arithmetic has to hold against
 * that height and not against a constant somebody typed twice. The button's own
 * class fixes the drawn size, which is what makes this checkable at all.
 */
test("the overflow count reaches the minimum the same way the checkbox does", () => {
  const slop = hitSlop(OVERFLOW_COUNT_SIZE);
  assert.equal(slop, 10);
  assert.equal(OVERFLOW_COUNT_SIZE + slop * 2, COARSE_POINTER_TARGET);
});

test("the badge's remove control reaches the same minimum from a smaller box", () => {
  /*
   * The fifth caller, and the one that draws the smallest control: 16px,
   * because it sits inside a 22px pill and a control taller than the line it
   * is on stops being a chip. Fourteen each side, not twelve — the arithmetic
   * is the same and the constant it is applied to is not, which is the whole
   * reason the drawn size is declared here rather than counted in a class
   * string.
   */
  const slop = hitSlop(BADGE_REMOVE_CONTROL_SIZE);
  assert.equal(slop, 14);
  assert.equal(BADGE_REMOVE_CONTROL_SIZE + slop * 2, COARSE_POINTER_TARGET);
  // And it is smaller than the checkbox's box, so it needs *more* slop. A
  // regression that swapped the two constants would still pass every equality
  // above on its own.
  assert.ok(BADGE_REMOVE_CONTROL_SIZE < CHECKBOX_CONTROL_SIZE);
  assert.ok(slop > hitSlop(CHECKBOX_CONTROL_SIZE));
});

/**
 * The seventh caller, and the first where reaching alone is not enough.
 *
 * A `Switch` is 44 × 24. The inline axis has always cleared the floor and the
 * block axis never has, which is how it survived the earlier sweep — that one
 * counted `Button` primitives, and this is not one.
 */
test("a switch reaches to the floor in the axis that is short of it", () => {
  const reach = hitSlop(SWITCH_CONTROL_BLOCK_SIZE);
  assert.equal(reach, 10);
  assert.equal(SWITCH_CONTROL_BLOCK_SIZE + reach * 2, COARSE_POINTER_TARGET);
  assert.equal(SWITCH_COARSE_REACH, reach);
});

/**
 * And the half reaching cannot give: the gap to the next row's target.
 *
 * At a `DataTable`'s measured 44.5px row pitch a 44px target leaves a quarter
 * of a pixel between one row and the next — targets that tile, in a column
 * where a stray tap *writes*. The padding is what buys `responsive`'s 8px, and
 * the two numbers only agree by being computed from each other.
 */
test("a row of switches is padded until the gap between two targets is the separation", () => {
  assert.equal(ROW_SWITCH_COARSE_PADDING, 4);

  // The row a `DataTable` cell ends up with: the control, this padding on each
  // side, and the cell's own `py-2.5`.
  const CELL_BLOCK_PADDING = 10;
  const rowHeight =
    SWITCH_CONTROL_BLOCK_SIZE + ROW_SWITCH_COARSE_PADDING * 2 + CELL_BLOCK_PADDING * 2;
  const targetHeight = SWITCH_CONTROL_BLOCK_SIZE + SWITCH_COARSE_REACH * 2;

  assert.equal(rowHeight, 52);
  assert.equal(targetHeight, COARSE_POINTER_TARGET);
  // One row's target to the next: whatever the row has that the target does not.
  assert.equal(rowHeight - targetHeight, COARSE_TARGET_SEPARATION);
});

/** `py-1` is 4px, and the class is a literal for the reason above. */
test("the row padding class decodes back to the arithmetic", () => {
  const match = /^pointer-coarse:py-(\d+(?:\.\d+)?)$/.exec(ROW_SWITCH_COARSE_PADDING_CLASS);
  assert.ok(match, `unreadable class: ${ROW_SWITCH_COARSE_PADDING_CLASS}`);
  assert.equal(Number(match[1]) * SPACING_UNIT, ROW_SWITCH_COARSE_PADDING);
  const step = ROW_SWITCH_COARSE_PADDING / SPACING_UNIT;
  assert.equal((step * 4) % 1, 0, `${step} is not a quarter step`);
});
