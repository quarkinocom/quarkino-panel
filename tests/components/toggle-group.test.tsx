import assert from "node:assert/strict";
import test from "node:test";

/**
 * The three claims `toggle-group.tsx` makes that a reader cannot check by
 * looking at it.
 *
 * The styling one is the reason this file exists. The component styles its
 * pressed state through `data-[state=on]` and its own comment says why —
 * Radix only sets `aria-pressed` for `type="multiple"`. That is an assertion
 * about a dependency's output, so it is asserted rather than believed: if a
 * future Radix ever emits `aria-pressed` for a single-choice group too, the
 * comment becomes wrong and nothing else in the repo would notice.
 */
import * as React from "react";

import { renderPanel } from "../support/render.tsx";
import { ToggleGroup, ToggleGroupItem } from "../../src/components/ui/toggle-group.tsx";

function Group({ type, disabled }: { type: "single" | "multiple"; disabled?: boolean }) {
  return type === "single" ? (
    <ToggleGroup type="single" defaultValue="list" disabled={disabled} aria-label="View">
      <ToggleGroupItem value="list">List</ToggleGroupItem>
      <ToggleGroupItem value="grid">Grid</ToggleGroupItem>
    </ToggleGroup>
  ) : (
    <ToggleGroup type="multiple" defaultValue={["list"]} disabled={disabled} aria-label="View">
      <ToggleGroupItem value="list">List</ToggleGroupItem>
      <ToggleGroupItem value="grid">Grid</ToggleGroupItem>
    </ToggleGroup>
  );
}

test("the two types are two different things to a screen reader", () => {
  const single = renderPanel(<Group type="single" />);
  const listRadio = single.getByRole("radio", { name: "List" });
  assert.equal(listRadio.getAttribute("aria-checked"), "true");
  // The point: no aria-pressed here at all, so styling on it would style
  // nothing. data-state is what both types share.
  assert.equal(listRadio.getAttribute("aria-pressed"), null);
  assert.equal(listRadio.getAttribute("data-state"), "on");
  single.unmount();

  const multiple = renderPanel(<Group type="multiple" />);
  const listButton = multiple.getByRole("button", { name: "List" });
  assert.equal(listButton.getAttribute("aria-pressed"), "true");
  assert.equal(listButton.getAttribute("data-state"), "on");
  multiple.unmount();
});

test("a label that only appears on hover is still a name to a screen reader", () => {
  // `revealLabel` clips the text with max-width and opacity. Neither removes it
  // from the accessibility tree -- which is the whole reason it is done that
  // way rather than with a conditional render. If this ever regresses, the
  // button becomes an unnamed glyph.
  const view = renderPanel(
    <ToggleGroup type="multiple" variant="pill" aria-label="Severity">
      <ToggleGroupItem value="info" icon={<svg />} revealLabel>
        Info
      </ToggleGroupItem>
    </ToggleGroup>,
  );
  assert.ok(view.getByRole("button", { name: "Info" }));
  view.unmount();
});

test("the group is one tab stop, whichever type it is", () => {
  // Written after the rendered DOM contradicted the first version of this
  // component's own doc comment, which claimed only the single-choice group
  // roamed. Both do: Radix gives the toolbar the same roving focus it gives
  // the radiogroup. Nine weekday buttons taking nine tab stops is what this
  // stops, and it is a fact about a dependency, so it is asserted here rather
  // than described in a comment.
  for (const type of ["single", "multiple"] as const) {
    const view = renderPanel(<Group type={type} />);
    const group = view.getByRole(type === "single" ? "radiogroup" : "toolbar", { name: "View" });
    assert.equal(group.getAttribute("tabindex"), "0");
    for (const item of group.querySelectorAll("button")) {
      assert.equal(item.getAttribute("tabindex"), "-1");
    }
    view.unmount();
  }
});

test("emphasis is the group's to decide, and the items cannot disagree", () => {
  // The item never receives `emphasis` as a prop -- it reads it from context.
  // That is the point: a segmented control with one solid pill and one tinted
  // one is two components pretending to be one. Asserted on the rendered class
  // rather than described, because the wiring is invisible at the call site.
  const view = renderPanel(
    <ToggleGroup type="single" variant="segmented" emphasis="solid" defaultValue="grid">
      <ToggleGroupItem value="grid">Grid</ToggleGroupItem>
      <ToggleGroupItem value="list">List</ToggleGroupItem>
    </ToggleGroup>,
  );
  for (const name of ["Grid", "List"]) {
    const cls = view.getByRole("radio", { name }).className;
    assert.ok(cls.includes("data-[state=on]:bg-foreground"), `${name} is not solid: ${cls}`);
    assert.ok(!cls.includes("data-[state=on]:bg-surface-raised"), `${name} kept the tint: ${cls}`);
    // Every hover style is scoped off, so nothing paints over the solid fill
    // when a pointer crosses the item that is already chosen.
    assert.ok(!/(^|\s)hover:/.test(cls), `${name} has an unscoped hover: ${cls}`);
  }
  view.unmount();
});

test("a sliding group paints once, and only where one item can be on", () => {
  // The indicator and the suppression are one decision: the item stops painting
  // its own pressed background *because* something else is painting it. If they
  // ever came apart, the chosen item would be invisible rather than merely
  // wrong, so both halves are asserted together.
  const single = renderPanel(
    <ToggleGroup type="single" variant="segmented" emphasis="solid" slide defaultValue="grid">
      <ToggleGroupItem value="grid">Grid</ToggleGroupItem>
      <ToggleGroupItem value="list">List</ToggleGroupItem>
    </ToggleGroup>,
  );
  const group = single.getByRole("radiogroup");
  assert.equal(group.querySelectorAll('[aria-hidden="true"]').length, 1);
  // First child, so the items paint over it without anything on the z scale.
  assert.equal(group.firstElementChild?.getAttribute("aria-hidden"), "true");
  assert.ok(
    single
      .getByRole("radio", { name: "Grid" })
      .className.includes("data-[state=on]:bg-transparent"),
  );
  single.unmount();

  // `type="multiple"` can have two items on, and one pill cannot be in two
  // places. It draws nothing and the items go back to painting themselves.
  const multiple = renderPanel(
    <ToggleGroup type="multiple" variant="segmented" slide defaultValue={["grid", "list"]}>
      <ToggleGroupItem value="grid">Grid</ToggleGroupItem>
      <ToggleGroupItem value="list">List</ToggleGroupItem>
    </ToggleGroup>,
  );
  const toolbar = multiple.getByRole("toolbar");
  assert.equal(toolbar.querySelectorAll('[aria-hidden="true"]').length, 0);
  assert.ok(!multiple.getByRole("button", { name: "Grid" }).className.includes("bg-transparent"));
  multiple.unmount();
});

test("a disabled group disables the items, not just itself", () => {
  const view = renderPanel(<Group type="multiple" disabled />);
  for (const name of ["List", "Grid"]) {
    assert.equal(view.getByRole("button", { name }).hasAttribute("disabled"), true);
  }
  view.unmount();
});
