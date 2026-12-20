import assert from "node:assert/strict";
import test from "node:test";

/**
 * The arithmetic behind the hold, with no browser in sight.
 *
 * Every case here is a way the source could go wrong rather than an invented
 * one: it divided by a duration it never checked, subtracted two clock
 * readings without a floor, and read its start time back after cancelling the
 * frame that was supposed to have ended the hold.
 */
import {
  advanceHold,
  beginHold,
  IDLE_HOLD,
  isComplete,
  releaseHold,
} from "../../src/components/ui/hold-to-confirm-progress.ts";

test("nothing is being held until something is pressed", () => {
  assert.equal(IDLE_HOLD.startedAt, null);
  assert.equal(isComplete(IDLE_HOLD), false);
});

test("a hold starting at zero is a hold, not an absence of one", () => {
  // `performance.now()` can legitimately report 0, which is why the idle
  // marker is `null` and not a falsy number.
  const held = beginHold(0);
  assert.equal(held.startedAt, 0);
  assert.equal(advanceHold(held, 750, 1500).progress, 0.5);
});

test("progress is the fraction of the duration that has passed", () => {
  const held = beginHold(1000);
  assert.equal(advanceHold(held, 1000, 1500).progress, 0);
  assert.equal(advanceHold(held, 1500, 1500).progress, 1 / 3);
  assert.equal(advanceHold(held, 2500, 1500).progress, 1);
});

test("progress never exceeds one, however late the frame is", () => {
  // A backgrounded tab delivers the next frame seconds later; a fill 400% wide
  // would escape the button it is inside.
  const held = beginHold(0);
  assert.equal(advanceHold(held, 60_000, 1500).progress, 1);
});

test("a clock that goes backwards produces no fill, not a negative one", () => {
  // `performance.now()` is monotonic; `Date.now()` is not, and a caller may
  // reach for it.
  const held = beginHold(1000);
  assert.equal(advanceHold(held, 400, 1500).progress, 0);
});

test("a hold of no length completes rather than dividing by zero", () => {
  // `elapsed / 0` is Infinity and `0 / 0` is NaN — and NaN compares false
  // against everything, so the hold would never finish.
  const held = beginHold(0);
  assert.equal(advanceHold(held, 0, 0).progress, 1);
  assert.equal(isComplete(advanceHold(held, 0, 0)), true);
  assert.equal(isComplete(advanceHold(held, 10, -5)), true);
});

test("a frame that arrives after the release cannot restart the hold", () => {
  // The source cancelled its animation frame and then read a start time it had
  // not cleared. A queued frame is the one that lands anyway.
  const released = releaseHold();
  const stray = advanceHold(released, 99_999, 1500);
  assert.equal(stray.startedAt, null);
  assert.equal(stray.progress, 0);
  assert.equal(isComplete(stray), false);
});

test("releasing discards a partial hold rather than banking it", () => {
  // Otherwise a destructive action could be completed in several small
  // presses, which is precisely what the hold exists to prevent.
  const held = beginHold(0);
  const halfway = advanceHold(held, 750, 1500);
  assert.equal(halfway.progress, 0.5);

  const resumed = advanceHold(releaseHold(), 750, 1500);
  assert.equal(resumed.progress, 0);
});

test("a full fill that nobody is holding is not complete", () => {
  // `progress` alone is not the verdict: the state has to still be a hold.
  assert.equal(isComplete({ startedAt: null, progress: 1 }), false);
});
