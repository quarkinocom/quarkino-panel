/**
 * `Stepper`'s reach and ordering, held where a test can reach them.
 *
 * `.test.ts`, not `.test.tsx`: none of this touches a DOM, and the extension is
 * what decides which environment it runs in. Nothing here is geometry either —
 * it is *ordering*, which is the half all four source blocks got wrong in the
 * same way and which no screenshot would ever have reported. Every one of them
 * made every step pressable at every moment, derived "done" from the step you
 * happen to be looking at, and wrote Back's disabled condition and Next's as
 * two separate expressions that happened to agree.
 */
import test from "node:test";
import assert from "node:assert/strict";

import {
  clampStep,
  highWater,
  isReachable,
  reachLimit,
  stepAdvance,
  stepAt,
  stepState,
} from "../../src/components/ui/stepper-reach.ts";

const STEPS = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }];

test("a step id resolves to its index, and an unknown one to -1", () => {
  assert.equal(stepAt(STEPS, "a"), 0);
  assert.equal(stepAt(STEPS, "d"), 3);
  // Not 0, and not a throw. The component decides what to do with a `current`
  // whose step has gone; inventing one here would hide it from the component.
  assert.equal(stepAt(STEPS, "gone"), -1);
  assert.equal(stepAt([], "a"), -1);
});

test("an index is forced inside the list, and an empty list has no index", () => {
  assert.equal(clampStep(-4, 4), 0);
  assert.equal(clampStep(9, 4), 3);
  assert.equal(clampStep(2, 4), 2);
  assert.equal(clampStep(0, 0), -1);
});

test("the high-water mark only ever grows", () => {
  assert.equal(highWater(2, 3), 3);
  // The one that matters: going *back* to step 1 with three behind you does
  // not reset how far you had got.
  assert.equal(highWater(3, 1), 3);
  assert.equal(highWater(-1, 0), 0);
});

test("reach: visited allows one step past the high-water mark, which is where Next goes", () => {
  // Standing on step 2 of 4 with nothing further reached: 0 and 1 are behind,
  // and 2 is where Next would take you. 3 is not offered.
  assert.equal(reachLimit(1, "visited", 4), 2);
  // Having been to the last step, everything is behind you.
  assert.equal(reachLimit(3, "visited", 4), 3);
  // And it never runs off the end.
  assert.equal(reachLimit(9, "visited", 4), 3);
});

test("reach: any opens the whole list; reach: none opens nothing", () => {
  assert.equal(reachLimit(0, "any", 4), 3);
  assert.equal(reachLimit(3, "none", 4), -1);
  // An empty list has nowhere to go in any mode.
  for (const mode of ["visited", "any", "none"] as const) {
    assert.equal(reachLimit(0, mode, 0), -1);
  }
});

test("the marker and Next agree about the same move", () => {
  // This is the property the limit is chosen for: whatever `stepAdvance`
  // reaches by pressing Next, a marker can be pressed to reach as well. If the
  // limit were the high-water mark itself, the marker for the very next step
  // would sit there inert beside a button that goes to it.
  for (let current = 0; current < STEPS.length; current += 1) {
    const forward = stepAdvance(current, 1, STEPS.length);
    if (forward === current) continue;
    assert.equal(isReachable(forward, current, current, "visited", STEPS.length), true);
  }
});

test("nothing forward of the limit is reachable, and neither is the step you are on", () => {
  assert.equal(isReachable(3, 1, 1, "visited", 4), false);
  assert.equal(isReachable(3, 1, 1, "any", 4), true);
  assert.equal(isReachable(0, 1, 1, "none", 4), false);
  // The current step: pressing it is a no-op dressed as navigation.
  assert.equal(isReachable(1, 1, 3, "any", 4), false);
  // And nothing outside the list is, whatever the mode says.
  assert.equal(isReachable(-1, 1, 3, "any", 4), false);
  assert.equal(isReachable(4, 1, 3, "any", 4), false);
});

test("invalid outranks current, and current outranks done", () => {
  assert.equal(stepState(1, 1, 3, true), "invalid");
  assert.equal(stepState(1, 1, 3, false), "current");
  assert.equal(stepState(0, 1, 3, true), "invalid");
});

test("done is measured against the high-water mark, not against where you are looking", () => {
  // Reached step 3, stepped back to step 1. Step 2 is behind the mark, so it
  // stays done; deriving it from `current` alone — which is what every source
  // block did — would un-complete it the moment you looked backwards.
  assert.equal(stepState(0, 1, 3, false), "done");
  assert.equal(stepState(2, 1, 3, false), "done");
  // Standing *on* the furthest step is not being past it: reached, not
  // completed. So it is current, and what follows is upcoming.
  assert.equal(stepState(3, 3, 3, false), "current");
  assert.equal(stepState(3, 1, 3, false), "upcoming");
});

test("a step is only ever done, current, upcoming or invalid", () => {
  const seen = new Set<string>();
  for (let index = 0; index < 4; index += 1) {
    for (let current = 0; current < 4; current += 1) {
      for (let furthest = current; furthest < 4; furthest += 1) {
        for (const invalid of [false, true]) {
          seen.add(stepState(index, current, furthest, invalid));
        }
      }
    }
  }
  assert.deepEqual([...seen].sort(), ["current", "done", "invalid", "upcoming"]);
});

test("a step is clamped inside the list, and the clamp is what disables the buttons", () => {
  assert.equal(stepAdvance(0, -1, 4), 0);
  assert.equal(stepAdvance(3, 1, 4), 3);
  assert.equal(stepAdvance(1, 1, 4), 2);
  assert.equal(stepAdvance(1, -1, 4), 0);
  // "There is nothing behind this" and "Back is disabled" are the same
  // expression, which is what stops the two from drifting apart.
  assert.equal(stepAdvance(0, -1, 4) === 0, true);
  assert.equal(stepAdvance(0, 1, 1) === 0, true);
  assert.equal(stepAdvance(0, 1, 0), -1);
});
