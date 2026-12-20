/**
 * The stepping arithmetic, held where it lives.
 *
 * `NumberInput`'s bounds and its step are the half of it that can be
 * *silently* wrong: a clamp that lets a value past the ceiling and a float sum
 * that writes 0.30000000000000004 both look right in every screenshot ever
 * taken of the control. Split out for that reason and tested here, where no
 * browser and no locale is involved.
 */
import assert from "node:assert/strict";
import test from "node:test";

import {
  canStepNumber,
  clampNumber,
  decimalPlaces,
  stepNumber,
} from "../../src/components/ui/number-input-value.ts";

test("a value is held inside whichever bounds it was given", () => {
  assert.equal(clampNumber(5, {}), 5);
  assert.equal(clampNumber(5, { min: 10 }), 10);
  assert.equal(clampNumber(5, { max: 3 }), 3);
  assert.equal(clampNumber(5, { min: 1, max: 9 }), 5);
  // Zero is a value, not an absence: a clamp that treated it as one would put
  // the floor in an empty-looking field.
  assert.equal(clampNumber(0, { min: -5, max: 5 }), 0);
});

test("a contradictory pair of bounds resolves to the floor", () => {
  // One of the two has to win, and it is the one a server rejects a value for
  // being under.
  assert.equal(clampNumber(7, { min: 10, max: 5 }), 10);
});

test("decimal places are read off the number, exponential form included", () => {
  assert.equal(decimalPlaces(1), 0);
  assert.equal(decimalPlaces(-12), 0);
  assert.equal(decimalPlaces(0.1), 1);
  assert.equal(decimalPlaces(0.125), 3);
  // `(0.0000001).toString()` is "1e-7". Reading the places off that string
  // gives 0, which collapses the scale to 1 and hands back the float error the
  // scaling exists to avoid.
  assert.equal(decimalPlaces(0.0000001), 7);
  assert.equal(decimalPlaces(1.5e-7), 8);
});

test("a press of the size of the step moves by exactly that", () => {
  assert.equal(stepNumber(3, 1, { step: 1 }), 4);
  assert.equal(stepNumber(3, -1, { step: 1 }), 2);
  assert.equal(stepNumber(-1, -1, { step: 1 }), -2);
});

test("a tenth of a step does not become seventeen significant digits", () => {
  // The whole reason this module exists. `0.1 + 0.2` is
  // 0.30000000000000004 in binary floating point, and it survives every check
  // downstream because it *is* a number.
  assert.equal(stepNumber(0.1, 1, { step: 0.2 }), 0.3);
  assert.equal(stepNumber(0.3, 1, { step: 0.1 }), 0.4);
  assert.equal(stepNumber(1.005, 1, { step: 0.001 }), 1.006);
  // And backwards, which is where the sum and the difference disagree.
  assert.equal(stepNumber(0.3, -1, { step: 0.1 }), 0.2);
});

test("a press cannot leave the bounds", () => {
  assert.equal(stepNumber(9, 1, { step: 5, max: 10 }), 10);
  assert.equal(stepNumber(1, -1, { step: 5, min: 0 }), 0);
  assert.equal(stepNumber(10, 1, { step: 1, max: 10 }), 10);
});

test("an empty field steps to its first legal value in either direction", () => {
  // `min ?? 0`, not `min + step`: pressing + on an empty quantity whose floor
  // is 1 means "one", and pressing − on it cannot mean less than the floor.
  assert.equal(stepNumber(null, 1, { step: 1, min: 1 }), 1);
  assert.equal(stepNumber(null, -1, { step: 1, min: 1 }), 1);
  assert.equal(stepNumber(null, 1, { step: 1 }), 0);
  assert.equal(stepNumber(null, 1, { step: 1, min: -5, max: -2 }), -5);
  // And with no floor to start from, the zero it would default to is itself
  // held inside the bounds rather than written straight into the field.
  assert.equal(stepNumber(null, 1, { step: 1, max: -2 }), -2);
});

test("a value off the step grid is stepped, not snapped onto it", () => {
  // 7 is what the server sent or what the operator typed. A control that
  // quietly rounds it to 10 has edited a value nobody asked it to edit.
  assert.equal(stepNumber(7, 1, { step: 5 }), 12);
  assert.equal(stepNumber(7, -1, { step: 5 }), 2);
});

test("a step that is not a positive number is refused rather than doing nothing", () => {
  assert.throws(() => stepNumber(1, 1, { step: 0 }), /positive/);
  assert.throws(() => stepNumber(1, 1, { step: -1 }), /positive/);
  assert.throws(() => stepNumber(1, 1, { step: Number.NaN }), /positive/);
});

test("a NaN in the field is treated as an empty one", () => {
  // `parseNumber` returns null rather than NaN, but a caller holding its own
  // state can still hand one over, and NaN compares false to everything
  // including itself — so it would otherwise scale into another NaN.
  assert.equal(stepNumber(Number.NaN, 1, { step: 1, min: 4 }), 4);
});

test("a control at a bound says it has nowhere left to go", () => {
  assert.equal(canStepNumber(10, 1, { max: 10 }), false);
  assert.equal(canStepNumber(11, 1, { max: 10 }), false);
  assert.equal(canStepNumber(9, 1, { max: 10 }), true);
  assert.equal(canStepNumber(0, -1, { min: 0 }), false);
  assert.equal(canStepNumber(1, -1, { min: 0 }), true);
  // No bound in that direction is no reason to stop.
  assert.equal(canStepNumber(10, 1, {}), true);
});

test("an empty field can be stepped, which is what puts the first value in it", () => {
  assert.equal(canStepNumber(null, 1, { min: 1, max: 9 }), true);
  assert.equal(canStepNumber(null, -1, { min: 1, max: 9 }), true);
});
