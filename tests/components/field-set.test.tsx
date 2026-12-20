import assert from "node:assert/strict";
import test from "node:test";

/**
 * The claims `field-set.tsx` makes that reading it cannot check.
 *
 * Nothing here asserts a pixel: jsdom lays nothing out and loads no Tailwind,
 * so whether a row of two fields becomes two columns is a browser's question
 * and is answered in `e2e/catalogue.spec.ts` and by opening the page. What is
 * left is what jsdom is good at — what a screen reader is handed, and what a
 * keyboard can still reach.
 */
import * as React from "react";

import { renderPanel } from "../support/render.tsx";
import { FieldRow, FieldSet } from "../../src/components/ui/field-set.tsx";
import { FormField } from "../../src/components/ui/form-field.tsx";
import { Input } from "../../src/components/ui/input.tsx";

test("the group is named by its legend, and the legend is the first child", () => {
  const view = renderPanel(
    <FieldSet legend="Contact details">
      <FormField label="Email">
        <Input type="email" />
      </FormField>
    </FieldSet>,
  );

  const group = view.getByRole("group", { name: "Contact details" });
  assert.equal(group.tagName, "FIELDSET");

  // The claim the source this was ported from breaks. A `<legend>` is only a
  // legend as the *first* child of its fieldset; anywhere else the browser
  // renders it and the group has no name. Asserted on position rather than on
  // the accessible name above, because a name computed from `aria-label` or
  // from a stray heading would satisfy that query while the markup was wrong.
  assert.equal(group.firstElementChild?.tagName, "LEGEND");
  assert.equal(group.firstElementChild?.textContent, "Contact details");
  view.unmount();
});

test("the description is associated with the group, not merely printed under it", () => {
  const view = renderPanel(
    <FieldSet legend="Contact details" description="Where notices are sent.">
      <FormField label="Email">
        <Input type="email" />
      </FormField>
    </FieldSet>,
  );

  const group = view.getByRole("group", { name: "Contact details" });
  const describedBy = group.getAttribute("aria-describedby");

  // A fieldset takes its name from the legend and nothing at all from the
  // paragraph below it, so this attribute is the whole of how the description
  // reaches anybody who cannot see it.
  assert.ok(describedBy, "the group is not described by anything");
  const described = document.getElementById(describedBy);
  assert.equal(described?.textContent, "Where notices are sent.");
  view.unmount();
});

test("no description means no dangling aria-describedby", () => {
  const view = renderPanel(
    <FieldSet legend="Contact details">
      <FormField label="Email">
        <Input type="email" />
      </FormField>
    </FieldSet>,
  );

  // The rule `form-field.tsx` already holds itself to: an `aria-describedby`
  // naming an id that does not exist is announced as nothing, which is worse
  // than omitting it.
  const group = view.getByRole("group", { name: "Contact details" });
  assert.equal(group.getAttribute("aria-describedby"), null);
  view.unmount();
});

test("a disabled group switches off the controls inside it", () => {
  const view = renderPanel(
    <FieldSet legend="Contact details" disabled>
      <FieldRow>
        <FormField label="Name">
          <Input />
        </FormField>
        <FormField label="Email">
          <Input type="email" />
        </FormField>
      </FieldRow>
    </FieldSet>,
  );

  for (const name of ["Name", "Email"]) {
    const input = view.getByLabelText(name) as HTMLInputElement;
    // `disabled` on a `<fieldset>` is the platform's, so this holds whether or
    // not anything in React remembered to pass it down — which is the reason
    // the group takes the native attribute rather than a prop of its own.
    assert.equal(input.disabled, true, `${name} is still enabled`);
  }
  view.unmount();
});

test("a disabled group reaches the labels, which a fieldset cannot do on its own", () => {
  // The half `<fieldset disabled>` does not cover: a `<label>` is not a form
  // control and takes no `:disabled`, so without the context a disabled group
  // draws full-strength labels over faded inputs. Asserted through the
  // context's observable effect — `FormField` hands the control the state —
  // rather than through a class name.
  const disabled = renderPanel(
    <FieldSet legend="Contact details" disabled>
      <FormField label="Email">
        <Input type="email" />
      </FormField>
    </FieldSet>,
  );
  assert.equal(
    disabled.getByLabelText("Email").getAttribute("disabled"),
    "",
    "FormField did not read the group's disabled state",
  );
  disabled.unmount();

  // And the default is false, which is what leaves every FormField outside a
  // FieldSet exactly as it was.
  const alone = renderPanel(
    <FormField label="Email">
      <Input type="email" />
    </FormField>,
  );
  assert.equal(alone.getByLabelText("Email").getAttribute("disabled"), null);
  alone.unmount();
});

test("a field's own error and required note survive being inside a group", () => {
  const view = renderPanel(
    <FieldSet legend="Contact details" description="Where notices are sent.">
      <FormField label="Email" error="This does not look right." required>
        <Input type="email" />
      </FormField>
    </FieldSet>,
  );

  const input = view.getByLabelText(/Email/) as HTMLInputElement;
  assert.equal(input.getAttribute("aria-invalid"), "true");
  assert.equal(input.getAttribute("aria-required"), "true");

  // The group's description must not have been collected into the field's
  // `aria-describedby` — the two associations are separate, and a field that
  // announced its group's paragraph would read it once per field.
  const groupDescription = view
    .getByRole("group", { name: "Contact details" })
    .getAttribute("aria-describedby");
  const fieldDescribedBy = (input.getAttribute("aria-describedby") ?? "").split(" ");
  assert.ok(groupDescription);
  assert.ok(!fieldDescribedBy.includes(groupDescription));
  view.unmount();
});
