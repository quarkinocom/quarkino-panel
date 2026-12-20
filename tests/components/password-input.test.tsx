/**
 * The wiring `password-strength.test.ts` cannot reach — and specifically the
 * four things the three hand-rolled copies of this control all got wrong.
 *
 * Those copies were a `<span onClick>` with no role, no tab stop, no
 * accessible name and no announced state, and one of them is on the sign-in
 * page. Every one of those is checkable without layout, which is why they are
 * assertions rather than a note in a commit message.
 */
import assert from "node:assert/strict";
import test from "node:test";

import * as React from "react";
import { fireEvent, screen } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { FormField } from "../../src/components/ui/form-field.tsx";
import { PasswordInput } from "../../src/components/ui/password-input.tsx";
import type { PasswordRule } from "../../src/components/ui/password-strength.ts";
import en from "../../messages/en.json" with { type: "json" };

const RULES: PasswordRule[] = [
  { kind: "length", length: 8 },
  { kind: "digit" },
  { kind: "uppercase" },
];

function Harness({
  initial = "",
  rules,
  readOnly,
  disabled,
}: {
  initial?: string;
  rules?: readonly PasswordRule[];
  readOnly?: boolean;
  disabled?: boolean;
}) {
  const [value, setValue] = React.useState(initial);
  return (
    <FormField label="Password" readOnly={readOnly}>
      <PasswordInput
        value={value}
        onChange={(event) => setValue(event.target.value)}
        rules={rules}
        readOnly={readOnly}
        disabled={disabled}
        autoComplete="new-password"
      />
    </FormField>
  );
}

const toggle = () => screen.getByRole("button", { name: en.password.show });
const hider = () => screen.getByRole("button", { name: en.password.hide });

test("the reveal is a button, not a span with a click handler on it", () => {
  renderPanel(<Harness initial="secret" />);
  const control = toggle();
  assert.equal(control.tagName, "BUTTON");
  // The demo copy had no `type`, so it defaulted to submit. Inside the
  // sign-in form that would post the form on the way to reading the password.
  assert.equal(control.getAttribute("type"), "button");
});

test("it says which state it is in rather than only drawing it", () => {
  const { container } = renderPanel(<Harness initial="secret" />);
  const field = () => container.querySelector("input")!;
  assert.equal(field().getAttribute("type"), "password");
  assert.equal(toggle().getAttribute("aria-pressed"), "false");

  fireEvent.click(toggle());
  assert.equal(field().getAttribute("type"), "text");
  assert.equal(hider().getAttribute("aria-pressed"), "true");

  fireEvent.click(hider());
  assert.equal(field().getAttribute("type"), "password");
});

test("revealing does not lose what was typed", () => {
  const { container } = renderPanel(<Harness />);
  fireEvent.change(container.querySelector("input")!, { target: { value: "hunter2" } });
  fireEvent.click(toggle());
  assert.equal(container.querySelector("input")!.value, "hunter2");
});

test("no rules is no readout, rather than a readout saying everything passed", () => {
  renderPanel(<Harness initial="x" />);
  assert.equal(screen.queryByRole("meter"), null);
});

test("the meter carries the reading in words, not as a bare number", () => {
  renderPanel(<Harness initial="abcdefgh1" rules={RULES} />);
  const meter = screen.getByRole("meter");
  assert.equal(meter.getAttribute("aria-valuenow"), "2");
  assert.equal(meter.getAttribute("aria-valuemax"), "3");
  // `aria-valuenow` alone is announced as "two", which is not "fair".
  assert.equal(meter.getAttribute("aria-valuetext"), en.password["strength-fair"]);
  assert.equal(meter.getAttribute("aria-label"), en.password.strength);
});

test("the readout follows what is typed", () => {
  const { container } = renderPanel(<Harness rules={RULES} />);
  assert.equal(
    screen.getByRole("meter").getAttribute("aria-valuetext"),
    en.password["strength-none"],
  );
  fireEvent.change(container.querySelector("input")!, { target: { value: "Abcdefgh1" } });
  assert.equal(
    screen.getByRole("meter").getAttribute("aria-valuetext"),
    en.password["strength-complete"],
  );
});

test("every rule is a row, and its state is a word as well as a glyph", () => {
  renderPanel(<Harness initial="abcdefgh1" rules={RULES} />);
  const rows = screen.getAllByRole("listitem");
  assert.equal(rows.length, 3);
  assert.equal(rows[0].textContent, `At least 8 characters${en.password.met}`);
  assert.equal(rows[1].textContent, `Contains a digit${en.password.met}`);
  // The colour and the tick are the two encodings a screen reader gets nothing
  // from, so the state is spelled out beside them.
  assert.equal(rows[2].textContent, `Contains an upper-case letter${en.password.unmet}`);
});

test("the count in a length rule is written in the reader's own digits", () => {
  renderPanel(<Harness rules={[{ kind: "length", length: 12 }]} />, { locale: "fa" });
  assert.match(screen.getAllByRole("listitem")[0].textContent ?? "", /۱۲/);
});

test("a disabled field disables its reveal too", () => {
  renderPanel(<Harness initial="secret" disabled />);
  assert.equal((toggle() as HTMLButtonElement).disabled, true);
});

test("a read-only field is still readable, and says so", () => {
  renderPanel(<Harness initial="secret" readOnly />);
  // Reading a value is exactly what read-only is for, so the reveal stays.
  assert.equal((toggle() as HTMLButtonElement).disabled, false);
  assert.equal(screen.getByLabelText(/Password/).hasAttribute("readonly"), true);
});

test("the field takes its label and its error from FormField, as every control here does", () => {
  renderPanel(
    <FormField label="Password" error="Too short" required>
      <PasswordInput autoComplete="new-password" />
    </FormField>,
  );
  const field = screen.getByLabelText(/Password/);
  assert.equal(field.getAttribute("aria-invalid"), "true");
  assert.equal(field.getAttribute("aria-required"), "true");
  assert.ok(field.getAttribute("aria-describedby"));
});
