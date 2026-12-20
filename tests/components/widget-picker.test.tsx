/**
 * Five decisions rather than a layout, and the first is what this does *not* do.
 */
import * as React from "react";
import assert from "node:assert/strict";
import test from "node:test";

import { fireEvent, screen } from "@testing-library/react";

import { WidgetPicker } from "../../src/components/ui/widget-picker.tsx";
import type { WidgetCatalogEntry } from "../../src/lib/dashboard/types.ts";
import { renderPanel } from "../support/render.tsx";

const entry = (over: Partial<WidgetCatalogEntry>): WidgetCatalogEntry => ({
  key: "k",
  title: "T",
  category: "work",
  kind: "stat",
  sizes: ["S"],
  defaultSize: "S",
  ...over,
});

// The second category's first member arrives *after* a member of the first, so
// a fixture that had been pre-sorted could not tell grouping from sorting.
const ENTRIES = [
  entry({ key: "a", title: "Alpha", category: "work" }),
  entry({ key: "z", title: "Zulu", category: "system" }),
  entry({ key: "m", title: "Mike", category: "work" }),
];

test("groups are the server's order, not alphabetical, and neither are their members", () => {
  const view = renderPanel(
    <WidgetPicker entries={ENTRIES} added={[]} onAdd={() => {}} onRemove={() => {}} />,
  );
  const headings = [...view.container.querySelectorAll("h3")].map((h) => h.textContent);
  assert.deepEqual(headings, ["work", "system"], "sorted would have put system first");

  const titles = [...view.container.querySelectorAll("li p:first-child")].map((p) => p.textContent);
  assert.deepEqual(titles, ["Alpha", "Mike", "Zulu"]);
});

test("an added widget stays in the list saying so, rather than disappearing", () => {
  renderPanel(
    <WidgetPicker entries={ENTRIES} added={["a"]} onAdd={() => {}} onRemove={() => {}} />,
  );
  // The panel doubles as the inventory. A widget that vanishes the moment it is
  // added leaves the operator wondering whether it worked.
  assert.ok(screen.getByText("Alpha"));
  assert.ok(screen.getByRole("button", { name: /remove alpha/i }));
  assert.equal(screen.queryByRole("button", { name: /add alpha/i }), null);
});

test("removing something with no stored settings does not ask", () => {
  const removed: string[] = [];
  renderPanel(
    <WidgetPicker
      entries={ENTRIES}
      added={["a"]}
      onAdd={() => {}}
      onRemove={(key) => removed.push(key)}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: /remove alpha/i }));
  // A confirm dialog on a lossless action trains people to click through the
  // ones that matter, and this one is a single click to put back.
  assert.deepEqual(removed, ["a"]);
});

test("removing something that has settings asks first, and names what is lost", () => {
  const removed: string[] = [];
  renderPanel(
    <WidgetPicker
      entries={ENTRIES}
      added={["a"]}
      hasSettings={(key) => key === "a"}
      onAdd={() => {}}
      onRemove={(key) => removed.push(key)}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: /remove alpha/i }));
  assert.deepEqual(removed, [], "nothing happened yet");
  // `[\s\S]` rather than the `s` flag: the tests' tsconfig targets below
  // es2018 and the flag is a compile error there.
  assert.ok(screen.getByText(/Alpha[\s\S]*settings you have changed/));
});

test("the cap is stated before it is hit, and Add is off rather than answering with a 400", () => {
  renderPanel(
    <WidgetPicker entries={ENTRIES} added={["a"]} max={1} onAdd={() => {}} onRemove={() => {}} />,
  );
  assert.ok(
    screen.getByText(/holds 1 card\./i),
    "the number comes from the contract's own cap, and one card is not '1 cards'",
  );
  assert.equal(screen.getByRole("button", { name: /add zulu/i }).hasAttribute("disabled"), true);
  // Removal still works at the cap — that is the way out of it.
  assert.ok(screen.getByRole("button", { name: /remove alpha/i }));
});

test("an empty catalogue is a fact about this operator, and is not an EmptyState", () => {
  const view = renderPanel(
    <WidgetPicker entries={[]} added={[]} onAdd={() => {}} onRemove={() => {}} />,
  );
  assert.ok(screen.getByText(/access level simply does not include/i));
  // `EmptyState` requires an action in its type, deliberately — "an empty list
  // is a place to put the button that fills it". There is nothing this operator
  // can do about their own role, so offering them a button would be the lie,
  // and adding an opt-out variant would weaken that rule for every other
  // caller. A sentence stating a condition is an Alert.
  assert.equal(view.container.querySelector("[data-slot=empty-state]"), null);
});

test("a catalogue that failed to load is not an empty one", () => {
  let retried = 0;
  renderPanel(
    <WidgetPicker
      entries={[]}
      added={[]}
      error
      onRetry={() => (retried += 1)}
      onAdd={() => {}}
      onRemove={() => {}}
    />,
  );
  assert.equal(screen.queryByText(/access level/i), null, "an error must not read as an absence");
  fireEvent.click(screen.getByRole("button", { name: /try again|retry/i }));
  assert.equal(retried, 1);
});
