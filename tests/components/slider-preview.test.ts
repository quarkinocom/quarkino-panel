import assert from "node:assert/strict";
import test from "node:test";

/**
 * The half of the slider's preview band that can be *silently* wrong.
 *
 * Two families of defect are held here and they are not the same kind of thing.
 *
 * The first is direction. Every one of the four blocks this was ported from
 * computed `(clientX - rect.left) / width` and mapped it onto `[min, max]`,
 * which is right in English and mirror-image wrong in Persian, where Radix
 * anchors the minimum to the right. It throws nothing, it looks like a working
 * component, and no screenshot taken in English contains it. jsdom lays nothing
 * out, so the only shape this can be tested in is the one below.
 *
 * The second is that these functions are a **prediction of Radix's own
 * arithmetic**, not an approximation of it. The band claims *press here and the
 * fill ends here*; a step out is worse than no band. So `snapToStep` and
 * `nearestValueIndex` are held against what `updateValues` and
 * `getClosestValueIndex` actually do, tie-break included — this is where a
 * divergence should be argued rather than discovered by somebody watching a
 * band stop short of their click.
 */
import {
  decimalCount,
  nearestValueIndex,
  previewBand,
  snapToStep,
  valueAtPointer,
  valuePercent,
} from "../../src/components/ui/slider-preview.ts";

const RAIL = { start: 100, size: 200 };
const PERCENT = { min: 0, max: 100, step: 1 };

/* ---- direction ------------------------------------------------------- */

test("left to right, the start of the rail is the minimum", () => {
  assert.equal(valueAtPointer(100, RAIL, PERCENT, false), 0);
  assert.equal(valueAtPointer(200, RAIL, PERCENT, false), 50);
  assert.equal(valueAtPointer(300, RAIL, PERCENT, false), 100);
});

test("right to left, the same three pixels mean the opposite three values", () => {
  assert.equal(valueAtPointer(100, RAIL, PERCENT, true), 100);
  assert.equal(valueAtPointer(200, RAIL, PERCENT, true), 50);
  assert.equal(valueAtPointer(300, RAIL, PERCENT, true), 0);
});

test("the two directions mirror each other, to within the tie-break of one step", () => {
  // Not exactly, and the exception is worth writing down rather than rounding
  // away: `Math.round` breaks a tie *upward in value*, and upward in value is a
  // different physical direction in each writing direction. A pointer landing
  // on an exact half-step therefore rounds to the higher value in both, and the
  // pair sums to 101 rather than 100. Radix does the same thing for the same
  // reason, and matching Radix is the whole job — a band that disagreed with
  // the press by half a step would be worse in exchange for a tidier identity.
  for (let pixel = 100; pixel <= 300; pixel += 1) {
    const ltr = valueAtPointer(pixel, RAIL, PERCENT, false)!;
    const rtl = valueAtPointer(pixel, RAIL, PERCENT, true)!;
    assert.ok(Math.abs(ltr + rtl - 100) <= PERCENT.step, `at ${pixel}: ${ltr} + ${rtl}`);
  }
});

test("away from a half-step the mirror is exact", () => {
  for (const pixel of [100, 110, 140, 180, 220, 260, 300]) {
    const ltr = valueAtPointer(pixel, RAIL, PERCENT, false)!;
    const rtl = valueAtPointer(pixel, RAIL, PERCENT, true)!;
    assert.equal(ltr + rtl, 100, `at ${pixel}`);
  }
});

test("a pointer past either end is held at that end rather than extrapolated", () => {
  assert.equal(valueAtPointer(-500, RAIL, PERCENT, false), 0);
  assert.equal(valueAtPointer(9000, RAIL, PERCENT, false), 100);
  assert.equal(valueAtPointer(-500, RAIL, PERCENT, true), 100);
  assert.equal(valueAtPointer(9000, RAIL, PERCENT, true), 0);
});

test("a rail with no width has no answer, rather than the answer 'minimum'", () => {
  // What an unmounted cell reports, and what every `display: none` ancestor
  // reports for ever. Mapping onto a zero-width rail gives `min` for every
  // pixel — a band that jumps to the start the moment a mouse enters.
  assert.equal(valueAtPointer(150, { start: 100, size: 0 }, PERCENT, false), null);
  assert.equal(valueAtPointer(150, RAIL, { min: 5, max: 5, step: 1 }, false), null);
  assert.equal(valueAtPointer(Number.NaN, RAIL, PERCENT, false), null);
});

/* ---- snapping, mirrored from Radix ----------------------------------- */

test("a step's decimal count is read the way Radix reads it, exponents included", () => {
  assert.equal(decimalCount(1), 0);
  assert.equal(decimalCount(0.5), 1);
  assert.equal(decimalCount(0.001), 3);
  assert.equal(decimalCount(1e-7), 7);
  assert.equal(decimalCount(Number.NaN), 0);
});

test("a fractional step does not leak floating point into the value", () => {
  // The whole reason the rounding exists: 0.1 + 0.2 arithmetic reaches the
  // readout as 0.30000000000000004, and the readout is the one place a person
  // is looking.
  const tenths = { min: 0, max: 1, step: 0.1 };
  assert.equal(snapToStep(0.30000000000000004, tenths), 0.3);
  assert.equal(snapToStep(0.28, tenths), 0.3);
  assert.equal(snapToStep(0.34, tenths), 0.3);
});

test("snapping happens before clamping, so neither end can be overshot", () => {
  // `min + round((v - min) / step) * step` lands past `max` whenever the range
  // is not a whole number of steps and the remainder is at least half of one:
  // 0..100 by 8 rounds 100 to 104, which is a band 4 % beyond the end of its
  // own rail. Clamping after the snap is what Radix does and is why the last
  // reachable value is `max` rather than the last multiple of the step.
  const eights = { min: 0, max: 100, step: 8 };
  assert.equal(snapToStep(100, eights), 100);
  assert.equal(snapToStep(-40, eights), 0);
  // And the step still governs everywhere the clamp is not involved.
  assert.equal(snapToStep(20, eights), 24);
});

test("a step of zero snaps nothing instead of dividing by it", () => {
  // Radix would produce NaN here, and a band whose edge is `NaN%` is an element
  // the browser drops without saying so.
  assert.equal(snapToStep(37.4, { min: 0, max: 100, step: 0 }), 37.4);
  assert.equal(snapToStep(137.4, { min: 0, max: 100, step: 0 }), 100);
  assert.equal(snapToStep(37.4, { min: 0, max: 100, step: Number.NaN }), 37.4);
});

test("a step that does not divide the range still snaps from the minimum", () => {
  // The offset matters: steps are counted from `min`, not from zero.
  const offset = { min: 3, max: 23, step: 5 };
  assert.equal(snapToStep(9, offset), 8);
  assert.equal(snapToStep(11, offset), 13);
});

/* ---- which thumb a press would move ---------------------------------- */

test("one thumb is always the one that moves", () => {
  assert.equal(nearestValueIndex([40], 0), 0);
  assert.equal(nearestValueIndex([40], 100), 0);
});

test("the nearest value by distance moves, on whichever side the press is", () => {
  assert.equal(nearestValueIndex([20, 80], 10), 0);
  assert.equal(nearestValueIndex([20, 80], 45), 0);
  assert.equal(nearestValueIndex([20, 80], 55), 1);
  assert.equal(nearestValueIndex([20, 80], 95), 1);
});

test("an exact tie takes the lower index, as Radix's indexOf does", () => {
  // Not a preference. The two thumbs are a pixel apart on screen at that point,
  // so disagreeing with Radix would show as a band flipping sides under a
  // stationary mouse.
  assert.equal(nearestValueIndex([20, 80], 50), 0);
  assert.equal(nearestValueIndex([0, 50, 100], 25), 0);
  assert.equal(nearestValueIndex([0, 50, 100], 75), 1);
});

/* ---- the band -------------------------------------------------------- */

test("a position is measured from the minimum end and clamped to the rail", () => {
  assert.equal(valuePercent(0, PERCENT), 0);
  assert.equal(valuePercent(25, PERCENT), 25);
  assert.equal(valuePercent(140, PERCENT), 100);
  assert.equal(valuePercent(-40, PERCENT), 0);
});

test("a position uses Radix's own expression, so the band's edge meets Range's", () => {
  // `(100 / (max - min)) * (value - min)` and not `((value - min) / (max - min))
  // * 100`. Identical in arithmetic, not always identical in doubles — and the
  // band's far edge is supposed to sit exactly on the fill's edge when the two
  // coincide, which is a comparison of two strings in a stylesheet.
  const bounds = { min: 16, max: 30, step: 0.5 };
  const percentPerStep = 100 / (bounds.max - bounds.min);
  for (const value of [16, 18.5, 22, 25.5, 30]) {
    assert.equal(valuePercent(value, bounds), percentPerStep * (value - bounds.min));
  }
});

test("the band runs from the value that would move to the value it would take", () => {
  const up = previewBand([40], 70, PERCENT);
  assert.deepEqual(up, { start: 40, size: 30, edge: 70 });

  const down = previewBand([40], 10, PERCENT);
  assert.deepEqual(down, { start: 10, size: 30, edge: 10 });
});

test("the marker sits on the pointer's value, not on the far end of the band", () => {
  // The defect this exists for, found by opening the page rather than by any
  // gate: `start + size` is the far end *by position*, which is the pointer
  // only when the press would raise the value. Lower it and the marker lands
  // on the knob — a rule drawn on the thing it is predicting away from.
  const lowering = previewBand([70], 30, PERCENT)!;
  assert.equal(lowering.edge, 30);
  assert.notEqual(lowering.edge, lowering.start + lowering.size);

  const raising = previewBand([30], 70, PERCENT)!;
  assert.equal(raising.edge, 70);
  assert.equal(raising.edge, raising.start + raising.size);
});

test("a press that would change nothing draws nothing", () => {
  assert.equal(previewBand([40], 40, PERCENT), null);
  assert.equal(previewBand([], 40, PERCENT), null);
  assert.equal(previewBand([40], Number.NaN, PERCENT), null);
});

test("between two thumbs the band shows the range shrinking, not nothing", () => {
  // The defect all four source blocks shipped: they drew a band only where the
  // pointer was outside the range, and nothing in between — but Radix moves the
  // nearest thumb whichever side of it you press, so a press between two thumbs
  // does something and those blocks predicted nothing for it.
  const inward = previewBand([20, 80], 35, PERCENT);
  assert.deepEqual(inward, { start: 20, size: 15, edge: 35 });

  const outward = previewBand([20, 80], 95, PERCENT);
  assert.deepEqual(outward, { start: 80, size: 15, edge: 95 });
});

test("the band is direction-free, because both of its ends are values", () => {
  // The one thing that has to be true for `inset-inline-start` to be safe: the
  // band is expressed in fractions from the minimum, so the same press produces
  // the same band in both directions and CSS resolves which end that is.
  const track = { start: 0, size: 100 };
  const ltr = valueAtPointer(70, track, PERCENT, false);
  const rtl = valueAtPointer(30, track, PERCENT, true);

  assert.equal(ltr, 70);
  assert.equal(rtl, 70);
  assert.deepEqual(previewBand([40], ltr!, PERCENT), previewBand([40], rtl!, PERCENT));
});
