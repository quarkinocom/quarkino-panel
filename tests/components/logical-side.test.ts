import assert from "node:assert/strict";
import test from "node:test";

/**
 * The four logical sides, and the one translation that has to be right.
 *
 * Held here rather than inside either component that uses it, for the reason
 * `status-readout-side.test.ts` and `toolbar-hint.test.ts` are held apart from
 * theirs: jsdom lays nothing out, so no component test can be asked which edge
 * a bubble ended up on — but this can be asked what the arithmetic decides,
 * and that is where the mistake lives. A physical side handed straight to a
 * positioner does not error in Persian. It opens off the wrong edge of the
 * trigger and nothing anywhere fails.
 */
import {
  OPPOSITE_SIDE,
  physicalSide,
  type LogicalSide,
} from "../../src/components/ui/logical-side.ts";

const SIDES: LogicalSide[] = ["block-start", "block-end", "inline-start", "inline-end"];

test("a block side is the same edge in both directions", () => {
  assert.equal(physicalSide("block-start", false), "top");
  assert.equal(physicalSide("block-start", true), "top");
  assert.equal(physicalSide("block-end", false), "bottom");
  assert.equal(physicalSide("block-end", true), "bottom");
});

test("an inline side mirrors, and it is the whole point", () => {
  assert.equal(physicalSide("inline-start", false), "left");
  assert.equal(physicalSide("inline-start", true), "right");
  assert.equal(physicalSide("inline-end", false), "right");
  assert.equal(physicalSide("inline-end", true), "left");
});

test("every side lands somewhere, and no two land on the same edge", () => {
  for (const rtl of [false, true]) {
    const landed = SIDES.map((side) => physicalSide(side, rtl));
    assert.equal(new Set(landed).size, 4, `two sides collided under rtl=${rtl}`);
  }
});

/**
 * The property that makes a mirror a mirror, and the axis it does *not* hold on.
 *
 * `toolbar-hint` proves its geometry by reflecting a layout and asking for the
 * same inline answer; this is the same claim in four values, and it is a claim
 * about the inline axis alone. Flipping the direction must be
 * indistinguishable from asking for the opposite side **inline** — if it ever
 * is not, one of the two is reading the axis backwards — and must change
 * nothing at all on the block axis, which is the half a `top`/`bottom` prop
 * gets right by accident and a mirrored one would get wrong.
 */
test("flipping the direction is the same as asking for the opposite inline side", () => {
  for (const side of ["inline-start", "inline-end"] as const) {
    assert.equal(
      physicalSide(side, true),
      physicalSide(OPPOSITE_SIDE[side], false),
      `${side} does not mirror onto its opposite`,
    );
  }
  for (const side of ["block-start", "block-end"] as const) {
    assert.notEqual(
      physicalSide(side, true),
      physicalSide(OPPOSITE_SIDE[side], false),
      `${side} mirrored, and the block axis does not mirror`,
    );
  }
});

test("opposites are opposite both ways round", () => {
  for (const side of SIDES) {
    assert.notEqual(OPPOSITE_SIDE[side], side);
    assert.equal(OPPOSITE_SIDE[OPPOSITE_SIDE[side]], side);
  }
});
