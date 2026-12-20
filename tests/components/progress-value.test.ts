import assert from "node:assert/strict";
import test from "node:test";

/**
 * The half of `Progress` that can be wrong rather than merely ugly.
 *
 * jsdom lays nothing out, so a component test cannot ask how wide the fill
 * ended up — which is why the arithmetic left the component. What is being
 * held here is the defect both source treatments shipped: `Math.round` on the
 * readout, which reads 100 % at 99.6 % and 0 % at 0.4 %, so the bar tells an
 * operator a running import has finished and a running upload has not started.
 */
import {
  progressFillPercent,
  progressPercent,
  readProgress,
} from "../../src/components/ui/progress-value.ts";

test("a value inside its range is simply the fraction of it", () => {
  const reading = readProgress(62, 100);

  assert.equal(reading.kind, "determinate");
  assert.equal(reading.fraction, 0.62);
  assert.equal(reading.value, 62);
  assert.equal(reading.max, 100);
});

test("max is not assumed to be a hundred", () => {
  const reading = readProgress(3, 4);

  assert.equal(reading.fraction, 0.75);
  assert.equal(reading.value, 3);
  assert.equal(reading.max, 4);
});

test("no value at all is indeterminate, and that is not the same as zero", () => {
  const unknown = readProgress(undefined, 100);
  const none = readProgress(0, 100);

  assert.equal(unknown.kind, "indeterminate");
  assert.equal(unknown.fraction, null);
  // The point of the distinction: ARIA spells indeterminate as the *absence*
  // of aria-valuenow, so a component that turned it into 0 would announce a
  // task of unknown length as one that has not started.
  assert.equal(unknown.value, null);

  assert.equal(none.kind, "determinate");
  assert.equal(none.fraction, 0);
  assert.equal(none.value, 0);
});

test("a max of zero is a third thing: nothing to be part-way through", () => {
  const nothing = readProgress(0, 0);

  assert.equal(nothing.kind, "nothing");
  assert.equal(nothing.fraction, null);
  assert.equal(nothing.max, 0);
});

test("numbers that cannot be trusted are made sense of rather than drawn", () => {
  // A server can send any of these, and a subtraction can produce them.
  assert.equal(readProgress(140, 100).fraction, 1);
  assert.equal(readProgress(-20, 100).fraction, 0);
  assert.equal(readProgress(Number.NaN, 100).kind, "indeterminate");
  assert.equal(readProgress(50, Number.NaN).kind, "nothing");
  assert.equal(readProgress(50, -10).kind, "nothing");
  assert.equal(readProgress(50, Number.POSITIVE_INFINITY).kind, "nothing");
  // Clamped, so aria-valuenow can never exceed aria-valuemax.
  assert.equal(readProgress(140, 100).value, 100);
});

test("the two ends of the readout are exact, and everything else is nudged inwards", () => {
  // The defect, in both directions.
  assert.equal(progressPercent(0.996), 99, "still running must not read as finished");
  assert.equal(progressPercent(0.004), 1, "already running must not read as not started");

  // Only the ends themselves get the ends.
  assert.equal(progressPercent(0), 0);
  assert.equal(progressPercent(1), 100);

  // In between, ordinary rounding.
  assert.equal(progressPercent(0.62), 62);
  assert.equal(progressPercent(0.625), 63);
  assert.equal(progressPercent(0.5), 50);
});

test("the readout never goes outside nought and a hundred", () => {
  assert.equal(progressPercent(-1), 0);
  assert.equal(progressPercent(2), 100);
});

test("the fill is not the readout: it keeps its precision and its floor", () => {
  // Two decimal places, so a bar that ticks up by a hundredth of a percent
  // still moves — and so `0.6234 * 100` does not reach the DOM as
  // `62.339999999999996`.
  assert.equal(progressFillPercent(0.6234), 62.34);
  assert.equal(progressFillPercent(1 / 3), 33.33);

  // A task that has genuinely started shows something. One pixel is the
  // difference an operator is watching for.
  assert.ok(progressFillPercent(0.0001) > 0);
  assert.equal(progressFillPercent(0), 0, "and nothing started still shows nothing");
  assert.equal(progressFillPercent(1), 100);
});
