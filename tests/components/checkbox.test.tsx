import assert from "node:assert/strict";
import test from "node:test";

/**
 * The claims `checkbox.tsx` makes that a reader cannot check by looking at it,
 * and one regression that shipped for months without anything noticing.
 *
 * Nothing here asserts a pixel. jsdom lays nothing out and loads no Tailwind,
 * so a computed colour would be a lie — the colours and the target size are
 * verified in the browser, and the arithmetic behind the target is in
 * `hit-slop.test.ts`. What is left is the part jsdom is actually good
 * at: what a screen reader is handed, and what a keyboard can reach.
 */
import * as React from "react";
import userEvent from "@testing-library/user-event";
import { Star } from "lucide-react";

import { setMediaQuery } from "../support/dom.ts";
import { renderPanel } from "../support/render.tsx";
import { Checkbox } from "../../src/components/ui/checkbox.tsx";
import { FormField } from "../../src/components/ui/form-field.tsx";

const ICONS = {
  icon: <Star aria-hidden="true" />,
  checkedIcon: <Star fill="currentColor" aria-hidden="true" />,
} as const;

test("an uncontrolled indeterminate checkbox draws the dash, not the tick", () => {
  // The regression. The component used to pick its glyph from
  // `props.checked === "indeterminate"`, which is only ever true for a
  // *controlled* checkbox — so this exact case rendered a tick while
  // `data-state` said indeterminate, and no gate could see it.
  //
  // Both glyphs are in the DOM now and `data-state` chooses between them, so
  // what is asserted is that the decision is no longer being made in JS from a
  // prop that may not be there.
  const view = renderPanel(<Checkbox defaultChecked="indeterminate" aria-label="Rows" />);
  const box = view.getByRole("checkbox", { name: "Rows" });

  assert.equal(box.getAttribute("data-state"), "indeterminate");
  assert.equal(box.getAttribute("aria-checked"), "mixed");
  assert.equal(box.querySelectorAll("svg").length, 2);
  view.unmount();
});

test("space toggles it, which is the only route an operator on a keyboard has", async () => {
  const user = userEvent.setup();
  const view = renderPanel(<Checkbox aria-label="Rows" />);
  const box = view.getByRole("checkbox", { name: "Rows" });

  assert.equal(box.getAttribute("aria-checked"), "false");
  // A real <button>, so Space and Enter are the platform's rather than a
  // handler somebody remembered to write — and not `tabindex="-1"`, which
  // would make it a control Tab skips.
  assert.equal(box.tagName, "BUTTON");
  assert.notEqual(box.getAttribute("tabindex"), "-1");

  box.focus();
  await user.keyboard(" ");
  assert.equal(box.getAttribute("aria-checked"), "true");
  view.unmount();
});

test("a card is named by its own contents, at one tab stop", () => {
  // The whole reason the root *is* the card rather than a <label> wrapped
  // round one: the thing you click, the thing that takes focus and the thing
  // that is announced are one element.
  const view = renderPanel(
    <Checkbox appearance="card">
      <span>Lindsey Curtis</span>
    </Checkbox>,
  );
  const card = view.getByRole("checkbox", { name: "Lindsey Curtis" });
  assert.equal(card.tagName, "BUTTON");
  assert.equal(view.container.querySelectorAll('[role="checkbox"]').length, 1);
  view.unmount();
});

test("an icon control draws both glyphs, so on and off differ in shape", () => {
  // One glyph recoloured would make hue the entire on/off signal. Both are
  // rendered and CSS hides one, which is also why neither is in the
  // accessibility tree — the label beside them is the name.
  const view = renderPanel(
    <Checkbox appearance="icon" {...ICONS}>
      Starred
    </Checkbox>,
  );
  const control = view.getByRole("checkbox", { name: "Starred" });
  assert.equal(control.querySelectorAll("svg").length, 2);
  view.unmount();
});

test("every appearance still takes its wiring from FormField", () => {
  // A control that assembles its own association is a control that can forget
  // one. Three appearances, one hook, and the error is announced in all three
  // or the red border is decoration.
  for (const control of [
    <Checkbox key="box" />,
    <Checkbox key="icon" appearance="icon" {...ICONS} />,
    <Checkbox key="card" appearance="card">
      <span>Lindsey Curtis</span>
    </Checkbox>,
  ]) {
    const view = renderPanel(
      <FormField label="Active" error="This does not look right." required>
        {control}
      </FormField>,
    );
    const box = view.container.querySelector('[role="checkbox"]');
    assert.ok(box);
    assert.equal(box.getAttribute("aria-invalid"), "true");
    // `checkbox` is one of the roles the attribute is defined for, so it lands
    // as the attribute rather than as the described note.
    assert.equal(box.getAttribute("aria-required"), "true");
    const describedBy = box.getAttribute("aria-describedby");
    assert.ok(describedBy);
    for (const id of describedBy.split(" ")) {
      assert.ok(view.container.ownerDocument.getElementById(id), `no element for ${id}`);
    }
    view.unmount();
  }
});

test("the extra tap target exists only where a finger is doing the pointing", () => {
  // Growing it for a mouse would overlap the next box in a dense row and turn
  // a correct click into the neighbour's. The size of the thing is not
  // asserted here — jsdom has no layout — only that it is absent by default
  // and present under a coarse pointer.
  const fine = renderPanel(<Checkbox aria-label="Rows" />);
  const fineControl = fine.getByRole("checkbox", { name: "Rows" });
  assert.equal(fineControl.querySelectorAll("span.absolute").length, 0);
  fine.unmount();

  setMediaQuery("(pointer: coarse)", true);
  const coarse = renderPanel(<Checkbox aria-label="Rows" />);
  const coarseControl = coarse.getByRole("checkbox", { name: "Rows" });
  assert.equal(coarseControl.querySelectorAll("span.absolute").length, 1);
  coarse.unmount();

  // A card is already the target. An expander there would reach outside the
  // card and take taps meant for the one below it.
  const card = renderPanel(
    <Checkbox appearance="card">
      <span>Lindsey Curtis</span>
    </Checkbox>,
  );
  assert.equal(
    card.getByRole("checkbox", { name: "Lindsey Curtis" }).querySelectorAll("span.absolute").length,
    0,
  );
  card.unmount();
  setMediaQuery("(pointer: coarse)", false);
});
