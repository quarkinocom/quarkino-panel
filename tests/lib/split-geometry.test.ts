import assert from "node:assert/strict";
import test from "node:test";

import {
  clampFraction,
  fractionAfterDrag,
  fractionAfterStep,
  percentOf,
} from "../../src/lib/split/geometry.ts";

const BOUNDS = { length: 1000, min: 0.2, max: 0.8 };

test("a drag moves the divider by the fraction of the container it crossed", () => {
  assert.equal(fractionAfterDrag(0.5, 100, BOUNDS), 0.6);
  assert.equal(fractionAfterDrag(0.5, -250, BOUNDS), 0.25);
});

test("in a right-to-left layout the same pointer travel goes the other way", () => {
  // The first pane is on the right, so a pointer moving left makes it bigger.
  // This is the whole reason the module exists: the sign is not visible in a
  // screenshot and no scanner here can see it.
  assert.equal(fractionAfterDrag(0.5, 100, BOUNDS, { rtl: true }), 0.4);
  assert.equal(fractionAfterDrag(0.5, -100, BOUNDS, { rtl: true }), 0.6);
});

test("a vertical split does not mirror, because down is down in both directions", () => {
  assert.equal(fractionAfterDrag(0.5, 100, BOUNDS, { rtl: true, vertical: true }), 0.6);
  assert.equal(
    fractionAfterDrag(0.5, 100, BOUNDS, { vertical: true }),
    fractionAfterDrag(0.5, 100, BOUNDS, { rtl: true, vertical: true }),
  );
});

test("the divider stops at the minimums rather than passing them", () => {
  assert.equal(fractionAfterDrag(0.5, 900, BOUNDS), 0.8);
  assert.equal(fractionAfterDrag(0.5, -900, BOUNDS), 0.2);
});

test("a container with no length yet cannot move the divider", () => {
  // First paint, before anything has been measured. Returning NaN here is how a
  // split ends up with `width: NaN%` and no panes at all.
  assert.equal(fractionAfterDrag(0.5, 100, { ...BOUNDS, length: 0 }), 0.5);
});

test("bounds a caller got the wrong way round still give a usable split", () => {
  assert.equal(clampFraction(0.5, { length: 100, min: 0.8, max: 0.6 }), 0.8);
  assert.equal(clampFraction(2, { length: 100, min: 0, max: 5 }), 1);
  assert.equal(clampFraction(-1, { length: 100, min: -3, max: 1 }), 0);
});

test("a key press is logical, and the file never learns which key it was", () => {
  assert.equal(fractionAfterStep(0.5, "end", BOUNDS), 0.55);
  assert.equal(fractionAfterStep(0.5, "start", BOUNDS), 0.45);
  assert.equal(fractionAfterStep(0.21, "start", BOUNDS), 0.2);
  assert.equal(fractionAfterStep(0.79, "end", BOUNDS), 0.8);
});

test("the announced value is a whole percent, so it can be read aloud", () => {
  assert.equal(percentOf(0.6432), 64);
  assert.equal(percentOf(0.5), 50);
  assert.equal(percentOf(1), 100);
});
