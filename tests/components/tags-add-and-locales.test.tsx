/**
 * A list of addresses has a `+ Add` that takes what is typed, and a value in
 * several languages opens on the reader's own.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent } from "@testing-library/react";

import { readerFirst } from "../../src/components/fields/TranslationsField.tsx";
import { TagsInput } from "../../src/components/ui/tags-input.tsx";
import { renderPanel } from "../support/render.tsx";

function Addresses({ addButton }: { addButton?: boolean }) {
  const [value, setValue] = React.useState<string[]>(["sales@example.test"]);
  return (
    <TagsInput aria-label="Emails" value={value} onValueChange={setValue} addButton={addButton} />
  );
}

test("+ Add takes the typed address as a chip", () => {
  const view = renderPanel(<Addresses addButton />, { locale: "fa" });
  const input = view.getByRole("textbox", { name: "Emails" });
  fireEvent.change(input, { target: { value: "ops@example.test" } });
  fireEvent.click(view.getByRole("button", { name: "افزودن" }));
  assert.ok(view.getByText("ops@example.test"));
  assert.equal((input as HTMLInputElement).value, "");
  view.unmount();
});

test("without addButton there is no button but the chips' own", () => {
  const view = renderPanel(<Addresses />);
  assert.equal(view.queryByRole("button", { name: "Add" }), null);
  view.unmount();
});

test("the reader's language comes first, the rest in their order", () => {
  const list = [
    { code: "en", label: "English" },
    { code: "fa", label: "فارسی" },
    { code: "ar", label: "العربية" },
  ];
  assert.deepEqual(
    readerFirst(list, "fa").map(({ code }) => code),
    ["fa", "en", "ar"],
  );
  assert.deepEqual(
    readerFirst(list, "en").map(({ code }) => code),
    ["en", "fa", "ar"],
  );
});
