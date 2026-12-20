import assert from "node:assert/strict";
import test from "node:test";

/**
 * The half of `Toolbar` that can be wrong rather than merely ugly.
 *
 * The strongest claim here is the mirroring one: take a left-to-right toolbar,
 * reflect every measurement about a vertical axis, tell the function it is now
 * right-to-left, and the *inline* answer must come back identical. That is what
 * "direction-agnostic" means as an assertion rather than as a comment, and it
 * is the property a physical `offsetLeft` in the original source could not have.
 */
import {
  hintGeometry,
  inlineStartOf,
  type HintMeasurements,
  type HintRect,
} from "../../src/components/ui/toolbar-hint.ts";

/** Block edges default to one 36px line, which is what most of these are about. */
const rect = (left: number, right: number, top = 0, bottom = 36): HintRect => ({
  left,
  right,
  top,
  bottom,
});

/** Four 40px buttons in a 200px row, and four labels of differing widths. */
function layout(): HintMeasurements {
  return {
    container: rect(0, 200),
    strip: rect(0, 400),
    buttons: [rect(4, 44), rect(48, 88), rect(92, 132), rect(136, 176)],
    labels: [rect(0, 60), rect(60, 160), rect(160, 250), rect(250, 400)],
  };
}

/** The same layout seen in a mirror, which is what right-to-left is. */
function mirrored(measurements: HintMeasurements, axis = 400): HintMeasurements {
  const flip = (r: HintRect) => rect(axis - r.right, axis - r.left, r.top, r.bottom);
  return {
    container: flip(measurements.container),
    strip: flip(measurements.strip),
    buttons: measurements.buttons.map(flip),
    labels: measurements.labels.map(flip),
  };
}

test("inline-start is measured from the edge the text starts at", () => {
  const container = rect(100, 300);
  assert.equal(inlineStartOf(rect(120, 160), container, false), 20);
  // The same element, from the other end: 300 − 160.
  assert.equal(inlineStartOf(rect(120, 160), container, true), 140);
});

test("the hint is the width of its own label, and centred on its button", () => {
  const geometry = hintGeometry(layout(), 1, false);
  assert.ok(geometry);
  assert.equal(geometry.inlineSize, 100);
  // Button 1 spans 48–88, centre 68; a 100-wide hint centred there starts at 18.
  assert.equal(geometry.inlineStart, 18);
});

test("it gives up being centred before it hangs off the row", () => {
  // Button 0's centre is 24 and its label is 60 wide, so centring would start
  // at −6. An absolutely positioned box hanging off the inline-start edge is
  // real scrollable overflow on the page, which `responsive` forbids outright.
  const first = hintGeometry(layout(), 0, false);
  assert.equal(first?.inlineStart, 0);

  // And the same at the far end: button 3's centre is 156, its label is 150
  // wide, so centring would start at 81 and end at 231 — past the row's 200.
  const last = hintGeometry(layout(), 3, false);
  assert.equal(last?.inlineStart, 50);
  assert.equal((last?.inlineStart ?? 0) + (last?.inlineSize ?? 0), 200);
});

test("a label wider than the row is placed rather than squeezed", () => {
  // Clamping this one would clip it to something unreadable. It is allowed to
  // be wider than the toolbar, and the catalogue entry says a label that long
  // belongs to Hint instead.
  const wide: HintMeasurements = {
    ...layout(),
    labels: [rect(0, 320), rect(320, 380), rect(380, 390), rect(390, 400)],
  };
  const geometry = hintGeometry(wide, 0, false);
  assert.equal(geometry?.inlineSize, 320);
  assert.equal(geometry?.inlineStart, 0);
});

test("a mirrored toolbar gives the identical inline answer", () => {
  for (let index = 0; index < 4; index++) {
    const ltr = hintGeometry(layout(), index, false);
    const rtl = hintGeometry(mirrored(layout()), index, true);
    assert.ok(ltr && rtl);
    assert.equal(rtl.inlineStart, ltr.inlineStart, `inline-start differs at ${index}`);
    assert.equal(rtl.inlineSize, ltr.inlineSize, `size differs at ${index}`);
  }
});

test("the strip slides the other way when the inline axis does", () => {
  // `translate` is physical in both directions, so this is the one number that
  // must flip. Equal magnitudes and opposite signs is the whole assertion.
  for (let index = 1; index < 4; index++) {
    const ltr = hintGeometry(layout(), index, false);
    const rtl = hintGeometry(mirrored(layout()), index, true);
    assert.ok(ltr && rtl);
    assert.equal(rtl.shift, -ltr.shift, `shift does not mirror at ${index}`);
    assert.ok(ltr.shift < 0, "left-to-right, the strip moves back to reach the hint");
  }
});

test("the first label needs no slide at all", () => {
  assert.equal(hintGeometry(layout(), 0, false)?.shift, 0);
  assert.equal(hintGeometry(mirrored(layout()), 0, true)?.shift, 0);
});

test("the hint rides the line its control is on", () => {
  // On one line this is just the row's height, and the two rules agree. On two
  // it is the only workable one: a toolbar allowed to wrap puts later controls
  // on a second line, and a hint pinned above the whole block would float far
  // above the button it names.
  const single = hintGeometry(layout(), 2, false);
  assert.equal(single?.blockEnd, 36, "one line: the row's own height");

  const wrapped: HintMeasurements = {
    ...layout(),
    container: rect(0, 200, 0, 76),
    buttons: [
      rect(4, 44, 0, 36),
      rect(48, 88, 0, 36),
      // The second line, forty pixels down.
      rect(4, 44, 40, 76),
      rect(48, 88, 40, 76),
    ],
  };
  assert.equal(hintGeometry(wrapped, 1, false)?.blockEnd, 76, "first line, measured to the bottom");
  assert.equal(hintGeometry(wrapped, 3, false)?.blockEnd, 36, "second line, and much closer");
});

test("an index with nothing behind it produces nothing", () => {
  // Measurements and items can disagree for a frame after items change, and a
  // geometry built from `undefined` is NaN in three inline styles.
  assert.equal(hintGeometry(layout(), 9, false), null);
  assert.equal(hintGeometry(layout(), -1, false), null);
});
