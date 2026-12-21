import assert from "node:assert/strict";
import test from "node:test";

/**
 * `StateFlow`: a list a screen reader can read as sentences, a current state
 * named in words, and an edge to nowhere refused.
 */
import * as React from "react";

import { renderPanel } from "../support/render.tsx";
import { StateFlow } from "../../src/components/ui/state-flow.tsx";

const nodes = [
  { id: "paid", label: "Paid", tone: "info" as const },
  { id: "shipped", label: "Shipped", tone: "success" as const },
];
const edges = [{ from: "paid", to: "shipped", label: "Ship" }];

test("every move reads as text: cause, then where it leads", () => {
  const { container } = renderPanel(<StateFlow label="Order states" nodes={nodes} edges={edges} />);
  const list = container.querySelector("ol");
  assert.equal(list?.getAttribute("aria-label"), "Order states");
  const move = list?.querySelector("ul li");
  assert.equal(move?.textContent?.replace(/\s+/g, " ").trim(), "Ship leads to Shipped");
  // The arrow is the one glyph, and it is hidden from a reader.
  assert.equal(move?.querySelector("svg")?.getAttribute("aria-hidden"), "true");
});

test("the arrow flips under rtl and a state with no moves says so", () => {
  const { container } = renderPanel(<StateFlow label="Order states" nodes={nodes} edges={edges} />);
  assert.ok(container.querySelector("ul svg")?.classList.contains("rtl:rotate-180"));
  assert.match(container.textContent ?? "", /No further moves/);
});

test("the current state is named in words, not only by its border", () => {
  const { container } = renderPanel(
    <StateFlow label="Order states" nodes={nodes} edges={edges} current="paid" />,
  );
  const current = container.querySelector('[aria-current="true"]');
  assert.match(current?.textContent ?? "", /Paid/);
  assert.match(current?.textContent ?? "", /Current/);
});

test("an edge that names an unknown state is a caller bug", () => {
  assert.throws(() =>
    renderPanel(<StateFlow label="x" nodes={nodes} edges={[{ from: "paid", to: "nowhere" }]} />),
  );
});

test("it works under fa", () => {
  const { container } = renderPanel(<StateFlow label="x" nodes={nodes} edges={edges} />, {
    locale: "fa",
  });
  assert.match(container.textContent ?? "", /منتهی می‌شود به/);
});
