/**
 * Reference test for a **hook**.
 *
 * Two conventions it exists to demonstrate:
 *
 * 1. **Time is mocked, never waited on.** `testing` says tests are
 *    deterministic and take no wall-clock. A hook whose whole job is timing is
 *    the worst possible place to sleep for 250 ms and hope — the test would be
 *    slow, flaky on a loaded machine, and would still not prove the boundary.
 *    `mock.timers` moves the clock exactly to the edge and one tick past it.
 * 2. **Every state change goes through `act`.** React batches, and a timer that
 *    fires outside `act` updates state that the next assertion has not seen —
 *    which reads as "the hook did nothing" rather than "the test looked too
 *    early".
 */
import assert from "node:assert/strict";
import test, { mock } from "node:test";
import { act, renderHook } from "@testing-library/react";

import { useDelayedFlag } from "../../src/hooks/useDelayedFlag.ts";

/** The two numbers the whole panel's waiting behaviour is built on. */
const DELAY = 200;
const MIN_DURATION = 400;

test("nothing shows before the delay, so a fast answer never flickers", () => {
  mock.timers.enable({ apis: ["setTimeout", "Date"] });

  const { result, rerender } = renderHook(({ active }) => useDelayedFlag(active), {
    initialProps: { active: true },
  });

  assert.equal(result.current, false);

  // One tick short of the threshold: still nothing.
  act(() => mock.timers.tick(DELAY - 1));
  assert.equal(result.current, false);

  act(() => mock.timers.tick(1));
  assert.equal(result.current, true);

  rerender({ active: false });
  mock.timers.reset();
});

test("an answer that arrives inside the delay shows nothing at all", () => {
  mock.timers.enable({ apis: ["setTimeout", "Date"] });

  const { result, rerender } = renderHook(({ active }) => useDelayedFlag(active), {
    initialProps: { active: true },
  });

  act(() => mock.timers.tick(150));
  rerender({ active: false });
  act(() => mock.timers.tick(1000));

  // The point of the delay: a spinner that appears and vanishes inside 200 ms
  // reads as a glitch, and the operator learns to distrust the panel.
  assert.equal(result.current, false);
  mock.timers.reset();
});

test("once shown it stays, so a spinner cannot flash", () => {
  mock.timers.enable({ apis: ["setTimeout", "Date"] });

  const { result, rerender } = renderHook(({ active }) => useDelayedFlag(active), {
    initialProps: { active: true },
  });

  act(() => mock.timers.tick(DELAY));
  assert.equal(result.current, true);

  // The work finishes immediately after the indicator appeared.
  rerender({ active: false });
  act(() => mock.timers.tick(MIN_DURATION - 1));
  assert.equal(result.current, true, "it must hold for the minimum duration");

  act(() => mock.timers.tick(1));
  assert.equal(result.current, false);
  mock.timers.reset();
});
