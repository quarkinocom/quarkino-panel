import assert from "node:assert/strict";
import test from "node:test";

/**
 * `RangeInput`: two numbers, either of which may stay open, as one field.
 */
import * as React from "react";
import { fireEvent } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { FormField } from "../../src/components/ui/form-field.tsx";
import { RangeInput, type NumberRange } from "../../src/components/ui/range-input.tsx";

function Harness(props: {
  initial?: NumberRange;
  readOnly?: boolean;
  disabled?: boolean;
  unit?: string;
}) {
  const [value, setValue] = React.useState<NumberRange>(props.initial ?? { from: null, to: null });
  return (
    <>
      <FormField label="Order size">
        <RangeInput
          value={value}
          onChange={setValue}
          readOnly={props.readOnly}
          disabled={props.disabled}
          unit={props.unit}
        />
      </FormField>
      <output>{JSON.stringify(value)}</output>
    </>
  );
}

const stored = (container: HTMLElement) =>
  JSON.parse(container.querySelector("output")!.textContent!) as NumberRange;

test("the group is the field and each end is named by its own word", () => {
  const view = renderPanel(<Harness />);
  assert.ok(view.getByRole("group", { name: /Order size/ }));
  assert.ok(view.getByRole("textbox", { name: "From" }));
  assert.ok(view.getByRole("textbox", { name: "To" }));
});

test("an end left empty is open, not zero", () => {
  const view = renderPanel(<Harness initial={{ from: 10, to: 50 }} />);
  fireEvent.change(view.getByRole("textbox", { name: "To" }), { target: { value: "" } });
  assert.deepEqual(stored(view.container), { from: 10, to: null });
});

test("Persian digits are read, and the value is a number", () => {
  const view = renderPanel(<Harness />, { locale: "fa" });
  fireEvent.change(view.getByRole("textbox", { name: "از" }), { target: { value: "۱۲۰" } });
  assert.deepEqual(stored(view.container), { from: 120, to: null });
});

test("a start past the end marks both boxes and says so in words", () => {
  const view = renderPanel(<Harness initial={{ from: 90, to: 20 }} />);
  for (const name of ["From", "To"]) {
    const box = view.getByRole("textbox", { name });
    assert.equal(box.getAttribute("aria-invalid"), "true");
    const note = document.getElementById(box.getAttribute("aria-describedby")!.split(" ").pop()!);
    assert.equal(note?.textContent, "The start must not be above the end.");
  }
});

test("equal ends are a range of one, not an error", () => {
  const view = renderPanel(<Harness initial={{ from: 20, to: 20 }} />);
  assert.equal(view.getByRole("textbox", { name: "From" }).getAttribute("aria-invalid"), null);
});

test("a unit is read with each end", () => {
  const view = renderPanel(<Harness unit="MB" />);
  const box = view.getByRole("textbox", { name: "From" });
  const described = box
    .getAttribute("aria-describedby")!
    .split(" ")
    .map((id) => document.getElementById(id)?.textContent);
  assert.deepEqual(described, ["MB"]);
});

test("read-only keeps both boxes focusable; disabled switches them off", () => {
  const readOnly = renderPanel(<Harness initial={{ from: 1, to: 2 }} readOnly />);
  for (const box of readOnly.getAllByRole("textbox") as HTMLInputElement[]) {
    assert.equal(box.readOnly, true);
    assert.equal(box.disabled, false);
  }
  const disabled = renderPanel(<Harness initial={{ from: 1, to: 2 }} disabled />);
  for (const box of disabled.getAllByRole("textbox") as HTMLInputElement[]) {
    assert.equal(box.disabled, true);
  }
});

test("an error on the field is said on both inputs, not on the group", () => {
  const view = renderPanel(
    <FormField label="Order size" error="Too wide.">
      <RangeInput value={{ from: 1, to: 9 }} onChange={() => {}} />
    </FormField>,
  );
  for (const box of view.getAllByRole("textbox")) {
    assert.equal(box.getAttribute("aria-invalid"), "true");
  }
  const group = view.getByRole("group", { name: /Order size/ });
  assert.equal(group.hasAttribute("aria-invalid"), false);
});
