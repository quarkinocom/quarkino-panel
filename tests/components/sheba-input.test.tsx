import assert from "node:assert/strict";
import test from "node:test";

/**
 * `ShebaInput`: paste in any of the forms a Sheba arrives in, an error
 * only once all 24 digits are in, and the bank as a description.
 *
 * The values are computed from the published algorithm and belong to no real
 * account: Bank Melli's code 017 with invented digits, and a copy with one
 * check digit changed.
 */
import * as React from "react";
import { fireEvent } from "@testing-library/react";

import { FormField } from "../../src/components/ui/form-field.tsx";
import { ShebaInput } from "../../src/components/ui/sheba-input.tsx";
import { renderPanel } from "../support/render.tsx";

const VALID = "IR110170000000123456789001";
const MISTYPED = "IR120170000000123456789001";

function Harness({ initial = "", onChange }: { initial?: string; onChange?: (v: string) => void }) {
  const [value, setValue] = React.useState(initial);
  return (
    <FormField label="Sheba">
      <ShebaInput
        value={value}
        onValueChange={(next) => {
          setValue(next);
          onChange?.(next);
        }}
      />
    </FormField>
  );
}

const paste = (field: HTMLElement, text: string) =>
  fireEvent.paste(field, { clipboardData: { getData: () => text } });

test("a pasted Sheba is stored as IR and 24 digits, whatever it arrived as", () => {
  for (const text of [
    VALID,
    "110170000000123456789001",
    "IR11 0170 0000 0012 3456 7890 01",
    "IR۱۱۰۱۷۰۰۰۰۰۰۰۱۲۳۴۵۶۷۸۹۰۰۱",
    " ir11-0170-0000-0012-3456-7890-01 ",
  ]) {
    const stored: string[] = [];
    const view = renderPanel(<Harness onChange={(v) => stored.push(v)} />);
    paste(view.getByRole("textbox", { name: /Sheba/ }), text);
    assert.equal(stored.at(-1), VALID, `pasted ${JSON.stringify(text)}`);
    view.unmount();
  }
});

test("a valid Sheba names its bank in the description, and is not invalid", () => {
  const view = renderPanel(<Harness initial={VALID} />);
  const field = view.getByRole("textbox", { name: /Sheba/ });
  assert.equal(field.getAttribute("aria-invalid"), null);
  const status = view.getByRole("status");
  assert.equal(status.textContent, "Bank Melli Iran");
  assert.ok((field.getAttribute("aria-describedby") ?? "").split(" ").includes(status.id));
  view.unmount();
});

test("the error waits for the 24th digit", () => {
  const half = renderPanel(<Harness initial="IR1201700000" />);
  assert.equal(half.getByRole("textbox", { name: /Sheba/ }).getAttribute("aria-invalid"), null);
  assert.equal(half.getByRole("status").textContent, "");
  half.unmount();

  const wrong = renderPanel(<Harness initial={MISTYPED} />);
  assert.equal(wrong.getByRole("textbox", { name: /Sheba/ }).getAttribute("aria-invalid"), "true");
  assert.match(wrong.getByRole("status").textContent ?? "", /not make a valid Sheba/);
  wrong.unmount();
});

test("in Persian the bank's Persian name is the description", () => {
  const view = renderPanel(<Harness initial={VALID} />, { locale: "fa" });
  assert.equal(view.getByRole("status").textContent, "بانک ملی ایران");
  view.unmount();
});
