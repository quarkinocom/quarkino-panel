import assert from "node:assert/strict";
import test from "node:test";

/**
 * `CheckboxGroup`: several of a few, as a named fieldset whose boxes each
 * carry their own label and description.
 */
import * as React from "react";
import { fireEvent, screen } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { CheckboxGroup } from "../../src/components/ui/checkbox-group.tsx";
import { FormField } from "../../src/components/ui/form-field.tsx";
import { MultiSelectField } from "../../src/components/fields/MultiSelectField.tsx";

const options = [
  { value: "email", label: "Email", description: "To the address on file." },
  { value: "sms", label: "Text message" },
  { value: "push", label: "Push", disabled: true },
];

function Harness(props: { readOnly?: boolean; initial?: string[] }) {
  const [value, setValue] = React.useState<string[]>(props.initial ?? []);
  return (
    <>
      <CheckboxGroup
        legend="Channels"
        options={options}
        value={value}
        onValueChange={setValue}
        readOnly={props.readOnly}
      />
      <output>{value.join(",")}</output>
    </>
  );
}

const stored = (container: HTMLElement) => container.querySelector("output")!.textContent;

test("a fieldset named by its legend", () => {
  renderPanel(<Harness />);
  const group = screen.getByRole("group", { name: "Channels" });
  assert.equal(group.tagName, "FIELDSET");
});

test("each box is named by its own label and described by its own line", () => {
  renderPanel(<Harness />);
  const email = screen.getByRole("checkbox", { name: "Email" });
  const described = document.getElementById(email.getAttribute("aria-describedby")!);
  assert.equal(described?.textContent, "To the address on file.");
  assert.equal(
    screen.getByRole("checkbox", { name: "Text message" }).hasAttribute("aria-describedby"),
    false,
  );
});

test("the value keeps the options' order, whatever order they were ticked in", () => {
  const { container } = renderPanel(<Harness />);
  fireEvent.click(screen.getByRole("checkbox", { name: "Text message" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Email" }));
  assert.equal(stored(container), "email,sms");
  fireEvent.click(screen.getByRole("checkbox", { name: "Email" }));
  assert.equal(stored(container), "sms");
});

test("a disabled option cannot be ticked", () => {
  const { container } = renderPanel(<Harness />);
  const push = screen.getByRole("checkbox", { name: "Push" });
  assert.equal((push as HTMLButtonElement).disabled, true);
  fireEvent.click(push);
  assert.equal(stored(container), "");
});

test("read-only keeps every box reachable and refuses the change (shape 2)", () => {
  const { container } = renderPanel(<Harness readOnly initial={["sms"]} />);
  const sms = screen.getByRole("checkbox", { name: "Text message" }) as HTMLButtonElement;
  assert.equal(sms.getAttribute("aria-readonly"), "true");
  assert.equal(sms.disabled, false);
  fireEvent.click(sms);
  fireEvent.click(screen.getByRole("checkbox", { name: "Email" }));
  assert.equal(stored(container), "sms");
});

test("inside a FormField the label names the group, and the boxes keep ids of their own", () => {
  renderPanel(
    <FormField label="Channels" description="Where notices go.">
      <CheckboxGroup options={options} />
    </FormField>,
  );
  const group = screen.getByRole("group", { name: "Channels" });
  assert.equal(group.tagName, "FIELDSET");
  const ids = screen.getAllByRole("checkbox").map((box) => box.id);
  assert.equal(new Set(ids).size, ids.length, "no two boxes share an id");
  assert.ok(!ids.includes(group.id), "no box claims the field's id");
  // The field's description reaches the group.
  assert.match(group.getAttribute("aria-describedby") ?? "", /\S/);
});

const multi = (count: number) => ({
  key: "tags",
  type: "MULTISELECT",
  label: "Tags",
  required: false,
  config: {
    options: Array.from({ length: count }, (_, index) => ({
      value: `v${index}`,
      label: `Option ${index + 1}`,
    })),
  },
});

test("MultiSelectField: five options or fewer are a group, more are the combobox", () => {
  const five = renderPanel(
    <MultiSelectField
      field={multi(5)}
      value={[]}
      path="tags"
      onChange={() => {}}
      onBlur={() => {}}
    />,
  );
  assert.equal(five.container.querySelectorAll('[role="checkbox"]').length, 5);
  assert.equal(five.container.querySelector('[role="combobox"]'), null);
  five.unmount();

  const six = renderPanel(
    <MultiSelectField
      field={multi(6)}
      value={[]}
      path="tags"
      onChange={() => {}}
      onBlur={() => {}}
    />,
  );
  assert.ok(six.container.querySelector('[role="combobox"]'));
  assert.equal(six.container.querySelectorAll('[role="checkbox"]').length, 0);
});
