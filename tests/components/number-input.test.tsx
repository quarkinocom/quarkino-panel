/**
 * The wiring `number-input-value.test.ts` cannot reach: which controls exist,
 * what leaves the component, and the two decisions a reader of the source
 * would otherwise have to take on trust — that `readOnly` removes the buttons
 * rather than disabling them, and that the arrow keys step.
 *
 * The arithmetic is next door. What is here is the part that is a *component*.
 */
import assert from "node:assert/strict";
import test from "node:test";

import * as React from "react";
import { fireEvent, screen } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { FormField } from "../../src/components/ui/form-field.tsx";
import { NumberInput } from "../../src/components/ui/number-input.tsx";
import en from "../../messages/en.json" with { type: "json" };

function Harness(props: {
  initial?: number | null;
  min?: number;
  max?: number;
  step?: number;
  controls?: boolean;
  readOnly?: boolean;
  disabled?: boolean;
}) {
  const { initial = null, ...rest } = props;
  const [value, setValue] = React.useState<number | null>(initial);
  return (
    <FormField label="Quantity" readOnly={props.readOnly}>
      <NumberInput value={value} onChange={setValue} {...rest} />
      <p data-testid="held">{value === null ? "none" : String(value)}</p>
    </FormField>
  );
}

const increase = () => screen.getByRole("button", { name: en["number-input"].increment });
const decrease = () => screen.getByRole("button", { name: en["number-input"].decrement });
const reading = () => screen.getByRole("status").textContent;

test("the two controls are real, named buttons rather than a glyph on a span", () => {
  renderPanel(<Harness initial={3} />);
  for (const control of [increase(), decrease()]) {
    assert.equal(control.tagName, "BUTTON");
    // Never a submit: this one sits inside forms, and the default would post
    // them. Two of the three toggles this batch replaced got that wrong.
    assert.equal(control.getAttribute("type"), "button");
  }
});

test("a press moves the value and the field agrees with it", () => {
  const { container } = renderPanel(<Harness initial={3} />);
  fireEvent.click(increase());
  assert.equal(container.querySelector("[data-testid=held]")!.textContent, "4");
  assert.equal(container.querySelector("input")!.value, "4");
  fireEvent.click(decrease());
  fireEvent.click(decrease());
  assert.equal(container.querySelector("[data-testid=held]")!.textContent, "2");
});

test("a press at a bound is refused by the button rather than by the clamp", () => {
  renderPanel(<Harness initial={9} max={9} min={9} />);
  assert.equal((increase() as HTMLButtonElement).disabled, true);
  assert.equal((decrease() as HTMLButtonElement).disabled, true);
});

test("what a press wrote is announced, because focus is on the button and not in the field", () => {
  const { container } = renderPanel(<Harness initial={3} />);
  assert.equal(reading(), "");
  fireEvent.click(increase());
  assert.equal(reading(), "4");
  // Typing is not echoed there — the field already announces it, and a live
  // region repeating every keystroke talks over it.
  fireEvent.change(container.querySelector("input")!, { target: { value: "17" } });
  assert.equal(reading(), "4");
});

test("the arrow keys step, and the page does not scroll instead", () => {
  const { container } = renderPanel(<Harness initial={3} />);
  const field = container.querySelector("input")!;
  const up = fireEvent.keyDown(field, { key: "ArrowUp" });
  // `fireEvent` returns false when a handler called preventDefault.
  assert.equal(up, false);
  assert.equal(container.querySelector("[data-testid=held]")!.textContent, "4");
  fireEvent.keyDown(field, { key: "ArrowDown" });
  assert.equal(container.querySelector("[data-testid=held]")!.textContent, "3");
});

test("the arrow keys do nothing where there are no controls to mirror", () => {
  const { container } = renderPanel(<Harness initial={3} controls={false} />);
  const field = container.querySelector("input")!;
  assert.equal(fireEvent.keyDown(field, { key: "ArrowUp" }), true);
  assert.equal(container.querySelector("[data-testid=held]")!.textContent, "3");
});

test("a read-only field has no controls at all, rather than two dead ones", () => {
  renderPanel(<Harness initial={3} readOnly />);
  // A value being shown rather than collected should not carry an offer the
  // field is not making — the reading `PhoneInput` applies to its code half.
  assert.equal(screen.queryByRole("button", { name: en["number-input"].increment }), null);
  assert.equal(screen.getByRole("textbox").hasAttribute("readonly"), true);
});

test("a disabled field keeps its controls and disables them", () => {
  renderPanel(<Harness initial={3} disabled />);
  assert.equal((increase() as HTMLButtonElement).disabled, true);
  assert.equal((decrease() as HTMLButtonElement).disabled, true);
});

test("without controls it is the field and nothing else", () => {
  const { container } = renderPanel(<Harness initial={3} controls={false} />);
  assert.equal(container.querySelectorAll("button").length, 0);
  // No wrapper either: `NumberField` renders through this with `controls` off,
  // and a box around the input would move every NUMBER field in the panel.
  assert.equal(container.querySelector("input")!.parentElement?.tagName, "DIV");
  assert.equal(container.querySelector("[aria-live]"), null);
});

test("Persian digits are read, and the field settles into the reader's own on blur", () => {
  const { container } = renderPanel(<Harness initial={null} />, { locale: "fa" });
  const field = container.querySelector("input")!;
  fireEvent.change(field, { target: { value: "۱۲۳" } });
  assert.equal(container.querySelector("[data-testid=held]")!.textContent, "123");
  // While editing, what is on screen is exactly what was typed — reformatting
  // under the caret is what makes a field feel possessed.
  assert.equal(field.value, "۱۲۳");
  fireEvent.blur(field);
  assert.equal(field.value, "۱۲۳");
});

test("the field is a text input, because a number input takes ASCII digits only", () => {
  const { container } = renderPanel(<Harness initial={1} />);
  const field = container.querySelector("input")!;
  assert.equal(field.getAttribute("type"), "text");
  assert.equal(field.getAttribute("inputmode"), "decimal");
  assert.equal(field.getAttribute("dir"), "ltr");
});

test("a field groups from five digits, where a figure on the page groups from four", () => {
  const view = renderPanel(<Amount initial={1234} />);
  assert.equal((view.getByRole("textbox") as HTMLInputElement).value, "1234");
  view.unmount();
  const longer = renderPanel(<Amount initial={12_345} />);
  assert.equal((longer.getByRole("textbox") as HTMLInputElement).value, "12,345");
});
