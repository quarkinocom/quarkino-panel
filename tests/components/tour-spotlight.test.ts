/**
 * The spotlight takes the corner of whatever it is pointing at.
 *
 * It was `rounded-control` — a fixed 6px ring around any anchor a screen
 * registered, and screens register buttons (6), cards (12) and bars (8). That
 * is the third round in one line: **a scanner can prove a corner is one of
 * the four roles and cannot prove it is the right one**, and `rounded-control`
 * on a ring is legal wherever it appears.
 *
 * The arithmetic lives in a module rather than in the component for the reason
 * `editor-direction` and `status-readout-side` do: jsdom lays nothing out, so
 * a rule about geometry left inside JSX is a rule no test can hold.
 */
import test from "node:test";
import assert from "node:assert/strict";

import { SPOTLIGHT_INSET, spotlightFrame } from "../../src/components/ui/tour-spotlight.ts";

const TARGET = { top: 100, left: 200, width: 160, height: 40 };

test("the ring is drawn the same distance outside the target on every side", () => {
  const frame = spotlightFrame(TARGET, 0);
  assert.equal(frame.top, TARGET.top - SPOTLIGHT_INSET);
  assert.equal(frame.left, TARGET.left - SPOTLIGHT_INSET);
  assert.equal(frame.width, TARGET.width + SPOTLIGHT_INSET * 2);
  assert.equal(frame.height, TARGET.height + SPOTLIGHT_INSET * 2);
});

test("the corner is the target's plus the distance, for every role", () => {
  // The concentric rule pointing outwards: two curves stay parallel only if
  // the outer one is the inner one plus the gap. These are the four roles as
  // `globals.css` declares them, at a 16px root.
  for (const [role, radius] of [
    ["mark", 2],
    ["control", 6],
    ["panel", 8],
    ["surface", 12],
  ] as const) {
    assert.equal(
      spotlightFrame(TARGET, radius).borderRadius,
      radius + SPOTLIGHT_INSET,
      `a ${role} target should get a ${radius + SPOTLIGHT_INSET}px ring`,
    );
  }
});

test("a square target keeps a square ring", () => {
  // Rounding a ring around a box that has no corner is the same mismatch
  // pointing the other way, so this is `undefined` rather than a default.
  assert.equal(spotlightFrame(TARGET, 0).borderRadius, undefined);
});

test("a radius the browser could not give us is treated as none", () => {
  // `parseFloat` on a computed value that is not a length yields NaN, and a
  // negative one is not a corner. Neither is clamped to something plausible:
  // inventing a corner would hide the fault rather than show it.
  assert.equal(spotlightFrame(TARGET, Number.NaN).borderRadius, undefined);
  assert.equal(spotlightFrame(TARGET, -4).borderRadius, undefined);
});
