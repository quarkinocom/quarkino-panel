import assert from "node:assert/strict";
import test from "node:test";

/**
 * `Input`'s adornments, and what each kind owes a screen reader.
 *
 * The kind is a declaration rather than something guessed from the node, and
 * these are the three claims that follow from it. A unit is described, a glyph
 * is not in the tree, and an action keeps its own name. Layout, the ring and the
 * sides in each direction are measured in a browser, because jsdom lays nothing
 * out.
 */
import * as React from "react";

import { fireEvent } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { FormField } from "../../src/components/ui/form-field.tsx";
import { Input } from "../../src/components/ui/input.tsx";

test("a unit joins the description, ahead of the field's own hint", () => {
  const view = renderPanel(
    <FormField label="Size" description="Up to the plan's limit">
      <Input end={{ text: "MB" }} defaultValue="250" />
    </FormField>,
  );
  const field = view.getByRole("textbox", { name: "Size" });
  const described = (field.getAttribute("aria-describedby") ?? "")
    .split(" ")
    .map((id) => view.container.ownerDocument.getElementById(id)?.textContent);
  assert.deepEqual(described, ["MB", "Up to the plan's limit"]);
});

test("a glyph is decoration: hidden, and never in the description", () => {
  const view = renderPanel(
    <FormField label="Search">
      <Input start={{ icon: <svg data-glyph="" /> }} />
    </FormField>,
  );
  const glyph = view.container.querySelector("[data-glyph]")!;
  assert.equal(glyph.parentElement?.getAttribute("aria-hidden"), "true");
  const field = view.getByRole("textbox", { name: "Search" });
  assert.equal(field.getAttribute("aria-describedby"), null);
});

test("an action keeps its name, and pressing it does not move focus to the field", () => {
  const view = renderPanel(
    <FormField label="Name">
      <Input end={{ action: <button type="button">Clear</button> }} />
    </FormField>,
  );
  const clear = view.getByRole("button", { name: "Clear" });
  const field = view.getByRole("textbox", { name: "Name" });
  assert.equal(fireEvent.pointerDown(clear), true, "the action's press was cancelled");
  assert.notEqual(view.container.ownerDocument.activeElement, field);
});

test("pressing the box beside the text puts the caret in the field", () => {
  const view = renderPanel(
    <FormField label="Size">
      <Input end={{ text: "MB" }} />
    </FormField>,
  );
  const unit = view.getByText("MB");
  const field = view.getByRole("textbox", { name: "Size" });
  fireEvent.pointerDown(unit);
  assert.equal(view.container.ownerDocument.activeElement, field);
});

test("without an adornment the input is the box, exactly as before", () => {
  const view = renderPanel(
    <FormField label="Name">
      <Input className="marker" />
    </FormField>,
  );
  const field = view.getByRole("textbox", { name: "Name" });
  assert.ok(field.classList.contains("marker"), "className no longer reaches the input");
  assert.ok(field.classList.contains("h-11"));
});

test("with an adornment, className styles the box and dir stays on the input", () => {
  const view = renderPanel(
    <FormField label="Amount">
      <Input className="marker" dir="ltr" end={{ text: "Toman" }} />
    </FormField>,
  );
  const field = view.getByRole("textbox", { name: "Amount" });
  assert.ok(field.parentElement?.classList.contains("marker"));
  assert.equal(field.getAttribute("dir"), "ltr");
  assert.equal(field.parentElement?.getAttribute("dir"), null);
});

/**
 * `valueStart` (the NumberInput alignment under `fa`). Where the value lands is
 * a browser measurement; what jsdom can hold is that the rule reaches the
 * `<input>` in both shapes. With an adornment `className` goes to the group, and
 * an `<input>` does not inherit `text-align`, which is why this is a prop.
 */
test("a page-start value puts its rule on the input itself, with or without a unit", () => {
  const bare = renderPanel(<Input aria-label="Bare" dir="ltr" valueStart="page" />);
  const input = bare.getByRole("textbox", { name: "Bare" });
  assert.ok(input.className.includes("within-rtl:text-end"), input.className);
  bare.unmount();

  const grouped = renderPanel(
    <Input aria-label="Grouped" dir="ltr" valueStart="page" end={{ text: "MB" }} />,
  );
  const inner = grouped.getByRole("textbox", { name: "Grouped" });
  assert.ok(inner.className.includes("within-rtl:text-end"), inner.className);
  assert.equal(inner.parentElement!.className.includes("within-rtl:text-end"), false);
});

test("the platform's own start is the default, and a field with no dir of its own needs nothing", () => {
  const own = renderPanel(<Input aria-label="Own" dir="ltr" />);
  assert.doesNotMatch(own.getByRole("textbox", { name: "Own" }).className, /within-(rtl|ltr):/);
  own.unmount();

  const plain = renderPanel(<Input aria-label="Plain" valueStart="page" />);
  assert.doesNotMatch(plain.getByRole("textbox", { name: "Plain" }).className, /within-(rtl|ltr):/);
});
