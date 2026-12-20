import assert from "node:assert/strict";
import test from "node:test";

import { fireEvent } from "@testing-library/react";
import * as React from "react";

import { Combobox } from "../../src/components/ui/combobox.tsx";
import { DatePicker } from "../../src/components/ui/date-picker.tsx";
import { FormField } from "../../src/components/ui/form-field.tsx";
import { Popover, PopoverContent, PopoverTrigger } from "../../src/components/ui/popover.tsx";
import { renderPanel } from "../support/render.tsx";

/**
 * A surface a control opens is named after what it is for, and after the
 * field it was opened from.
 *
 * Five surfaces shipped as bare "dialog" — the notification bell on every
 * admin route, and the pickers wherever a form used one. The accessibility
 * sweep holds the count at zero in a browser; this holds the *name*, which the
 * sweep does not read: `aria-dialog-name` passes for any non-empty string.
 */

/** The name an `aria-labelledby` list resolves to, the way accname joins it. */
function nameOf(dialog: Element): string {
  const ids = dialog.getAttribute("aria-labelledby")?.split(/\s+/) ?? [];
  return ids
    .map((id) => {
      const node = document.getElementById(id);
      assert.ok(node, `aria-labelledby names #${id}, which is not in the document`);
      // The required `*` is `aria-hidden`, and accname skips it.
      const copy = node.cloneNode(true) as HTMLElement;
      copy.querySelectorAll("[aria-hidden=true]").forEach((hidden) => hidden.remove());
      return copy.textContent?.trim() ?? "";
    })
    .join(" ");
}

const dialog = () => document.querySelector('[role="dialog"]');

test("a date picker in a field is named after the field, then what it is for", () => {
  const view = renderPanel(
    <FormField label="Due date" required>
      <DatePicker value={null} onValueChange={() => {}} />
    </FormField>,
  );
  fireEvent.click(view.container.querySelector("button")!);
  assert.equal(nameOf(dialog()!), "Due date Choose a date");
});

test("two date fields open two panels a screen reader can tell apart", () => {
  const view = renderPanel(
    <>
      <FormField label="Starts">
        <DatePicker value={null} onValueChange={() => {}} />
      </FormField>
      <FormField label="Ends">
        <DatePicker value={null} onValueChange={() => {}} />
      </FormField>
    </>,
  );
  const [first, second] = view.container.querySelectorAll("button");
  fireEvent.click(first!);
  const one = nameOf(dialog()!);
  fireEvent.keyDown(dialog()!, { key: "Escape" });
  fireEvent.click(second!);
  const two = nameOf(dialog()!);
  assert.equal(one, "Starts Choose a date");
  assert.equal(two, "Ends Choose a date");
});

test("outside a field it is named for what it is, in the reader's language", () => {
  const view = renderPanel(
    <DatePicker mode="range" value={{ from: null, to: null }} onValueChange={() => {}} />,
    {
      locale: "fa",
    },
  );
  fireEvent.click(view.container.querySelector("button")!);
  assert.equal(nameOf(dialog()!), "بازه را انتخاب کنید");
});

test("a combobox's list is named after its field too", () => {
  const view = renderPanel(
    <FormField label="Owner">
      <Combobox
        value={null}
        onValueChange={() => {}}
        options={[
          { value: "a", label: "Ada" },
          { value: "b", label: "Babbage" },
        ]}
      />
    </FormField>,
  );
  // ArrowDown is how a keyboard opens it; a click on the box does not.
  fireEvent.keyDown(view.container.querySelector('[role="combobox"]')!, { key: "ArrowDown" });
  const list = dialog();
  assert.ok(list, "the list did not open");
  assert.equal(nameOf(list), "Owner Options");
});

test("an unnamed panel says so in the console, and a named one does not", () => {
  const errors: string[] = [];
  const original = console.error;
  console.error = (...args: unknown[]) => errors.push(args.map(String).join(" "));
  try {
    const view = renderPanel(
      <Popover defaultOpen>
        <PopoverTrigger>open</PopoverTrigger>
        <PopoverContent>nothing names this</PopoverContent>
      </Popover>,
    );
    assert.ok(
      errors.some((message) => message.includes("no accessible name")),
      "an unnamed panel opened in silence",
    );
    view.unmount();

    errors.length = 0;
    renderPanel(
      <Popover defaultOpen>
        <PopoverTrigger>open</PopoverTrigger>
        <PopoverContent label="Columns">named</PopoverContent>
      </Popover>,
    );
    assert.deepEqual(
      errors.filter((message) => message.includes("no accessible name")),
      [],
    );
  } finally {
    console.error = original;
  }
});
