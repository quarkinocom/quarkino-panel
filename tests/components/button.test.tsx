import assert from "node:assert/strict";
import test from "node:test";

/**
 * The confirmation, which is the half of `Button` that can be wrong.
 *
 * All three sources this was ported from swap the label in place, disable the
 * control while confirming, and tell assistive technology nothing. Each of
 * those is asserted against here, because each was a deliberate departure and
 * a departure nobody wrote a test for is a departure the next port undoes.
 */
import * as React from "react";
import { act } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { Button } from "../../src/components/ui/button.tsx";
import { INDICATOR_MIN_DURATION_MS } from "../../src/hooks/useDelayedFlag.ts";

/** `useDelayedFlag` schedules; nothing is on screen until the queue drains. */
const settle = async () => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
};

test("a confirmed button is still focusable", async () => {
  // The defect being ported away from: `disabled` takes the element out of the
  // tab order, so a keyboard user who just pressed it loses their place.
  const view = renderPanel(
    <Button confirmed confirmedLabel="Copied">
      Copy
    </Button>,
  );
  await settle();

  const button = view.container.querySelector("button");
  assert.equal(button?.disabled, false);
  view.unmount();
});

test("the label and the confirmation share one grid cell", async () => {
  // Both stay in the flow, in the same cell, so the control is sized for the
  // longer of them from the start. Overlaying the confirmation instead is what
  // clipped it: "Saved" spilled past a button sized for "Save" in English, and
  // "کپی شد" against "کپی" is not a one-pixel difference. jsdom lays nothing
  // out, so what is asserted here is the arrangement; the pixels are measured
  // in a browser.
  const view = renderPanel(
    <Button confirmed confirmedLabel="Copied">
      Copy
    </Button>,
  );
  await settle();

  const grid = view.container.querySelector("button > span.grid");
  const cells = [...(grid?.children ?? [])];
  assert.deepEqual(
    cells.map((cell) => cell.textContent),
    ["Copy", "Copied"],
  );
  for (const cell of cells) {
    assert.ok(
      cell.className.includes("col-start-1") && cell.className.includes("row-start-1"),
      "both must occupy the same cell, or the grid stacks them into two rows",
    );
  }
  // The label is never removed — removing it is what makes a button resize.
  assert.equal(cells[0]?.getAttribute("aria-hidden"), "true");
  view.unmount();
});

test("a button with no confirmation grows no grid", async () => {
  const view = renderPanel(<Button>Save</Button>);
  await settle();
  assert.equal(view.container.querySelector("button > span.grid"), null);
  assert.equal(view.container.querySelector("button")?.textContent, "Save");
  view.unmount();
});

test("the confirmation is announced, not only drawn", async () => {
  const view = renderPanel(
    <Button confirmed confirmedLabel="Copied">
      Copy
    </Button>,
  );
  await settle();

  const status = view.container.querySelector('[role="status"]');
  assert.equal(status?.textContent, "Copied");
  view.unmount();
});

test("the tick draws itself while confirmed, and only then", async () => {
  const idle = renderPanel(
    <Button confirmed={false} confirmedLabel="Copied">
      Copy
    </Button>,
  );
  await settle();
  assert.equal(idle.container.querySelector("svg.tick-draw") === null, true);
  idle.unmount();

  const view = renderPanel(
    <Button confirmed confirmedLabel="Copied">
      Copy
    </Button>,
  );
  await settle();
  assert.equal(view.container.querySelector("svg.tick-draw") === null, false);
  view.unmount();
});

test("the live region exists before it has anything to say", async () => {
  // A region inserted already-populated is announced unreliably. It has to be
  // there, empty, so that the change is what gets read.
  const view = renderPanel(
    <Button confirmed={false} confirmedLabel="Copied">
      Copy
    </Button>,
  );
  await settle();

  const status = view.container.querySelector('[role="status"]');
  assert.ok(status, "the live region should be mounted while idle");
  assert.equal(status?.textContent, "");
  view.unmount();
});

test("a confirmation cleared immediately is still on screen long enough to read", async () => {
  const view = renderPanel(
    <Button confirmed confirmedLabel="Copied">
      Copy
    </Button>,
  );
  await settle();
  assert.equal(view.container.querySelector('[role="status"]')?.textContent, "Copied");

  view.rerender(
    <Button confirmed={false} confirmedLabel="Copied">
      Copy
    </Button>,
  );
  await settle();

  // Held: the minimum duration is the component's, not the caller's.
  assert.equal(view.container.querySelector('[role="status"]')?.textContent, "Copied");

  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, INDICATOR_MIN_DURATION_MS + 20));
  });
  assert.equal(view.container.querySelector('[role="status"]')?.textContent, "");
  view.unmount();
});

test("an action in flight supersedes the last one's answer", async () => {
  // A tick under a spinner would be reporting the wrong request.
  const view = renderPanel(
    <Button loading confirmed confirmedLabel="Copied">
      Copy
    </Button>,
  );
  await settle();

  assert.equal(view.container.querySelector('[role="status"]')?.textContent, "");
  assert.equal(view.container.querySelector("button")?.getAttribute("aria-busy"), "true");
  view.unmount();
});

test("a busy button keeps its name", async () => {
  // Pre-existing and asserted so it stays: `loading` must not hide the label,
  // because a control still has to be called something while it works.
  const view = renderPanel(<Button loading>Save</Button>);
  await settle();

  const label = view.container.querySelector("button > span");
  assert.equal(label?.textContent, "Save");
  assert.equal(label?.getAttribute("aria-hidden"), null);
  assert.ok(label?.className.includes("opacity-0"), "the label is hidden by opacity, not removed");
  view.unmount();
});

/**
 * `asChild`, which was declared, documented in the catalogue as *"use for a
 * Link that looks like a button"*, and threw for every caller.
 *
 * `Slot` takes one element child and this component handed it two or three —
 * the content span, the loading overlay, and the live region that is present
 * whether or not it is saying anything. The fix was not `Slottable` but
 * noticing that the extra children are exactly the things a link cannot have,
 * so they are refused at the type and the branch renders one child.
 *
 * This is the only place that branch runs. There is no catalogue cell for it:
 * `asChild` now refuses `loading` and `confirmed`, and Button declares both as
 * states, so an `as: ["button", "link"]` axis would have two cells that cannot
 * demonstrate what they are named for.
 */
test("asChild renders the caller's own element, carrying the button's classes", () => {
  const { container } = renderPanel(
    <Button asChild variant="outline" size="icon">
      <a href="/somewhere">go</a>
    </Button>,
  );

  const link = container.querySelector("a");
  assert.ok(link, "the child element is what renders");
  assert.equal(container.querySelector("button"), null, "and it is not wrapped in a button");
  assert.equal(link.getAttribute("href"), "/somewhere");
  // The classes are the whole point of the prop.
  assert.match(link.className, /ring-border-strong/);
  assert.match(link.className, /size-9/);
});

test("a slotted link is a link in the accessibility tree, not a button", () => {
  // The reason to use `asChild` at all rather than a button with an onClick:
  // a destination announces itself as one, and the browser gives it the
  // middle-click, the context menu and the status bar for free.
  const { container } = renderPanel(
    <Button asChild>
      <a href="/somewhere">go</a>
    </Button>,
  );

  const link = container.querySelector("a");
  assert.equal(link?.getAttribute("role"), null, "an <a href> is already a link");
  assert.equal(link?.getAttribute("aria-busy"), null);
  // `disabled` is not an anchor attribute, so it must not be forwarded: it
  // would style a control that still navigates.
  assert.equal(link?.hasAttribute("disabled"), false);
});

test("nothing the caller's element cannot carry is rendered beside it", () => {
  // The span, the overlay and the live region are what made Slot throw. One
  // child in, one child out.
  const { container } = renderPanel(
    <Button asChild>
      <a href="/somewhere">go</a>
    </Button>,
  );

  const link = container.querySelector("a");
  assert.equal(link?.children.length, 0, "no wrapper span");
  assert.equal(container.querySelector("[aria-live]"), null, "no live region");
  assert.equal(container.textContent, "go");
});
