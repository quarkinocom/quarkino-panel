import assert from "node:assert/strict";
import test from "node:test";

/**
 * The half of `Sheet`'s drag that can be wrong rather than merely ugly.
 *
 * jsdom lays nothing out and fires no pointer gesture, so a component test
 * cannot ask whether the panel moved — which is exactly why the deciding was
 * moved out of the component. What is left in here is a sign, a threshold and a
 * guard, and all three have a wrong answer that looks like nothing at all: a
 * sheet that springs back for ever, a sheet that closes on a twitch, and a
 * sheet that closes when you pull it the *other* way.
 */
import { COARSE_POINTER_TARGET, SPACING_UNIT } from "../../src/components/ui/hit-slop.ts";
import {
  DISMISS_MAXIMUM,
  DISMISS_MINIMUM,
  DISMISS_VELOCITY,
  SHEET_HANDLE_COARSE_CLASS,
  SHEET_HANDLE_COARSE_PADDING,
  SHEET_HANDLE_THICKNESS,
  sheetDismissDistance,
  sheetDismissSign,
  sheetDismissed,
  sheetDragAxis,
  sheetDragConstraints,
  type SheetSide,
} from "../../src/components/ui/sheet-dismiss.ts";

const SIDES: SheetSide[] = ["bottom", "top", "start", "end"];

const still = { x: 0, y: 0 };
/** A drag with no flick in it, so only the distance clause can fire. */
const drag = (side: SheetSide, rtl: boolean, pixels: number) => {
  const axis = sheetDragAxis(side);
  const travel = pixels * sheetDismissSign(side, rtl);
  return {
    side,
    rtl,
    offset: axis === "y" ? { x: 0, y: travel } : { x: travel, y: 0 },
    velocity: still,
    extent: 400,
  };
};

test("the axis is the one the panel is attached along", () => {
  assert.equal(sheetDragAxis("bottom"), "y");
  assert.equal(sheetDragAxis("top"), "y");
  assert.equal(sheetDragAxis("start"), "x");
  assert.equal(sheetDragAxis("end"), "x");
});

/**
 * The defect this module exists for. `start` is the physical left in an English
 * panel and the physical right in a Persian one, so a sign written once is
 * right in one locale and silently wrong in the other — nothing errors, the
 * panel simply refuses to be dragged shut.
 */
test("the two logical sides swap sign with the writing direction; the physical two do not", () => {
  assert.equal(sheetDismissSign("start", false), -1);
  assert.equal(sheetDismissSign("start", true), 1);
  assert.equal(sheetDismissSign("end", false), 1);
  assert.equal(sheetDismissSign("end", true), -1);

  // Block axis, which does not mirror: down is out of a bottom sheet in both.
  assert.equal(sheetDismissSign("bottom", false), 1);
  assert.equal(sheetDismissSign("bottom", true), 1);
  assert.equal(sheetDismissSign("top", false), -1);
  assert.equal(sheetDismissSign("top", true), -1);
});

test("start and end are opposites in either direction", () => {
  for (const rtl of [false, true]) {
    assert.equal(sheetDismissSign("start", rtl), -sheetDismissSign("end", rtl));
  }
});

test("a pull far enough outward dismisses, on every side, in both directions", () => {
  for (const side of SIDES) {
    for (const rtl of [false, true]) {
      assert.equal(sheetDismissed(drag(side, rtl, 200)), true, `${side} rtl=${rtl}`);
    }
  }
});

/**
 * The guard, and the reason it is not just `Math.abs`. A hand that pulls the
 * panel *into* the screen and lets go is saying no — fast. A threshold on the
 * magnitude reads that as a flick and closes the sheet the operator was holding
 * open.
 */
test("a pull inward never dismisses, however far or however fast", () => {
  for (const side of SIDES) {
    for (const rtl of [false, true]) {
      assert.equal(sheetDismissed(drag(side, rtl, -300)), false, `${side} rtl=${rtl} far`);

      const axis = sheetDragAxis(side);
      const inward = -3000 * sheetDismissSign(side, rtl);
      assert.equal(
        sheetDismissed({
          side,
          rtl,
          offset:
            axis === "y"
              ? { x: 0, y: -200 * sheetDismissSign(side, rtl) }
              : { x: -200 * sheetDismissSign(side, rtl), y: 0 },
          velocity: axis === "y" ? { x: 0, y: inward } : { x: inward, y: 0 },
          extent: 400,
        }),
        false,
        `${side} rtl=${rtl} fast`,
      );
    }
  }
});

test("movement on the other axis is not movement", () => {
  // A bottom sheet dragged sideways has not been dragged shut, and a start
  // sheet dragged up the screen has not either.
  assert.equal(
    sheetDismissed({
      side: "bottom",
      rtl: false,
      offset: { x: 900, y: 0 },
      velocity: { x: 9000, y: 0 },
      extent: 400,
    }),
    false,
  );
  assert.equal(
    sheetDismissed({
      side: "start",
      rtl: false,
      offset: { x: 0, y: -900 },
      velocity: { x: 0, y: -9000 },
      extent: 400,
    }),
    false,
  );
});

test("a flick dismisses at a distance a slow drag would not", () => {
  const short = 12;
  assert.ok(short < sheetDismissDistance(400), "the fixture has to be under the threshold");

  assert.equal(sheetDismissed(drag("bottom", false, short)), false);
  assert.equal(
    sheetDismissed({
      ...drag("bottom", false, short),
      velocity: { x: 0, y: DISMISS_VELOCITY },
    }),
    true,
  );
  // And just under the flick speed is still a slow drag.
  assert.equal(
    sheetDismissed({
      ...drag("bottom", false, short),
      velocity: { x: 0, y: DISMISS_VELOCITY - 1 },
    }),
    false,
  );
});

test("a drag that went nowhere is not a dismissal", () => {
  for (const side of SIDES) {
    assert.equal(
      sheetDismissed({ side, rtl: false, offset: still, velocity: still, extent: 400 }),
      false,
      side,
    );
  }
});

/**
 * A bare fraction is wrong at both ends of the range, which is the whole reason
 * there is a floor and a ceiling rather than one multiplication.
 */
test("the threshold is a quarter of the panel, floored and capped", () => {
  assert.equal(sheetDismissDistance(400), 100);

  // A short sheet: a quarter of 120 is 30px, which is inside the slop of an
  // ordinary tap. One twitch while reaching for a control and it is gone.
  assert.equal(sheetDismissDistance(120), DISMISS_MINIMUM);

  // A full-height drawer: a quarter of 900 is 225px, most of a thumb's reach on
  // a phone held one-handed.
  assert.equal(sheetDismissDistance(900), DISMISS_MAXIMUM);
});

test("an unmeasurable panel falls back to the floor rather than to zero", () => {
  // A zero extent would make the threshold zero, and a threshold of zero means
  // the lightest touch on the handle closes the sheet.
  for (const bad of [0, -10, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.equal(sheetDismissDistance(bad), DISMISS_MINIMUM, String(bad));
  }
});

/**
 * The constraints are the other half of the same sign. Getting them backwards
 * leaves a panel that can be dragged away from the edge it is attached to,
 * showing a strip of page under a sheet that is supposed to be flush with it —
 * and refuses to move in the one direction that would dismiss it.
 */
test("only the outward direction is free to move", () => {
  for (const side of SIDES) {
    for (const rtl of [false, true]) {
      const box = sheetDragConstraints(side, rtl);
      const axis = sheetDragAxis(side);
      const sign = sheetDismissSign(side, rtl);

      // Exactly one edge is pinned, and it is the inward one.
      assert.equal(Object.keys(box).length, 1, `${side} rtl=${rtl}`);
      const pinned = Object.keys(box)[0];
      assert.equal(Object.values(box)[0], 0);

      const expected =
        axis === "y" ? (sign === 1 ? "top" : "bottom") : sign === 1 ? "left" : "right";
      assert.equal(pinned, expected, `${side} rtl=${rtl}`);
    }
  }
});

test("the handle's drawn bar plus its slop reaches the coarse-pointer minimum", () => {
  // 4px drawn against 44 is 20 each side — the furthest of the three callers of
  // hit-slop, because a hairline is the thing with the most to make up.
  assert.equal(SHEET_HANDLE_COARSE_PADDING, 20);
  assert.equal(SHEET_HANDLE_THICKNESS + SHEET_HANDLE_COARSE_PADDING * 2, COARSE_POINTER_TARGET);
});

/**
 * The number is written twice — once as arithmetic, once as a class Tailwind
 * can read out of the source — and this is what makes that safe. A string built
 * from `SHEET_HANDLE_COARSE_PADDING` at runtime emits no CSS at all.
 */
test("the class the handle applies decodes back to exactly that padding", () => {
  const match = /^pointer-coarse:p-(\d+(?:\.\d+)?)$/.exec(SHEET_HANDLE_COARSE_CLASS);
  assert.ok(match, `unreadable class: ${SHEET_HANDLE_COARSE_CLASS}`);
  assert.equal(Number(match[1]) * SPACING_UNIT, SHEET_HANDLE_COARSE_PADDING);

  // And that Tailwind can emit the step: the spacing scale takes quarters, so
  // anything finer compiles, lints and paints nothing.
  assert.equal(((SHEET_HANDLE_COARSE_PADDING / SPACING_UNIT) * 4) % 1, 0);
});
