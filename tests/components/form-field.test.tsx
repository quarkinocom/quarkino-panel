import assert from "node:assert/strict";
import test from "node:test";

/**
 * `FormField`'s two arrangements, and the claim that only their order differs.
 *
 * The whole argument of `form-field.tsx` is that a call site cannot forget an
 * association it never writes. A second arrangement is where that argument
 * would quietly stop holding — the wiring is easy to get right once and easy to
 * drop from the copy — so what is asserted here is that **every association is
 * the same in both**, not that either one of them exists.
 */
import * as React from "react";

import { renderPanel } from "../support/render.tsx";
import { Checkbox } from "../../src/components/ui/checkbox.tsx";
import { FormField } from "../../src/components/ui/form-field.tsx";
import { Input } from "../../src/components/ui/input.tsx";

const ORIENTATIONS = ["vertical", "horizontal"] as const;

/** `Node.DOCUMENT_POSITION_FOLLOWING`, which `node --test` puts on no global. */
const FOLLOWING = 4;

const DESCRIPTION = "A second copy goes to the address on file.";
const ERROR = "This does not look right.";

/** What the control actually points its `aria-describedby` at, in order. */
function describedBy(control: Element): (string | undefined)[] {
  return (control.getAttribute("aria-describedby") ?? "")
    .split(" ")
    .filter(Boolean)
    .map((id) => document.getElementById(id)?.textContent ?? undefined);
}

for (const orientation of ORIENTATIONS) {
  test(`a ${orientation} field points at a description that is on the page`, () => {
    const view = renderPanel(
      <FormField label="Send a copy" description={DESCRIPTION} required orientation={orientation}>
        <Checkbox />
      </FormField>,
    );

    const box = view.getByRole("checkbox", { name: /Send a copy/ });
    assert.equal(box.getAttribute("aria-required"), "true");
    assert.deepEqual(describedBy(box), [DESCRIPTION]);
    view.unmount();
  });

  test(`a ${orientation} field with an error names the error and nothing missing`, () => {
    // The defect this covers shipped: the description id was minted whenever
    // `description` was truthy, while the paragraph itself renders only when
    // there is no error — so a field carrying both announced an id that was
    // not in the document. `SchemaForm` passes `field.help` and a message
    // together, so it was every invalid field with help text on it.
    const view = renderPanel(
      <FormField
        label="Send a copy"
        description={DESCRIPTION}
        error={ERROR}
        orientation={orientation}
      >
        <Checkbox />
      </FormField>,
    );

    const box = view.getByRole("checkbox", { name: /Send a copy/ });
    assert.equal(box.getAttribute("aria-invalid"), "true");

    const described = describedBy(box);
    assert.ok(
      !described.includes(undefined),
      `aria-describedby names an id that is not on the page: ${box.getAttribute("aria-describedby")}`,
    );
    assert.deepEqual(described, [ERROR]);
    view.unmount();
  });
}

test("the two arrangements hand the control exactly the same attributes", () => {
  const read = (orientation: (typeof ORIENTATIONS)[number]) => {
    const view = renderPanel(
      <FormField
        label="Send a copy"
        description={DESCRIPTION}
        required
        readOnly
        orientation={orientation}
      >
        <Checkbox />
      </FormField>,
    );
    const box = view.getByRole("checkbox", { name: /Send a copy/ });
    const attributes = ["aria-required", "aria-readonly", "aria-invalid"].map(
      (name) => `${name}=${box.getAttribute(name)}`,
    );
    // The ids differ between renders — `useId` is per instance — so what is
    // compared is what the described nodes *say*, which is the fact the
    // attribute exists to carry.
    const described = describedBy(box).slice().sort();
    view.unmount();
    return JSON.stringify([attributes, described]);
  };

  assert.equal(read("vertical"), read("horizontal"));
});

test("a horizontal field puts the control before its label, and still labels it", () => {
  const view = renderPanel(
    <FormField label="Send a copy" orientation="horizontal">
      <Checkbox />
    </FormField>,
  );

  const box = view.getByRole("checkbox", { name: "Send a copy" });
  // The `<label>` by element rather than by text. `getByText` used to land on
  // it and now lands on the `dir="auto"` span holding the label's own words
  // — which was always incidental: what this test is about is the
  // element that carries `htmlFor`, and naming it directly says so.
  const label = view.container.querySelector("label");
  assert.ok(label);

  // The control comes first in the document. That is the arrangement, and it
  // is also what makes the association worth asserting: `htmlFor` is what
  // carries it, not adjacency, so the name resolved above is the whole claim.
  assert.equal(box.compareDocumentPosition(label) & FOLLOWING, FOLLOWING);
  assert.equal(label.getAttribute("for"), box.getAttribute("id"));
  view.unmount();
});

test("a status sits beside the label, not inside it, and is described rather than named", () => {
  const view = renderPanel(
    <FormField label="Endpoint" status={<span>Active</span>}>
      <input {...{}} />
    </FormField>,
  );

  const label = view.container.querySelector("label");
  assert.ok(label, "the label is rendered");
  // The measurable half of the claim. jsdom computes no accessible name, so
  // what is asserted is the mechanism that decides it: a `<label>`'s text
  // content *is* the name, so the status being outside the element is the
  // whole fix. Playwright's own name computation was used on the source
  // block's markup to establish that — it read "Endpoint URL Active".
  assert.equal(label.textContent?.includes("Active"), false);

  // The slot wrapper, not the caller's node: the id belongs to the seam
  // `aria-describedby` points at, and the caller's markup stays theirs.
  const status = view.container.querySelector('[id$="-status"]');
  assert.ok(status, "the status slot carries the described id");
  assert.equal(status.textContent, "Active");
  assert.equal(label.contains(status), false, "and it is not a descendant of the label");
});

/**
 * The id a caller may legitimately need, and the one it must not write.
 *
 * `schema-forms` claims this component makes the correct thing automatic and
 * the incorrect thing impossible. The call site could not *forget* an
 * association it never writes — and it could overwrite one, in a word: the
 * control spreads `{...props}` after `useFormField`, so its own `id` wins and
 * the `<label htmlFor>` is left naming an element that no longer has it.
 *
 * `controlId` is the supported way, and what makes it supported rather than a
 * second spelling of the same bug is that the label follows it.
 * `scripts/check-form-primitives.mjs` refuses the other way statically, so this
 * pair is the runtime half: the id is the caller's, and the name still arrives.
 */
test("a caller's known id goes on the field, and the label follows it there", () => {
  const view = renderPanel(
    <FormField label="Send a copy" controlId="send-a-copy">
      <Checkbox />
    </FormField>,
  );

  const box = view.getByRole("checkbox", { name: /Send a copy/ });
  assert.equal(box.getAttribute("id"), "send-a-copy");

  // The association, read the way a reader gets it rather than from the prop:
  // the label's `htmlFor` names an element that is on the page, and it is this
  // control. That is the whole claim, and asserting the attribute alone would
  // pass for a label pointing at nothing.
  const label = view.container.querySelector("label");
  assert.equal(label?.getAttribute("for"), "send-a-copy");
  assert.equal(document.getElementById("send-a-copy"), box);
});

test("a field with no controlId still mints one, and no two fields share it", () => {
  const view = renderPanel(
    <>
      <FormField label="First">
        <Checkbox />
      </FormField>
      <FormField label="Second">
        <Checkbox />
      </FormField>
    </>,
  );

  const first = view.getByRole("checkbox", { name: "First" });
  const second = view.getByRole("checkbox", { name: "Second" });
  assert.ok(first.getAttribute("id"));
  assert.notEqual(first.getAttribute("id"), second.getAttribute("id"));
});

test("a read-only field says so once, and asks for nothing", () => {
  const view = renderPanel(
    <FormField label="Key" required readOnly>
      <Input defaultValue="wholesale" />
    </FormField>,
  );
  const text = view.container.textContent ?? "";
  assert.equal(text.split("Read only").length - 1, 1, `said ${text}`);
  assert.ok(!text.includes("*"), "a value nobody can change is marked as one to give");
  const box = view.getByRole("textbox", { name: "Key" });
  assert.equal(box.getAttribute("aria-required"), null);
  assert.ok(box.hasAttribute("readonly") || box.getAttribute("aria-readonly") === "true");
  view.unmount();
});
