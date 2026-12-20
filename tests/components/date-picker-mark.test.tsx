import assert from "node:assert/strict";
import test from "node:test";

import { fireEvent } from "@testing-library/react";
import * as React from "react";

import { DatePicker } from "../../src/components/ui/date-picker.tsx";
import { renderPanel } from "../support/render.tsx";

/**
 * The mark's two halves, and the contract that they arrive together.
 *
 * A mark that changes which day somebody picks — a closure, a price, a count —
 * has to be in the day's accessible name, and a mark that is decoration has to
 * be out of it. `dayMark` returns both, so a caller cannot supply one without
 * the other; these hold the wiring that makes that true.
 */

// `fireEvent`, not `node.click()`: a bare click dispatches the event but the
// state update it causes is never flushed, so the popover stays shut and every
// assertion below reports zero days.
const open = (view: ReturnType<typeof renderPanel>) => {
  fireEvent.click(view.container.querySelector("button")!);
};

// The calendar portals to the layer root, so it is never inside the render
// container — the trap `catalogue-overlay-states` records for every surface
// this repo opens.
const dayButtons = () =>
  [...document.querySelectorAll("table button[aria-label]")] as HTMLElement[];

test("the mark is handed the ISO day, which is the stored format", () => {
  const seen: string[] = [];
  const view = renderPanel(
    <DatePicker
      value="2026-03-21"
      onValueChange={() => {}}
      dayMark={(isoDay) => {
        seen.push(isoDay);
        return null;
      }}
    />,
  );
  open(view);
  assert.ok(seen.length > 0, "dayMark was never called");
  for (const day of seen) assert.match(day, /^\d{4}-\d{2}-\d{2}$/, `not an ISO day: ${day}`);
  view.unmount();
});

test("a marked day announces the mark; an unmarked one is unchanged", () => {
  const view = renderPanel(
    <DatePicker
      value="2026-03-21"
      onValueChange={() => {}}
      dayMark={(isoDay) => (isoDay === "2026-03-07" ? { node: "•", label: "Busy" } : null)}
    />,
  );
  open(view);
  const buttons = dayButtons();
  const marked = buttons.filter((b) => (b.getAttribute("aria-label") ?? "").includes("Busy"));
  assert.equal(marked.length, 1);
  // The whole date is still there — the mark is added to the name, not instead of it.
  assert.match(marked[0].getAttribute("aria-label") ?? "", /2026/);
  const unmarked = buttons.filter((b) => !(b.getAttribute("aria-label") ?? "").includes("Busy"));
  assert.ok(unmarked.length > 20, "only one day should carry the mark");
  view.unmount();
});

test("the drawn mark is hidden, because the name already says it", () => {
  // Drawn and announced are the same fact. A grid of thirty days that says
  // each one twice is what makes a calendar unreadable to a screen reader.
  const view = renderPanel(
    <DatePicker
      value="2026-03-21"
      onValueChange={() => {}}
      dayMark={() => ({ node: "•", label: "Busy" })}
    />,
  );
  open(view);
  const hidden = document.querySelectorAll("table button [aria-hidden='true']");
  assert.ok(hidden.length > 20, "the marks are not hidden from the tree");
  view.unmount();
});

test("without dayMark nothing about the grid changes", () => {
  const view = renderPanel(<DatePicker value="2026-03-21" onValueChange={() => {}} />);
  open(view);
  const buttons = dayButtons();
  assert.ok(buttons.length > 20);
  for (const button of buttons) {
    assert.doesNotMatch(button.getAttribute("aria-label") ?? "", /—/);
    assert.equal(button.querySelector("[aria-hidden='true']"), null);
  }
  view.unmount();
});
