import assert from "node:assert/strict";
import test from "node:test";

/**
 * `TranslationsInput`: a box per language, in that language's direction, as one
 * field.
 */
import * as React from "react";
import { fireEvent } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { FormField } from "../../src/components/ui/form-field.tsx";
import {
  TranslationsInput,
  type TranslationLocale,
} from "../../src/components/ui/translations-input.tsx";

const LOCALES: TranslationLocale[] = [
  { code: "fa", label: "فارسی", dir: "rtl" },
  { code: "en", label: "English", dir: "ltr" },
];

function Harness(props: {
  initial?: Record<string, string>;
  readOnly?: boolean;
  disabled?: boolean;
  multiline?: boolean;
  flagMissing?: boolean;
}) {
  const [value, setValue] = React.useState<Record<string, string>>(props.initial ?? {});
  return (
    <>
      <FormField label="Title">
        <TranslationsInput
          value={value}
          onChange={setValue}
          locales={LOCALES}
          readOnly={props.readOnly}
          disabled={props.disabled}
          multiline={props.multiline}
          flagMissing={props.flagMissing}
        />
      </FormField>
      <output>{JSON.stringify(value)}</output>
    </>
  );
}

const stored = (container: HTMLElement) =>
  JSON.parse(container.querySelector("output")!.textContent!) as Record<string, string>;

test("the group is the field and each box is its language, in that language's direction", () => {
  const view = renderPanel(<Harness />);
  assert.ok(view.getByRole("group", { name: /Title/ }));
  const fa = view.getByRole("textbox", { name: "فارسی" });
  const en = view.getByRole("textbox", { name: "English" });
  assert.equal(fa.getAttribute("dir"), "rtl");
  assert.equal(fa.getAttribute("lang"), "fa");
  assert.equal(en.getAttribute("dir"), "ltr");
});

test("typing in one language leaves the others, and the codes it was not given", () => {
  const view = renderPanel(<Harness initial={{ en: "Sale", de: "Angebot" }} />);
  fireEvent.change(view.getByRole("textbox", { name: "فارسی" }), { target: { value: "حراج" } });
  assert.deepEqual(stored(view.container), { en: "Sale", de: "Angebot", fa: "حراج" });
});

test("a language with nothing in it is flagged in words, and only when asked", () => {
  const flagged = renderPanel(<Harness initial={{ en: "Sale" }} flagMissing />);
  const fa = flagged.getByRole("textbox", { name: "فارسی" });
  const note = document.getElementById(fa.getAttribute("aria-describedby")!);
  assert.equal(note?.textContent, "Not written yet");
  assert.equal(
    flagged.getByRole("textbox", { name: "English" }).hasAttribute("aria-describedby"),
    false,
  );

  const quiet = renderPanel(<Harness initial={{ en: "Sale" }} />);
  assert.equal(quiet.queryByText("Not written yet"), null);
});

test("multiline draws a paragraph per language", () => {
  const view = renderPanel(<Harness multiline />);
  assert.equal(view.getByRole("textbox", { name: "English" }).tagName, "TEXTAREA");
});

test("read-only keeps every box focusable, and disabled switches them off", () => {
  const readOnly = renderPanel(<Harness initial={{ en: "Sale" }} readOnly />);
  for (const box of readOnly.getAllByRole("textbox") as HTMLInputElement[]) {
    assert.equal(box.readOnly, true);
    assert.equal(box.disabled, false);
  }
  const disabled = renderPanel(<Harness initial={{ en: "Sale" }} disabled />);
  for (const box of disabled.getAllByRole("textbox") as HTMLInputElement[]) {
    assert.equal(box.disabled, true);
  }
});
