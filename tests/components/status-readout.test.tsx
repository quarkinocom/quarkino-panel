import assert from "node:assert/strict";
import test from "node:test";

/**
 * What `StatusReadout` claims about itself that reading it cannot settle.
 *
 * Geometry is not here and cannot be: jsdom lays nothing out, so where the
 * panel lands was verified in a browser and the arithmetic behind the choice
 * has its own test. What is left is the half a screen reader and a keyboard
 * see — and that half is where the component the port came from had nothing at
 * all: it opened on hover, for a mouse, and said nothing to anyone else.
 */
import * as React from "react";
import userEvent from "@testing-library/user-event";

import { setMediaQuery } from "../support/dom.ts";
import { renderPanel } from "../support/render.tsx";
import { StatusReadout, type StatusReadoutItem } from "../../src/components/ui/status-readout.tsx";

const ITEMS: StatusReadoutItem[] = [
  { key: "state", label: "State", value: "Operational", tone: "success" },
  { key: "latency", label: "Latency", value: "24 ms" },
];

function panelOf(container: HTMLElement): HTMLElement {
  const panel = container.querySelector(".status-readout-panel");
  assert.ok(panel, "the panel is always in the document, open or not");
  return panel as HTMLElement;
}

test("the trigger names itself and says whether it is open", () => {
  const view = renderPanel(<StatusReadout label="Show status detail" items={ITEMS} />);
  const trigger = view.getByRole("button", { name: "Show status detail" });

  assert.equal(trigger.getAttribute("aria-expanded"), "false");
  const panel = panelOf(view.container);
  assert.equal(trigger.getAttribute("aria-controls"), panel.id);
  assert.notEqual(panel.id, "");
  view.unmount();
});

test("the closed panel is out of the accessibility tree, not out of the document", () => {
  // Both halves matter. Out of the tree, because a screen reader must not read
  // detail that is not on screen. Still in the document, because its height is
  // measured there and the closing transition needs something to close.
  const view = renderPanel(<StatusReadout label="Show status detail" items={ITEMS} />);
  const panel = panelOf(view.container);

  assert.ok(panel.hasAttribute("inert"));
  assert.equal(panel.querySelectorAll("dt").length, ITEMS.length);
  view.unmount();
});

test("the rows are a description list, in the order they were given", () => {
  const view = renderPanel(<StatusReadout label="Show status detail" items={ITEMS} />);
  const panel = panelOf(view.container);

  const labels = [...panel.querySelectorAll("dt")].map((node) => node.textContent);
  const values = [...panel.querySelectorAll("dd")].map((node) => node.textContent);
  assert.deepEqual(labels, ["State", "Latency"]);
  // The tone glyph is inside the value and carries no text of its own.
  assert.deepEqual(values, ["Operational", "24 ms"]);
  view.unmount();
});

test("a tone renders as a shape, and the shape is hidden from a screen reader", () => {
  // The glyph is StatusChip's, so `failed` is the same shape here as in a
  // table cell — and it is decorative in both, because the word is beside it.
  const view = renderPanel(
    <StatusReadout label="Show status detail" tone="danger" items={ITEMS} />,
  );
  const trigger = view.getByRole("button", { name: "Show status detail" });
  const glyph = trigger.querySelector("svg");

  assert.ok(glyph);
  assert.equal(glyph?.getAttribute("aria-hidden"), "true");
  view.unmount();
});

test("keyboard focus opens it, and Escape closes it without losing the focus", async () => {
  // The failure this exists for: the component this was ported from opened on
  // `mouseenter` only. Somebody arrowing through a page never reached it, and
  // nothing anywhere reported that.
  const user = userEvent.setup({ document });
  const view = renderPanel(<StatusReadout label="Show status detail" items={ITEMS} />);
  const trigger = view.getByRole("button", { name: "Show status detail" });

  await user.tab();
  assert.equal(document.activeElement, trigger);
  assert.equal(trigger.getAttribute("aria-expanded"), "true");
  assert.equal(panelOf(view.container).hasAttribute("inert"), false);

  await user.keyboard("{Escape}");
  assert.equal(trigger.getAttribute("aria-expanded"), "false");
  assert.equal(panelOf(view.container).hasAttribute("inert"), true);
  assert.equal(document.activeElement, trigger, "Escape closes the panel, not the focus");
  view.unmount();
});

test("focus leaving closes it", async () => {
  const user = userEvent.setup({ document });
  const view = renderPanel(
    <>
      <StatusReadout label="Show status detail" items={ITEMS} />
      <button type="button">Elsewhere</button>
    </>,
  );
  const trigger = view.getByRole("button", { name: "Show status detail" });

  await user.tab();
  assert.equal(trigger.getAttribute("aria-expanded"), "true");

  await user.tab();
  assert.equal(document.activeElement, view.getByRole("button", { name: "Elsewhere" }));
  assert.equal(trigger.getAttribute("aria-expanded"), "false");
  view.unmount();
});

test("a pointer that can hover does not also toggle on click", async () => {
  // Otherwise every click closes what the hover just opened, and the component
  // reads as broken to the one input device it was designed for.
  const user = userEvent.setup({ document });
  const view = renderPanel(<StatusReadout label="Show status detail" items={ITEMS} />);
  const trigger = view.getByRole("button", { name: "Show status detail" });

  await user.click(trigger);
  // The click focused it, which opens it — and did not then close it again.
  assert.equal(trigger.getAttribute("aria-expanded"), "true");
  view.unmount();
});

/**
 * Last in the file on purpose: `setMediaQuery` holds for everything after it,
 * and every test above is about the pointer that can hover.
 */
test("on a pointer that cannot hover, the trigger toggles", async () => {
  setMediaQuery("(pointer: coarse)", true);
  const user = userEvent.setup({ document });
  const view = renderPanel(<StatusReadout label="Show status detail" items={ITEMS} />);
  const trigger = view.getByRole("button", { name: "Show status detail" });

  // A tap, not a click: `user.click` is a *mouse*, and a mouse arriving over
  // the trigger is the hover path this component deliberately treats
  // differently. Simulating the wrong pointer here would have tested the
  // branch that does not run on the device the branch exists for.
  await user.pointer({ keys: "[TouchA]", target: trigger });
  assert.equal(trigger.getAttribute("aria-expanded"), "true");

  await user.pointer({ keys: "[TouchA]", target: trigger });
  assert.equal(
    trigger.getAttribute("aria-expanded"),
    "false",
    "a phone has no hover, so the tap has to be able to close it too",
  );
  view.unmount();
});
