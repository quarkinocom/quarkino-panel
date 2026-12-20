import assert from "node:assert/strict";
import test from "node:test";

/**
 * The countdown on the page clock's second hand: it counts down in
 * whole seconds, rounds up so the gated control is never enabled while it
 * still reads one second, stops at zero, and has no answer on the server.
 */
import * as React from "react";
import { act } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { useCountdown } from "../../src/hooks/useNow.tsx";

function Left({ deadline }: { deadline: number | null }) {
  const left = useCountdown(deadline);
  return <span data-testid="left">{left === null ? "none" : String(left)}</span>;
}

test("it counts down once a second, rounding up, and stops at zero", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval", "Date"], now: 1_000_000 });
  try {
    const view = renderPanel(<Left deadline={1_000_000 + 2_500} />);
    const read = () => view.getByTestId("left").textContent;
    // 2.5 seconds is "3": a second that has started is not over.
    assert.equal(read(), "3");
    await act(async () => t.mock.timers.tick(1000));
    assert.equal(read(), "2");
    await act(async () => t.mock.timers.tick(1000));
    assert.equal(read(), "1");
    await act(async () => t.mock.timers.tick(1000));
    assert.equal(read(), "0");
    await act(async () => t.mock.timers.tick(5000));
    assert.equal(read(), "0", "never below zero");
    view.unmount();
  } finally {
    t.mock.timers.reset();
  }
});

test("a new deadline starts it again, and no deadline is no countdown", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval", "Date"], now: 5_000_000 });
  try {
    const view = renderPanel(<Left deadline={null} />);
    assert.equal(view.getByTestId("left").textContent, "none");
    view.rerender(<Left deadline={5_000_000 + 60_000} />);
    assert.equal(view.getByTestId("left").textContent, "60");
    await act(async () => t.mock.timers.tick(1000));
    assert.equal(view.getByTestId("left").textContent, "59");
    view.unmount();
  } finally {
    t.mock.timers.reset();
  }
});

test("the server has no countdown to disagree with", async () => {
  const { renderToString } = await import("react-dom/server");
  assert.match(renderToString(<Left deadline={Date.now() + 60_000} />), /none/);
});
