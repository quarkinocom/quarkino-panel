import assert from "node:assert/strict";
import test from "node:test";

/**
 * `CardNumberInput`: Luhn once complete, the bank as a label, the
 * browser's card autofill, and only six and four digits when read-only.
 *
 * The numbers pass or fail Luhn by construction and belong to no card.
 */
import * as React from "react";
import { fireEvent } from "@testing-library/react";

import { CardNumberInput } from "../../src/components/ui/card-number-input.tsx";
import { FormField } from "../../src/components/ui/form-field.tsx";
import { maskCardNumber } from "../../src/lib/locale/ir/identifiers.ts";
import { renderPanel } from "../support/render.tsx";

const VALID = "6037991234567893";

function Harness(props: {
  initial?: string;
  readOnly?: boolean;
  onChange?: (value: string) => void;
}) {
  const [value, setValue] = React.useState(props.initial ?? "");
  return (
    <FormField label="Card">
      <CardNumberInput
        value={value}
        readOnly={props.readOnly}
        onValueChange={(next) => {
          setValue(next);
          props.onChange?.(next);
        }}
      />
    </FormField>
  );
}

test("the browser's own card autofill is offered", () => {
  const view = renderPanel(<Harness />);
  assert.equal(view.getByRole("textbox").getAttribute("autocomplete"), "cc-number");
  view.unmount();
});

test("a valid card names its bank, and the error waits for the sixteenth digit", () => {
  const valid = renderPanel(<Harness initial={VALID} />);
  assert.equal(valid.getByRole("status").textContent, "Bank Melli Iran");
  assert.equal(valid.getByRole("textbox").getAttribute("aria-invalid"), null);
  valid.unmount();

  const fifteen = renderPanel(<Harness initial="603799123456789" />);
  assert.equal(fifteen.getByRole("textbox").getAttribute("aria-invalid"), null);
  fifteen.unmount();

  const wrong = renderPanel(<Harness initial="6037991234567894" />);
  assert.equal(wrong.getByRole("textbox").getAttribute("aria-invalid"), "true");
  assert.match(wrong.getByRole("status").textContent ?? "", /check digit/);
  wrong.unmount();
});

test("a pasted number is cleaned", () => {
  for (const text of ["6037-9912-3456-7893", "۶۰۳۷ ۹۹۱۲ ۳۴۵۶ ۷۸۹۳"]) {
    const stored: string[] = [];
    const view = renderPanel(<Harness onChange={(v) => stored.push(v)} />);
    fireEvent.paste(view.getByRole("textbox"), { clipboardData: { getData: () => text } });
    assert.equal(stored.at(-1), VALID, `pasted ${JSON.stringify(text)}`);
    view.unmount();
  }
});

test("read-only shows the first six and the last four, and nothing else of the number", () => {
  const view = renderPanel(<Harness initial={VALID} readOnly />);
  const field = view.getByRole("textbox") as HTMLInputElement;
  assert.equal(field.value, "6037 99•• •••• 7893");
  assert.equal(field.readOnly, true);
  // The eight hidden digits are nowhere in the rendered tree.
  assert.ok(!view.container.innerHTML.includes("123456"));
  view.unmount();
});

test("maskCardNumber refuses what is not a card number rather than guessing", () => {
  assert.equal(maskCardNumber("6037-9912-3456-7893"), "6037 99•• •••• 7893");
  assert.equal(maskCardNumber("603799"), null);
});
