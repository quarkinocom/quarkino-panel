import assert from "node:assert/strict";
import test from "node:test";

/**
 * The half of `StatusReadout` that can be wrong rather than merely ugly.
 *
 * jsdom lays nothing out, so a component test cannot ask where the panel ended
 * up — which is precisely why the arithmetic was split out of the component.
 * The measurements come from the browser; what is done with them is decided
 * here, and every mistake worth catching is in the deciding.
 */
import {
  chooseSide,
  OPPOSITE_SIDE,
  physicalSide,
  READOUT_SIDES,
  type SideMeasurements,
  type StatusReadoutSide,
} from "../../src/components/ui/status-readout-side.ts";

/** Room everywhere, so a test only has to say what is *not* available. */
function measurements(overrides: Partial<SideMeasurements> = {}): SideMeasurements {
  return {
    "block-start": 9999,
    "block-end": 9999,
    "inline-start": 9999,
    "inline-end": 9999,
    ...overrides,
  };
}

const NEEDS = measurements({
  "block-start": 100,
  "block-end": 100,
  "inline-start": 200,
  "inline-end": 200,
});

test("a logical side becomes a different physical side in each direction", () => {
  // The whole reason this function exists. Block never mirrors; inline always
  // does, and a component that got this backwards would look correct in
  // English and open off the wrong edge in Persian — with nothing failing.
  assert.equal(physicalSide("block-start", false), "top");
  assert.equal(physicalSide("block-start", true), "top");
  assert.equal(physicalSide("block-end", false), "bottom");
  assert.equal(physicalSide("block-end", true), "bottom");

  assert.equal(physicalSide("inline-start", false), "left");
  assert.equal(physicalSide("inline-start", true), "right");
  assert.equal(physicalSide("inline-end", false), "right");
  assert.equal(physicalSide("inline-end", true), "left");
});

test("every side mirrors to a different side, and back to itself", () => {
  for (const side of READOUT_SIDES) {
    assert.notEqual(OPPOSITE_SIDE[side], side);
    assert.equal(OPPOSITE_SIDE[OPPOSITE_SIDE[side]], side);
  }
});

test("a side that fits is the side that is used", () => {
  for (const side of READOUT_SIDES) {
    assert.equal(chooseSide(side, measurements(), NEEDS), side);
  }
});

test("a named side that does not fit flips to its opposite before anything else", () => {
  // `block-start` has 40px and needs 100. `inline-end` has room to spare and
  // is earlier in the preference order than `block-end` — and must still not
  // win, because a caller that asked for a vertical panel and got a horizontal
  // one has been overruled further than it asked for.
  const room = measurements({ "block-start": 40 });
  assert.equal(chooseSide("block-start", room, NEEDS), "block-end");
});

test("when neither the named side nor its opposite fits, preference order decides", () => {
  const room = measurements({ "block-start": 40, "block-end": 40 });
  assert.equal(chooseSide("block-start", room, NEEDS), "inline-end");
});

test("auto takes the first side in preference order that fits", () => {
  assert.equal(chooseSide("auto", measurements(), NEEDS), "block-start");
  assert.equal(chooseSide("auto", measurements({ "block-start": 40 }), NEEDS), "block-end");
  assert.equal(
    chooseSide("auto", measurements({ "block-start": 40, "block-end": 40 }), NEEDS),
    "inline-end",
  );
});

test("when nothing fits it picks the smallest shortfall, not the largest gap", () => {
  // The case the two rules disagree on, and the reason the surplus rule is
  // written the way it is: 120px of room is the biggest number on the board,
  // and opening into it would cut 80px off a 200px panel. 90px against a 100px
  // need loses 10.
  const room: SideMeasurements = {
    "block-start": 90,
    "block-end": 10,
    "inline-start": 120,
    "inline-end": 30,
  };
  assert.equal(chooseSide("auto", room, NEEDS), "block-start");

  // And it is genuinely comparing surplus rather than preferring block by
  // accident: give the inline side the smaller shortfall and it wins.
  const sideways: SideMeasurements = { ...room, "block-start": 10, "inline-start": 195 };
  assert.equal(chooseSide("auto", sideways, NEEDS), "inline-start");
});

test("an exact fit fits", () => {
  // A panel needing exactly the room it has is not a panel that overflows, and
  // an off-by-one here shows up only at one viewport width.
  const exact: SideMeasurements = { ...measurements(), "block-start": NEEDS["block-start"] };
  const cramped: SideMeasurements = { ...measurements(), "block-start": NEEDS["block-start"] - 1 };
  assert.equal(chooseSide("block-start", exact, NEEDS), "block-start");
  assert.equal(chooseSide("block-start", cramped, NEEDS), "block-end");
});

test("the preference order covers every side exactly once", () => {
  // A side missing from the order is a side `auto` can never choose, which is
  // silent: the component still works, just never that way.
  const sides: StatusReadoutSide[] = ["block-start", "block-end", "inline-start", "inline-end"];
  assert.deepEqual([...READOUT_SIDES].sort(), sides.sort());
});
