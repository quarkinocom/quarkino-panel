import assert from "node:assert/strict";
import test from "node:test";

/**
 * `DateTimeInput`: the pairing of two pickers that already exist. What is held
 * here is the wiring: the group, the names, and the read-only shape.
 */
import * as React from "react";

import { renderPanel } from "../support/render.tsx";
import { DateTimeInput } from "../../src/components/ui/datetime-input.tsx";
import { FormField } from "../../src/components/ui/form-field.tsx";

function Harness(props: {
  initial?: string | null;
  readOnly?: boolean;
  disabled?: boolean;
  required?: boolean;
}) {
  const [value, setValue] = React.useState<string | null>(props.initial ?? null);
  return (
    <>
      <FormField label="Starts at" required={props.required}>
        <DateTimeInput
          value={value}
          onChange={setValue}
          readOnly={props.readOnly}
          disabled={props.disabled}
        />
      </FormField>
      <output>{value ?? "none"}</output>
    </>
  );
}

test("the group is the field, and the two triggers are named Date and Time", () => {
  const view = renderPanel(<Harness initial="2026-09-22T14:30" />);
  assert.ok(view.getByRole("group", { name: /Starts at/ }));
  assert.ok(view.getByRole("button", { name: /Date/ }));
  assert.ok(view.getByRole("button", { name: /Time/ }));
});

test("the chosen day and time are on the triggers", () => {
  const view = renderPanel(<Harness initial="2026-09-22T14:30" />);
  assert.match(view.getByRole("button", { name: /Date/ }).textContent ?? "", /Sep 22, 2026/);
  assert.match(view.getByRole("button", { name: /Time/ }).textContent ?? "", /2:30/);
});

test("the Persian panel reads the same value in Jalali, in the clock of the locale", () => {
  const view = renderPanel(<Harness initial="2026-09-22T14:30" />, { locale: "fa" });
  assert.match(view.getByRole("button", { name: /^تاریخ/ }).textContent ?? "", /۳۱ شهریور ۱۴۰۵/);
});

test("nothing chosen leaves the value empty", () => {
  const view = renderPanel(<Harness />);
  assert.equal(view.container.querySelector("output")!.textContent, "none");
});

test("read-only draws the reading into a focusable, read-only input", () => {
  const view = renderPanel(<Harness initial="2026-09-22T14:30" readOnly />);
  const box = view.getByRole("textbox", { name: /Starts at/ }) as HTMLInputElement;
  assert.equal(box.readOnly, true);
  assert.equal(box.disabled, false);
  assert.match(box.value, /Sep 22, 2026/);
  assert.match(box.value, /2:30/);
  assert.equal(view.queryByRole("button"), null);
});

test("disabled switches both triggers off", () => {
  const view = renderPanel(<Harness initial="2026-09-22T14:30" disabled />);
  for (const button of view.getAllByRole("button") as HTMLButtonElement[]) {
    assert.equal(button.disabled, true);
  }
});
