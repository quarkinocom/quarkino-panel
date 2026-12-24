/**
 * Plain text that is sent rather than shown: a menu of fixed pieces put in at
 * the caret, and a count in the units the destination bills by.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { TextField } from "../../src/components/fields/TextField.tsx";
import { TextareaField } from "../../src/components/fields/TextareaField.tsx";
import { FormField } from "../../src/components/ui/form-field.tsx";
import type { FieldMetadata } from "../../src/lib/forms/types.ts";

/** A hang fails here, named, instead of holding the whole suite open. */
const LIMIT = 20_000;

const INSERT = [
  { key: "name", label: "{{name}}", text: "{{name}}" },
  { key: "code", label: "{{code}}", text: "{{code}}" },
];

function Harness({
  field,
  initial = "",
  control: Control = TextareaField,
}: {
  field: FieldMetadata;
  initial?: string;
  control?: typeof TextareaField;
}) {
  const [value, setValue] = React.useState(initial);
  return (
    <FormField label={field.label}>
      <Control field={field} value={value} path={field.key} onBlur={() => {}} onChange={setValue} />
    </FormField>
  );
}

async function choose(menu: string, item: string) {
  fireEvent.keyDown(await screen.findByRole("button", { name: menu }), { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: item }));
}

test(
  "a piece of text goes in where the caret was, and the caret after it",
  { timeout: LIMIT },
  async () => {
    renderPanel(
      <Harness
        initial="Hello , thanks"
        field={{
          key: "body",
          type: "TEXTAREA",
          label: "Body",
          required: false,
          config: { insert: INSERT, insertLabel: "Insert a variable" },
        }}
      />,
    );
    const box = screen.getByRole("textbox", { name: "Body" }) as HTMLTextAreaElement;
    act(() => box.setSelectionRange(6, 6));
    await choose("Insert a variable", "{{name}}");
    assert.equal(box.value, "Hello {{name}}, thanks");
    // Focus comes back once the menu has closed, with the caret after the text.
    // `assert.ok` on the comparison: a failing `assert.equal` on two DOM nodes
    // inspects the whole document to print them.
    await waitFor(() => assert.ok(document.activeElement === box));
    assert.equal(box.selectionStart, "Hello {{name}}".length);
  },
);

test(
  "a single line takes insertions too, replacing what was selected",
  { timeout: LIMIT },
  async () => {
    renderPanel(
      <Harness
        control={TextField}
        initial="Order ORDER"
        field={{
          key: "subject",
          type: "TEXT",
          label: "Subject",
          required: false,
          config: { insert: INSERT },
        }}
      />,
    );
    const line = screen.getByRole("textbox", { name: "Subject" }) as HTMLInputElement;
    act(() => line.setSelectionRange(6, 11));
    await choose("Insert", "{{code}}");
    assert.equal(line.value, "Order {{code}}");
  },
);

test(
  "a piece of text with a description is still called by its label",
  { timeout: LIMIT },
  async () => {
    renderPanel(
      <Harness
        field={{
          key: "body",
          type: "TEXTAREA",
          label: "Body",
          required: false,
          config: {
            insert: [
              { key: "total", label: "{{total}}", text: "{{total}}", description: "e.g. 120" },
            ],
            insertLabel: "Insert a variable",
          },
        }}
      />,
    );
    fireEvent.keyDown(await screen.findByRole("button", { name: "Insert a variable" }), {
      key: "Enter",
    });
    const item = await screen.findByRole("menuitem", { name: "{{total}}" });
    const about = document.getElementById(item.getAttribute("aria-describedby") ?? "");
    assert.equal(about?.textContent, "e.g. 120");
    fireEvent.click(item);
    const box = screen.getByRole("textbox", { name: "Body" }) as HTMLTextAreaElement;
    assert.equal(box.value, "{{total}}");
  },
);

test("read-only offers nothing to insert", { timeout: LIMIT }, () => {
  renderPanel(
    <Harness
      initial="Fixed"
      field={{
        key: "body",
        type: "TEXTAREA",
        label: "Body",
        required: false,
        readOnly: true,
        config: { insert: INSERT },
      }}
    />,
  );
  assert.ok(screen.queryByRole("button", { name: "Insert" }) === null);
});

test("a text message is counted in the messages it is sent as", { timeout: LIMIT }, async () => {
  const field: FieldMetadata = {
    key: "body",
    type: "TEXTAREA",
    label: "Body",
    required: false,
    config: {
      measure: "sms",
      cutAt: 480,
      smsParts: { gsm7: { single: 160, each: 153 }, ucs2: { single: 70, each: 67 } },
    },
  };
  renderPanel(<Harness field={field} initial={"a".repeat(161)} />);
  assert.ok(await screen.findByText("161 characters · 2 text messages"));
  assert.ok(screen.getByText(/^Latin letters only: one message holds 160 characters, or 153/));
  const box = screen.getByRole("textbox", { name: "Body" });
  // The line is the field's description, so it is read with the field.
  assert.ok(box.getAttribute("aria-describedby")?.length);

  // One Persian letter sends all of it as UCS-2: seventy to a message.
  fireEvent.change(box, { target: { value: "سلام، سفارش شما ثبت شد." } });
  assert.ok(screen.getByText("23 characters · one text message"));
  assert.ok(screen.getByText(/^With Persian letters or emoji, one message holds 70 characters/));

  fireEvent.change(box, { target: { value: "س".repeat(481) } });
  assert.ok(screen.getByText("Longer than 480 characters: the rest is cut off when it is sent."));
});

test(
  "a text message whose part sizes are not known is counted in characters, and still cut",
  { timeout: LIMIT },
  async () => {
    renderPanel(
      <Harness
        initial={"a".repeat(161)}
        field={{
          key: "body",
          type: "TEXTAREA",
          label: "Body",
          required: false,
          config: { measure: "sms", cutAt: 170 },
        }}
      />,
    );
    // No count of messages from figures nobody gave.
    assert.ok(await screen.findByText("161 characters"));
    assert.ok(screen.queryByText(/text messages?$/) === null);
    assert.ok(screen.queryByText(/^Latin letters only/) === null);
    const box = screen.getByRole("textbox", { name: "Body" });
    fireEvent.change(box, { target: { value: "a".repeat(171) } });
    // Shown under the box, and said once as it happens.
    assert.equal(
      screen.getAllByText("Longer than 170 characters: the rest is cut off when it is sent.")
        .length,
      2,
    );
  },
);

test(
  "a destination with no stated limit is counted in characters",
  { timeout: LIMIT },
  async () => {
    renderPanel(
      <Harness
        initial="Your order is on its way"
        field={{
          key: "body",
          type: "TEXTAREA",
          label: "Body",
          required: false,
          config: { measure: "length" },
        }}
      />,
    );
    assert.ok(await screen.findByText("24 characters"));
  },
);
