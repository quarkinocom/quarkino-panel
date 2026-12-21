import assert from "node:assert/strict";
import test from "node:test";

/**
 * `ColorInput`: the hex is the value, the swatch is a view of it, and the
 * picker is a real control with a name.
 */
import * as React from "react";
import { fireEvent } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { ColorInput } from "../../src/components/ui/color-input.tsx";
import { FormField } from "../../src/components/ui/form-field.tsx";

function Harness(props: {
  initial?: string;
  readOnly?: boolean;
  disabled?: boolean;
  required?: boolean;
}) {
  const [value, setValue] = React.useState(props.initial ?? "");
  return (
    <>
      <FormField label="Brand colour" required={props.required}>
        <ColorInput
          value={value}
          onChange={setValue}
          readOnly={props.readOnly}
          disabled={props.disabled}
        />
      </FormField>
      <output>{value}</output>
    </>
  );
}

const stored = (container: HTMLElement) => container.querySelector("output")!.textContent;

test("the box is named by the field and the picker by its own words", () => {
  const view = renderPanel(<Harness initial="#4F46E5" required />);
  const box = view.getByRole("textbox", { name: /Brand colour/ });
  assert.equal(box.getAttribute("dir"), "ltr");
  assert.equal(box.getAttribute("aria-required"), "true");
  assert.ok(view.getByLabelText("Pick a colour"));
});

test("a colour typed in shorthand settles into six upper-case digits on blur", () => {
  const view = renderPanel(<Harness />);
  const box = view.getByRole("textbox", { name: /Brand colour/ });
  fireEvent.change(box, { target: { value: "#4af" } });
  // Left alone while typing: it may be the start of a longer one.
  assert.equal(stored(view.container), "#4af");
  fireEvent.blur(box);
  assert.equal(stored(view.container), "#44AAFF");
});

test("Persian digits typed into the hex are folded to Latin", () => {
  const view = renderPanel(<Harness />);
  fireEvent.change(view.getByRole("textbox", { name: /Brand colour/ }), {
    target: { value: "#۴۴۴" },
  });
  assert.equal(stored(view.container), "#444");
});

test("text that is not a colour is kept and marked, never discarded", () => {
  const view = renderPanel(<Harness initial="#4F46" />);
  const box = view.getByRole("textbox", { name: /Brand colour/ });
  assert.equal(box.getAttribute("aria-invalid"), "true");
  fireEvent.blur(box);
  assert.equal(stored(view.container), "#4F46");
  fireEvent.change(box, { target: { value: "" } });
  assert.equal(box.getAttribute("aria-invalid"), null);
});

test("choosing in the picker writes the colour into the box", () => {
  const view = renderPanel(<Harness />);
  fireEvent.change(view.getByLabelText("Pick a colour"), { target: { value: "#112233" } });
  assert.equal(stored(view.container), "#112233");
  assert.equal(
    (view.getByRole("textbox", { name: /Brand colour/ }) as HTMLInputElement).value,
    "#112233",
  );
});

test("read-only and disabled offer no picker, and read-only stays focusable", () => {
  const readOnly = renderPanel(<Harness initial="#4F46E5" readOnly />);
  const box = readOnly.getByRole("textbox", { name: /Brand colour/ }) as HTMLInputElement;
  assert.equal(box.readOnly, true);
  assert.equal(box.disabled, false);
  assert.equal(readOnly.queryByLabelText("Pick a colour"), null);

  const disabled = renderPanel(<Harness initial="#4F46E5" disabled />);
  assert.equal(
    (disabled.getByRole("textbox", { name: /Brand colour/ }) as HTMLInputElement).disabled,
    true,
  );
  assert.equal(disabled.queryByLabelText("Pick a colour"), null);
});
