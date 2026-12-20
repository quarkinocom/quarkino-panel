import assert from "node:assert/strict";
import test from "node:test";

import { fireEvent } from "@testing-library/react";
import * as React from "react";

import { SplitView } from "../../src/components/ui/split-view.tsx";
import { renderPanel } from "../support/render.tsx";

/**
 * jsdom lays nothing out, so the arithmetic is tested in
 * `tests/lib/split-geometry.test.ts` and what is tested here is everything that
 * is *not* arithmetic: what the divider announces, which key it answers to in
 * which direction, and what it does when there is nothing to resize.
 */

const NAMES = { start: "Records", end: "Details" };

function split(props: Partial<React.ComponentProps<typeof SplitView>> = {}) {
  return renderPanel(
    <SplitView names={NAMES} start={<p>list</p>} end={<p>detail</p>} layout="split" {...props} />,
  );
}

const separator = (view: ReturnType<typeof renderPanel>) =>
  view.container.querySelector<HTMLElement>('[role="separator"]')!;

test("the divider names both panes, because 'Resize' names nothing", () => {
  const view = split();
  assert.equal(separator(view).getAttribute("aria-label"), "Resize Records and Details");
  view.unmount();
});

test("it is a separator with a value, not a div somebody can drag", () => {
  const view = split({ defaultSize: 0.4, min: 0.25, max: 0.75 });
  const bar = separator(view);
  assert.equal(bar.getAttribute("role"), "separator");
  assert.equal(bar.tabIndex, 0);
  assert.equal(bar.getAttribute("aria-valuenow"), "40");
  assert.equal(bar.getAttribute("aria-valuemin"), "25");
  assert.equal(bar.getAttribute("aria-valuemax"), "75");
  // A horizontal split's divider is a vertical bar: the orientation ARIA wants
  // is the separator's own, not the split's.
  assert.equal(bar.getAttribute("aria-orientation"), "vertical");
  view.unmount();
});

test("the divider says which panes it is between", () => {
  const view = split();
  const controls = separator(view).getAttribute("aria-controls")!.split(" ");
  assert.equal(controls.length, 2);
  for (const id of controls) assert.ok(document.getElementById(id), `${id} is not on the page`);
  view.unmount();
});

test("arrow keys move it, and the caller is told", () => {
  const sizes: number[] = [];
  const view = split({ defaultSize: 0.5, onSizeChange: (next) => sizes.push(next) });
  fireEvent.keyDown(separator(view), { key: "ArrowRight" });
  fireEvent.keyDown(separator(view), { key: "ArrowLeft" });
  // Uncontrolled, so the second press starts from where the first one left it.
  assert.deepEqual(sizes, [0.55, 0.5]);
  view.unmount();
});

test("Home and End go to the limits, and Enter goes back to where it started", () => {
  const sizes: number[] = [];
  const view = split({ defaultSize: 0.3, min: 0.1, max: 0.9, onSizeChange: (n) => sizes.push(n) });
  const bar = separator(view);
  fireEvent.keyDown(bar, { key: "Home" });
  fireEvent.keyDown(bar, { key: "End" });
  fireEvent.keyDown(bar, { key: "Enter" });
  assert.deepEqual(sizes, [0.1, 0.9, 0.3]);
  view.unmount();
});

test("a vertical split answers the block-axis keys and ignores the inline ones", () => {
  const sizes: number[] = [];
  const view = split({ orientation: "vertical", onSizeChange: (n) => sizes.push(n) });
  const bar = separator(view);
  assert.equal(bar.getAttribute("aria-orientation"), "horizontal");
  fireEvent.keyDown(bar, { key: "ArrowLeft" });
  fireEvent.keyDown(bar, { key: "ArrowRight" });
  assert.deepEqual(sizes, [], "left and right mean nothing on a vertical split");
  fireEvent.keyDown(bar, { key: "ArrowDown" });
  assert.deepEqual(sizes, [0.55]);
  view.unmount();
});

test("stacked, the divider is absent rather than drawn and inert", () => {
  const view = split({ layout: "stacked" });
  assert.equal(view.container.querySelector('[role="separator"]'), null);
  // …and both panes are still there and still readable.
  assert.match(view.container.textContent ?? "", /list/);
  assert.match(view.container.textContent ?? "", /detail/);
  view.unmount();
});

test("a controlled split does not move itself", () => {
  let told: number | null = null;
  const view = split({ size: 0.6, onSizeChange: (n) => (told = n) });
  fireEvent.keyDown(separator(view), { key: "ArrowRight" });
  assert.equal(told, 0.65);
  // The value on screen is still the caller's until the caller changes it.
  assert.equal(separator(view).getAttribute("aria-valuenow"), "60");
  view.unmount();
});
