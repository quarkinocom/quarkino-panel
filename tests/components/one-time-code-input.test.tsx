import assert from "node:assert/strict";
import test from "node:test";

/**
 * What `OneTimeCodeInput` hands a screen reader, which is the whole of the
 * issue's own question and the one claim a picture of six boxes cannot settle.
 *
 * Nothing here asserts a pixel. jsdom lays nothing out and loads no Tailwind,
 * so the wrapping row, the fade and the caret are verified in a browser; the
 * value rules are in `one-time-code-value.test.ts`. What is left is what jsdom
 * is good at: how many controls there are, what they are called, and what the
 * boxes contribute to the accessibility tree — which is exactly where the
 * source blocks and shadcn's own wrapper stop.
 */
import * as React from "react";

import { renderPanel } from "../support/render.tsx";
import { FormField } from "../../src/components/ui/form-field.tsx";
import { OneTimeCodeInput } from "../../src/components/ui/one-time-code-input.tsx";

/** The controlled shell every case here needs, since the component takes no internal value. */
function Harness(props: Partial<React.ComponentProps<typeof OneTimeCodeInput>>) {
  const [value, setValue] = React.useState(props.value ?? "");
  return (
    <FormField label="Verification code" error={props.invalid ? "Wrong code" : undefined}>
      <OneTimeCodeInput {...props} value={value} onChange={setValue} />
    </FormField>
  );
}

test("six boxes are one control, and the boxes are not in the tree", () => {
  const view = renderPanel(<Harness value="482915" />);

  // The claim the issue makes and the package only half keeps: one input.
  const boxes = view.container.querySelectorAll("input");
  assert.equal(boxes.length, 1);

  const field = view.getByRole("textbox", { name: /Verification code/ });
  assert.equal(field, boxes[0]);
  assert.equal(field.getAttribute("autocomplete"), "one-time-code");

  /**
   * And the other half, which neither source block nor shadcn's own
   * `input-otp` wrapper does: the drawn row is hidden. Without this the code
   * is in the accessibility tree twice — once as the field's value and once as
   * six stray characters — which is the "six boxes" outcome arriving by a
   * different door.
   */
  const drawn = view.container.querySelector('[aria-hidden="true"]');
  assert.ok(drawn, "the drawn row of boxes must be aria-hidden");
  assert.equal(drawn.textContent, "482915");
  view.unmount();
});

test("the field says how long the code is, because nothing else does", () => {
  // `maxlength` is not announced by anything, so "enter the code" is all a
  // screen reader gets unless the component says the rest.
  const view = renderPanel(<Harness />);
  const field = view.getByRole("textbox", { name: /Verification code/ });

  const described = (field.getAttribute("aria-describedby") ?? "")
    .split(" ")
    .filter(Boolean)
    .map((id) => view.container.ownerDocument.getElementById(id)?.textContent)
    .join(" ");

  assert.match(described, /6-digit code/);
  view.unmount();
});

test("an alphanumeric code asks for a keyboard that can type one", () => {
  const numeric = renderPanel(<Harness />);
  assert.equal(
    numeric.getByRole("textbox", { name: /Verification code/ }).getAttribute("inputmode"),
    "numeric",
  );
  numeric.unmount();

  // `input-otp` defaults to `numeric` whatever it was given, which on a phone
  // is a keypad that cannot type half of this code.
  const letters = renderPanel(<Harness mode="alphanumeric" />);
  const field = letters.getByRole("textbox", { name: /Verification code/ });
  assert.equal(field.getAttribute("inputmode"), "text");
  assert.match(field.getAttribute("aria-describedby") ?? "", /\S/);
  letters.unmount();
});

test("read-only is the platform's attribute, not a fade", () => {
  // The earlier distinction, and `FormField`'s language: the value stays in the tab
  // order, selectable and copyable, and only the typing stops.
  const view = renderPanel(<Harness value="482915" readOnly />);
  const field = view.getByRole("textbox", { name: /Verification code/ });

  assert.equal(field.hasAttribute("readonly"), true);
  assert.equal(field.hasAttribute("disabled"), false);
  assert.notEqual(field.getAttribute("tabindex"), "-1");
  view.unmount();
});

test("invalid is announced, not only painted", () => {
  const view = renderPanel(<Harness value="482915" invalid />);
  const field = view.getByRole("textbox", { name: /Verification code/ });

  assert.equal(field.getAttribute("aria-invalid"), "true");
  assert.match(field.getAttribute("aria-describedby") ?? "", /\S/);
  view.unmount();
});

test("the row is an LTR island whatever the panel's direction is", () => {
  /**
   * A code is a run of digits, Unicode class EN, and the bidi algorithm lays
   * one out left-to-right inside a right-to-left paragraph. A row that
   * followed the panel would put the first character on the right and draw the
   * code mirrored against the message it was read out of.
   *
   * Asserted as an attribute rather than as a layout, because jsdom has no
   * layout — the visual proof is the RTL baseline in `e2e/visual.spec.ts`.
   */
  const view = renderPanel(<Harness value="482915" />, { locale: "fa" });
  const field = view.getByRole("textbox");

  const island = field.closest('[dir="ltr"]');
  assert.ok(island, "the group must carry dir=ltr even under fa");
  view.unmount();
});

test("under fa the boxes draw Persian digits, and the code stays Latin", () => {
  const view = renderPanel(<Harness value="482915" />, { locale: "fa" });
  const drawn = view.container.querySelector('[aria-hidden="true"]')!;
  // What a Persian reader sees…
  assert.equal(drawn.textContent?.replace(/\s/g, ""), "۴۸۲۹۱۵");
  // …and what is submitted and what a screen reader reads: the field's value.
  const field = view.container.querySelector("input")!;
  assert.equal(field.value, "482915");
});

test("an alphanumeric code maps only its digits", () => {
  const view = renderPanel(<Harness value="A4B9" mode="alphanumeric" length={4} />, {
    locale: "fa",
  });
  const drawn = view.container.querySelector('[aria-hidden="true"]')!;
  assert.equal(drawn.textContent?.replace(/\s/g, ""), "A۴B۹");
});
