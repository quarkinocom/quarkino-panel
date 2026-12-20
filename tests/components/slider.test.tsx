/**
 * `aria-required` the way `DatePicker` took it before then.
 *
 * Radix's `Slider.Root` is a `<span>` with no role; `role="slider"` sits on
 * the thumb. The hook used to read "no role" as "native input" and the
 * component spread the whole association onto the root — so a required slider
 * carried an attribute ARIA defines for no element in it, and the thumb, the
 * element a screen reader actually lands on, announced neither the error nor
 * the description. Every assertion here is about which element says what, not
 * about which attribute the hook computed: reaching into the hook would pass
 * just as well against a component that spread the result onto the wrong span,
 * which is the defect.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { renderPanel } from "../support/render.tsx";
import { FormField } from "../../src/components/ui/form-field.tsx";
import { Slider } from "../../src/components/ui/slider.tsx";

/** What an element's `aria-describedby` actually announces, resolved. */
function describedText(element: Element): string {
  return (element.getAttribute("aria-describedby") ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .map((id) => document.getElementById(id)?.textContent ?? "")
    .join(" ");
}

test("a required Slider puts aria-required on nothing — ARIA defines none for it", () => {
  renderPanel(
    <FormField label="Amount" required>
      <Slider defaultValue={[30]} max={100} />
    </FormField>,
  );

  // The case that failed before the fix: the attribute sat on Radix's root, a
  // `<span>` with no role, which a screen reader is entitled to drop — and
  // axe cannot report, because there is no role to judge the attribute
  // against. `required` is not defined for `slider` (a slider always sits on
  // a value), so no element in this control may carry it.
  const carriers = document.querySelectorAll("[aria-required]");
  assert.equal(carriers.length, 0, "aria-required has no legal element inside a Slider");

  // The fact is not dropped with the attribute: it travels as the described
  // note, announced from the element that presents the role.
  assert.match(describedText(screen.getByRole("slider")), /required/i);
});

test("an invalid Slider announces the error from the thumb", () => {
  renderPanel(
    <FormField label="Amount" error="Out of range">
      <Slider defaultValue={[96]} max={100} />
    </FormField>,
  );

  // `aria-invalid` *is* defined for `slider` — on the element with the role.
  // Before the fix both of these sat on the root span: present in the DOM,
  // absent from what anyone was told.
  const thumb = screen.getByRole("slider");
  assert.equal(thumb.getAttribute("aria-invalid"), "true");
  assert.match(describedText(thumb), /Out of range/);
});

test("a range Slider announces the description from every thumb", () => {
  renderPanel(
    <FormField label="Window" description="Pick both ends">
      <Slider defaultValue={[20, 80]} max={100} />
    </FormField>,
  );

  const thumbs = screen.getAllByRole("slider");
  assert.equal(thumbs.length, 2);
  for (const thumb of thumbs) {
    assert.match(describedText(thumb), /Pick both ends/);
  }
});

test("a caller's aria-label still reaches the thumb", () => {
  // The pre-existing routing this file's destructure has to preserve: the
  // accessibility sweep once found the component swallowing the prop, which
  // left a labelled slider with no accessible name at all.
  renderPanel(<Slider aria-label="Volume" defaultValue={[30]} max={100} />);
  assert.equal(screen.getByRole("slider").getAttribute("aria-label"), "Volume");
});

/**
 * Radix puts its key handler on the *root*, which is the element this change
 * took the association off. Nothing here should have moved, and that is
 * exactly why it is asserted: the fix is a redistribution of props across two
 * elements, and the failure mode of one of those is silent.
 */
test("keyboard still drives the slider after the association moved to the thumb", async () => {
  const user = userEvent.setup({ document });
  const seen: number[][] = [];

  renderPanel(
    <FormField label="Amount" required>
      <Slider defaultValue={[40]} max={100} onValueChange={(value) => seen.push(value)} />
    </FormField>,
  );

  const thumb = screen.getByRole("slider");
  await user.tab();
  assert.equal(document.activeElement, thumb, "Tab must land on the thumb");

  await user.keyboard("{ArrowRight}{ArrowRight}");
  assert.deepEqual(seen.at(-1), [42], "arrow keys must still move the value");

  await user.keyboard("{Home}");
  assert.deepEqual(seen.at(-1), [0], "Home must still jump to the minimum");
});

test("a disabled slider takes no focus and answers no key", async () => {
  const user = userEvent.setup({ document });
  const seen: number[][] = [];

  renderPanel(
    <Slider
      aria-label="Amount"
      defaultValue={[40]}
      max={100}
      disabled
      onValueChange={(value) => seen.push(value)}
    />,
  );

  // `disabled` stays on the root deliberately — it is Radix's own prop and it
  // disables the whole control. This is the assertion that says so.
  const thumb = screen.getByRole("slider");
  await user.tab();
  assert.notEqual(document.activeElement, thumb);
  await user.keyboard("{ArrowRight}");
  assert.deepEqual(seen, [], "a disabled slider must not commit a value");
});

/**
 * The readout.
 *
 * The band the same issue added cannot be tested here at all: jsdom reports a
 * zero-width rail, `valueAtPointer` answers `null` for one on purpose, and the
 * arithmetic it would have exercised is held without a DOM in
 * `slider-preview.test.ts`. What *is* testable is the contract around the
 * figure — that it exists, that it says the value the thumb holds, that it says
 * it a second time to nobody, and that a range says both ends.
 */
test("a readout is drawn, and is hidden from the element that already announces it", () => {
  renderPanel(<Slider aria-label="Amount" defaultValue={[42]} max={100} readout="value" />);

  const figure = document.querySelector("[aria-hidden='true']");
  assert.ok(figure, "readout=value must draw a figure");
  assert.match(figure!.textContent ?? "", /42/);
  // The thumb carries `aria-valuenow`; a visible copy announced as well would
  // be the same number twice. `Progress` makes the same call for its figure.
  assert.equal(screen.getByRole("slider").getAttribute("aria-valuenow"), "42");
});

test("no readout by default, so nothing that exists today grows a figure", () => {
  const view = renderPanel(<Slider aria-label="Amount" defaultValue={[42]} max={100} />);
  assert.equal(view.container.querySelector("[aria-hidden='true']"), null);
});

test("a range draws both ends, in the order the rail runs", () => {
  const view = renderPanel(
    <Slider aria-label="Window" defaultValue={[20, 80]} max={100} readout="value" />,
  );

  const figure = view.container.querySelector("[aria-hidden='true']")!;
  const parts = [...figure.querySelectorAll("span")].map((span) => span.textContent);
  assert.deepEqual(parts, ["20", "–", "80"]);
});

test("formatValue words each figure, because the words belong to the question", () => {
  const view = renderPanel(
    <Slider
      aria-label="Temperature"
      defaultValue={[22]}
      min={16}
      max={30}
      readout="value"
      formatValue={(value) => `${value} °C`}
    />,
  );

  assert.match(view.container.querySelector("[aria-hidden='true']")!.textContent ?? "", /22 °C/);
});

test("the readout follows an uncontrolled slider, which only ever handed over its first value", () => {
  // The defect this guards: `defaultValue` is the *first* value, so a readout
  // reading it would freeze on 40 while the thumb walked to 44 — a figure
  // beside a rail, disagreeing with it, in the one place a person is looking.
  renderPanel(<Slider aria-label="Amount" defaultValue={[40]} max={100} readout="value" />);

  const thumb = screen.getByRole("slider");
  thumb.focus();
  return userEvent
    .setup({ document })
    .keyboard("{ArrowRight}{ArrowRight}")
    .then(() => {
      assert.equal(thumb.getAttribute("aria-valuenow"), "42");
      assert.match(document.querySelector("[aria-hidden='true']")!.textContent ?? "", /42/);
    });
});
