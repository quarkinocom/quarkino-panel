import assert from "node:assert/strict";
import test from "node:test";

/**
 * `NationalIdInput`: drawn in the reader's digits, stored in Latin with
 * its leading zeros, and checked only once the tenth digit is in.
 *
 * The values are computed from the published check and belong to nobody.
 */
import * as React from "react";
import { fireEvent } from "@testing-library/react";

import { FormField } from "../../src/components/ui/form-field.tsx";
import { NationalIdInput } from "../../src/components/ui/national-id-input.tsx";
import { renderPanel } from "../support/render.tsx";

function Harness({ initial = "", onChange }: { initial?: string; onChange?: (v: string) => void }) {
  const [value, setValue] = React.useState(initial);
  return (
    <FormField label="National ID">
      <NationalIdInput
        value={value}
        onValueChange={(next) => {
          setValue(next);
          onChange?.(next);
        }}
      />
    </FormField>
  );
}

test("under fa the ID is drawn in Persian digits in the card's grouping", () => {
  const view = renderPanel(<Harness initial="0012345679" />, { locale: "fa" });
  const field = view.getByRole("textbox") as HTMLInputElement;
  assert.equal(field.value, "۰۰۱-۲۳۴۵۶۷-۹");
  assert.equal(field.placeholder, "۰۰۰-۰۰۰۰۰۰-۰");
  view.unmount();
});

test("under en it is drawn in Latin digits", () => {
  const view = renderPanel(<Harness initial="0012345679" />);
  assert.equal((view.getByRole("textbox") as HTMLInputElement).value, "001-234567-9");
  view.unmount();
});

test("typing Persian digits stores Latin ones, leading zeros kept", () => {
  const stored: string[] = [];
  const view = renderPanel(<Harness onChange={(v) => stored.push(v)} />, { locale: "fa" });
  const field = view.getByRole("textbox") as HTMLInputElement;
  fireEvent.change(field, { target: { value: "۰۰۱۲", selectionStart: 4 } });
  assert.equal(stored.at(-1), "0012");
  // The hyphen the template adds is stepped over: the caret lands after the
  // fourth digit, which is the fifth position in what is drawn.
  assert.equal(field.value, "۰۰۱-۲");
  assert.equal(field.selectionStart, 5);
  view.unmount();
});

test("a pasted ID is cleaned of separators and Persian digits", () => {
  for (const text of ["0012345679", "۰۰۱-۲۳۴۵۶۷-۹", " 001 234567 9 "]) {
    const stored: string[] = [];
    const view = renderPanel(<Harness onChange={(v) => stored.push(v)} />);
    fireEvent.paste(view.getByRole("textbox"), { clipboardData: { getData: () => text } });
    assert.equal(stored.at(-1), "0012345679", `pasted ${JSON.stringify(text)}`);
    view.unmount();
  }
});

test("the error waits for the tenth digit, then is announced", () => {
  const nine = renderPanel(<Harness initial="001234567" />);
  assert.equal(nine.getByRole("textbox").getAttribute("aria-invalid"), null);
  assert.equal(nine.getByRole("status").textContent, "");
  nine.unmount();

  const wrong = renderPanel(<Harness initial="0012345678" />);
  assert.equal(wrong.getByRole("textbox").getAttribute("aria-invalid"), "true");
  assert.match(wrong.getByRole("status").textContent ?? "", /check digit/);
  wrong.unmount();

  const right = renderPanel(<Harness initial="0012345679" />);
  assert.equal(right.getByRole("textbox").getAttribute("aria-invalid"), null);
  assert.equal(right.getByRole("status").textContent, "");
  right.unmount();
});
