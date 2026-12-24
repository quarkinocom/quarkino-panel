/**
 * `readOnly` in, no mutation out — for the three controls that used to ignore
 * it, and for the eight an earlier issue moved off `disabled`.
 *
 * The defect these cover is the one no gate could see: `BooleanField`,
 * `CheckboxField` and `MediaField` were handed `field.readOnly` and never read
 * it, so a read-only switch still flipped, a read-only box still ticked, and a
 * read-only gallery still offered *Move earlier*, *Move later* and *Remove*.
 * Every one of them rendered byte-for-byte as its `filled` cell, which is why
 * the catalogue's own matrix could not report it either.
 *
 * The assertions are the rule in `schema-forms` rather than the code that
 * implements it: **the value stays readable and announced, and nothing on
 * screen offers to change it.** So each control is asked for a change the way
 * an operator would ask — a click, and the key the control answers — and the
 * `onChange` it never received is the whole result. Reaching into a handler
 * would pass just as well against a control that had merely stopped rendering.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { renderPanel } from "../support/render.tsx";
import { FormField } from "../../src/components/ui/form-field.tsx";
import { SchemaForm } from "../../src/components/ui/schema-form.tsx";
import { FieldServicesProvider } from "../../src/components/fields/services.tsx";
import { registerBasicFields } from "../../src/components/fields/index.tsx";
import { BooleanField } from "../../src/components/fields/BooleanField.tsx";
import { CheckboxField } from "../../src/components/fields/CheckboxField.tsx";
import { DateField } from "../../src/components/fields/DateField.tsx";
import { MediaField } from "../../src/components/fields/MediaField.tsx";
import { MultiSelectField } from "../../src/components/fields/MultiSelectField.tsx";
import { PhoneField } from "../../src/components/fields/PhoneField.tsx";
import { RadioField } from "../../src/components/fields/RadioField.tsx";
import { ReferenceField } from "../../src/components/fields/ReferenceField.tsx";
import { SelectField } from "../../src/components/fields/SelectField.tsx";
import { TaxonomyField } from "../../src/components/fields/TaxonomyField.tsx";
import type { FieldMetadata } from "../../src/lib/forms/types.ts";
import type { MediaAsset } from "../../src/lib/media/policy.ts";

/** The field a server describes when the value is shown rather than collected. */
const readOnlyField = (type: string, extra: Partial<FieldMetadata> = {}): FieldMetadata => ({
  key: type.toLowerCase(),
  type,
  label: "Published",
  required: false,
  readOnly: true,
  ...extra,
});

const ASSETS: MediaAsset[] = [
  {
    id: "asset_1",
    kind: "IMAGE",
    mimeType: "image/png",
    sizeBytes: 148_320,
    originalName: "cover.png",
    url: "/images/grid-image/image-01.png",
  },
  {
    id: "asset_2",
    kind: "RAW",
    mimeType: "application/pdf",
    sizeBytes: 2_310_400,
    originalName: "specification.pdf",
    url: "/media/asset_2",
  },
];

/**
 * A switch and a box are the same test twice, and deliberately not one
 * parameterised test: they reach the assertion through different Radix
 * primitives with different roles, and a single case that happened to cover
 * one of them is exactly how this defect survived fifteen siblings.
 */
for (const { name, Control, role } of [
  { name: "BooleanField", Control: BooleanField, role: "switch" },
  { name: "CheckboxField", Control: CheckboxField, role: "checkbox" },
] as const) {
  test(`a read-only ${name} announces its value and refuses to change it`, async () => {
    const user = userEvent.setup({ document });
    const changes: boolean[] = [];

    renderPanel(
      <FormField label="Published">
        <Control
          field={readOnlyField(name === "BooleanField" ? "BOOLEAN" : "CHECKBOX")}
          value={true}
          path="published"
          onChange={(next: boolean) => changes.push(next)}
          onBlur={() => {}}
        />
      </FormField>,
    );

    const control = screen.getByRole(role);

    // Announced, so somebody using a screen reader is told why the control
    // will not answer — `aria-readonly` is advisory and this is the half it
    // does do.
    assert.equal(control.getAttribute("aria-readonly"), "true");
    assert.equal(control.getAttribute("aria-checked"), "true");

    // Not `disabled`, which is a different claim and would cost the tab stop.
    assert.equal(control.hasAttribute("disabled"), false);
    control.focus();
    assert.equal(document.activeElement, control, "a value meant to be read has to be reachable");

    await user.click(control);
    await user.keyboard(" ");

    assert.deepEqual(changes, [], "a read-only control committed a change");
    assert.equal(control.getAttribute("aria-checked"), "true");
  });

  /**
   * The control case, and it is not padding.
   *
   * "The handler was never called" passes just as well against a control that
   * has stopped responding to anything at all — which is exactly what a real
   * browser was doing to the first pass of this check, on an unhydrated dev
   * page, for both cells. So the same interaction is proved to commit when the
   * field is editable, in the same environment, right beside it.
   */
  test(`an editable ${name} commits the same interaction`, async () => {
    const user = userEvent.setup({ document });
    const changes: boolean[] = [];
    const field = readOnlyField(name === "BooleanField" ? "BOOLEAN" : "CHECKBOX");

    renderPanel(
      <FormField label="Published">
        <Control
          field={{ ...field, readOnly: false }}
          value={true}
          path="published"
          onChange={(next: boolean) => changes.push(next)}
          onBlur={() => {}}
        />
      </FormField>,
    );

    const control = screen.getByRole(role);
    assert.equal(control.getAttribute("aria-readonly"), null);

    await user.click(control);
    await user.keyboard(" ");

    assert.deepEqual(changes, [false, false], "an editable control refused a change");
  });
}

test("a read-only MediaField shows the assets and offers nothing that changes them", async () => {
  const changes: unknown[] = [];
  let uploads = 0;

  renderPanel(
    <FieldServicesProvider
      services={{
        upload: async () => {
          uploads += 1;
          throw new Error("a read-only field asked for an upload");
        },
      }}
    >
      <FormField label="Gallery">
        <MediaField
          field={readOnlyField("GALLERY", { config: { maxFiles: 4 } })}
          value={ASSETS}
          path="gallery"
          collection
          onChange={(next) => changes.push(next)}
          onBlur={() => {}}
        />
      </FormField>
    </FieldServicesProvider>,
  );

  // The value is still the value: both assets, by name.
  assert.ok(screen.getByText("cover.png"));
  assert.ok(screen.getByText("specification.pdf"));

  // And absent, not disabled. A disabled *Remove* is still an offer, and the
  // form has already refused it.
  assert.deepEqual(screen.queryAllByRole("button"), []);
  assert.equal(document.querySelectorAll("input[type='file']").length, 0);

  assert.deepEqual(changes, []);
  assert.equal(uploads, 0);
});

/**
 * The branch order, which is not cosmetic.
 *
 * A read-only media field has nothing to upload, so it must render before the
 * "this panel was given no upload service" message — otherwise a fork with no
 * media endpoint cannot show the assets it already has.
 */
test("a read-only MediaField renders its assets with no upload service at all", () => {
  renderPanel(
    <FieldServicesProvider services={{}}>
      <FormField label="Gallery">
        <MediaField
          field={readOnlyField("GALLERY")}
          value={ASSETS}
          path="gallery"
          collection
          onChange={() => {}}
          onBlur={() => {}}
        />
      </FormField>
    </FieldServicesProvider>,
  );

  assert.ok(screen.getByText("cover.png"));
});

test("a read-only MediaField with nothing in it says so rather than drawing an empty box", () => {
  renderPanel(
    <FieldServicesProvider services={{}}>
      <FormField label="Gallery">
        <MediaField
          field={readOnlyField("GALLERY")}
          value={[]}
          path="gallery"
          collection
          onChange={() => {}}
          onBlur={() => {}}
        />
      </FormField>
    </FieldServicesProvider>,
  );

  // The words are the message catalogue's, not this test's: asserting the
  // English would fail the moment somebody improved it, and the point is that
  // *something* stands in for the absent strip.
  assert.ok(screen.getByText(/no files/i));
});

/* ------------------------------------------------------------------------ *
 * The renderer, and the six controls that were disabled instead
 * ------------------------------------------------------------------------ */

/**
 * The defect the six-control table was the visible half of.
 *
 * `SchemaForm` computed `disabled={disabled || field.readOnly}` for **every**
 * registered control, so shape 1 had never actually shipped: a read-only text
 * field arrived `disabled readonly`, faded and out of the tab order. The earlier
 * switch arrived carrying `disabled` and `aria-readonly` at once, which are
 * contradictory claims about the same element.
 *
 * Asserted through `SchemaForm` on purpose. Every one of these controls is
 * already correct when rendered by hand — which is exactly why the catalogue
 * could not see it, and why a test that renders the control directly would
 * have passed on the day the bug shipped.
 */
test("SchemaForm keeps read-only and disabled apart, for a text field and a toggle", async () => {
  const user = userEvent.setup({ document });
  registerBasicFields();

  renderPanel(
    <SchemaForm
      fields={[
        { key: "slug", type: "TEXT", label: "Slug", required: false, readOnly: true },
        { key: "live", type: "BOOLEAN", label: "Live", required: false, readOnly: true },
      ]}
      defaultValues={{ slug: "ada-lovelace", live: true }}
      submitLabel="Save"
      successMessage="Saved"
      onSubmit={async () => {}}
    />,
  );

  const input = screen.getByRole("textbox") as HTMLInputElement;
  assert.equal(input.readOnly, true);
  assert.equal(input.disabled, false, "a read-only field must not arrive disabled");
  input.focus();
  assert.equal(document.activeElement, input, "a value meant to be read has to be reachable");

  // And the platform actually refuses the keystroke, rather than the value
  // being restored by a re-render nobody would notice in a test.
  await user.type(input, "x");
  assert.equal(input.value, "ada-lovelace");

  const toggle = screen.getByRole("switch");
  assert.equal(toggle.hasAttribute("disabled"), false);
  assert.equal(toggle.getAttribute("aria-readonly"), "true");
  await user.click(toggle);
  assert.equal(toggle.getAttribute("aria-checked"), "true");
});

/** The paired editable case, in the same renderer, for the same two types. */
test("SchemaForm still lets an editable field be edited", async () => {
  const user = userEvent.setup({ document });
  registerBasicFields();

  renderPanel(
    <SchemaForm
      fields={[
        { key: "slug", type: "TEXT", label: "Slug", required: false },
        { key: "live", type: "BOOLEAN", label: "Live", required: false },
      ]}
      defaultValues={{ slug: "ada", live: true }}
      submitLabel="Save"
      successMessage="Saved"
      onSubmit={async () => {}}
    />,
  );

  const input = screen.getByRole("textbox") as HTMLInputElement;
  await user.type(input, "x");
  assert.equal(input.value, "adax");

  const toggle = screen.getByRole("switch");
  await user.click(toggle);
  assert.equal(toggle.getAttribute("aria-checked"), "false");
});

/**
 * The mark, which is the half of the treatment that reaches all eighteen.
 *
 * A switch, a radio group, a taxonomy tree and a media strip have no field box
 * to paint, so the only signal every control can carry from one place is a word
 * beside the label. It is kept out of the label, so it is no part of the field's
 * name: the control announces its own state where its role allows the attribute,
 * and is described by the word where it does not.
 */
test("a read-only field is marked once, visibly, and announced once, not twice", () => {
  renderPanel(
    <FormField label="Published" readOnly>
      <input aria-label="Published" readOnly defaultValue="yes" />
    </FormField>,
  );

  assert.equal(screen.getAllByText(/read only/i).length, 1, "the word is on the page once");
  const mark = screen.getByText(/read only/i);
  const label = document.querySelector("label")!;
  assert.equal(label.contains(mark), false, "and it stays out of the field's name");
  // A text box says it is read only itself, so it is not described by the mark too.
  const input = screen.getByRole("textbox", { name: "Published" });
  assert.equal(input.getAttribute("aria-describedby")?.includes(mark.id) ?? false, false);
});

const OPTIONS = {
  options: [
    { value: "a", label: "Alpha" },
    { value: "b", label: "Beta" },
  ],
};

/**
 * Past `CHECKBOX_GROUP_AT_MOST`, which is where a multi-select stops being a
 * group of boxes and becomes the combobox.
 */
const MANY_OPTIONS = {
  options: ["Alpha", "Beta", "Gamma", "Delta", "Epsilon", "Zeta"].map((label, index) => ({
    value: "abcdef"[index],
    label,
  })),
};

/**
 * `RADIO` — shape 4 to shape 2.
 *
 * `radiogroup` is one of the roles ARIA defines `aria-readonly` on, so the tab
 * stop `disabled` was costing comes back and the refusal moves into the
 * handler, where ARIA cannot do it.
 */
test("a read-only RadioField announces the group and refuses the choice", async () => {
  const user = userEvent.setup({ document });
  const changes: string[] = [];

  renderPanel(
    <FormField label="Tier" readOnly>
      <RadioField
        field={readOnlyField("RADIO", { config: OPTIONS })}
        value="a"
        path="tier"
        onChange={(next: string) => changes.push(next)}
        onBlur={() => {}}
      />
    </FormField>,
  );

  const group = screen.getByRole("radiogroup");
  assert.equal(group.getAttribute("aria-readonly"), "true");

  const [alpha, beta] = screen.getAllByRole("radio");
  assert.equal(beta.hasAttribute("disabled"), false, "read-only must not cost the tab stop");
  // Through `act`, unlike the switch above: a radio group is a roving focus
  // group, so focusing an item is a React state update and an unwrapped one
  // warns rather than fails — which is a warning that would then live in every
  // future run of this suite.
  act(() => beta.focus());
  assert.equal(document.activeElement, beta);

  await user.click(beta);
  assert.deepEqual(changes, [], "a read-only group committed a choice");
  assert.equal(alpha.getAttribute("aria-checked"), "true");
});

test("an editable RadioField commits the same choice", async () => {
  const user = userEvent.setup({ document });
  const changes: string[] = [];

  renderPanel(
    <FormField label="Tier">
      <RadioField
        field={{ ...readOnlyField("RADIO", { config: OPTIONS }), readOnly: false }}
        value="a"
        path="tier"
        onChange={(next: string) => changes.push(next)}
        onBlur={() => {}}
      />
    </FormField>,
  );

  await user.click(screen.getAllByRole("radio")[1]);
  assert.deepEqual(changes, ["b"]);
});

/**
 * `SELECT` — shape 4 to shape 3, delivered through shape 1's mechanism.
 *
 * A native `<select>` ignores `readonly`, and leaving the popup open while
 * refusing what it returns is a worse lie than disabling it — so the value is
 * rendered instead. Into a read-only input rather than a `<span>`, which is
 * what keeps the tab stop shape 3 normally costs.
 */
test("a read-only SelectField renders the chosen label, focusable and unchangeable", async () => {
  const user = userEvent.setup({ document });
  const changes: string[] = [];

  renderPanel(
    <FormField label="Region" readOnly>
      <SelectField
        field={readOnlyField("SELECT", { config: OPTIONS })}
        value="b"
        path="region"
        onChange={(next: string) => changes.push(next)}
        onBlur={() => {}}
      />
    </FormField>,
  );

  assert.equal(
    document.querySelectorAll("select").length,
    0,
    "no popup that refuses what it returns",
  );
  const shown = screen.getByRole("textbox") as HTMLInputElement;
  // The label the operator chose, not the id the server stores.
  assert.equal(shown.value, "Beta");
  assert.equal(shown.readOnly, true);
  assert.equal(shown.disabled, false);
  shown.focus();
  assert.equal(document.activeElement, shown);

  await user.type(shown, "x");
  assert.equal(shown.value, "Beta");
  assert.deepEqual(changes, []);
});

test("an editable SelectField is still the native control, and commits", async () => {
  const user = userEvent.setup({ document });
  const changes: string[] = [];

  renderPanel(
    <FormField label="Region">
      <SelectField
        field={{ ...readOnlyField("SELECT", { config: OPTIONS }), readOnly: false }}
        value="b"
        path="region"
        onChange={(next: string) => changes.push(next)}
        onBlur={() => {}}
      />
    </FormField>,
  );

  const select = screen.getByRole("combobox") as HTMLSelectElement;
  assert.equal(select.disabled, false);
  await user.selectOptions(select, "a");
  assert.deepEqual(changes, ["a"]);
});

/**
 * `DATE` — shape 4 to shape 3, for the reason `FormField` already had to work
 * out for `aria-required`: the trigger is a `button`, and a state attribute on
 * a button is not a nuance, it is invalid.
 */
test("a read-only DateField renders the day rather than a trigger", () => {
  renderPanel(
    <FormField label="Published" readOnly>
      <DateField
        field={readOnlyField("DATE")}
        value="2026-03-21"
        path="published"
        onChange={() => {}}
        onBlur={() => {}}
      />
    </FormField>,
  );

  assert.deepEqual(screen.queryAllByRole("button"), [], "nothing left that opens a calendar");
  const shown = screen.getByRole("textbox") as HTMLInputElement;
  assert.equal(shown.readOnly, true);
  assert.equal(shown.disabled, false);
  // The words are `formatDate`'s, so this asserts the day rather than a format
  // somebody could improve. The year is the part that cannot move.
  assert.match(shown.value, /2026/);
});

test("an editable DateField still opens its picker", async () => {
  const user = userEvent.setup({ document });

  renderPanel(
    <FormField label="Published">
      <DateField
        field={{ ...readOnlyField("DATE"), readOnly: false }}
        value="2026-03-21"
        path="published"
        onChange={() => {}}
        onBlur={() => {}}
      />
    </FormField>,
  );

  // The trigger, by the state only it carries: a set value also draws the
  // clear button beside it.
  const trigger = screen.getByRole("button", { expanded: false });
  await user.click(trigger);
  assert.equal(trigger.getAttribute("aria-expanded"), "true");
});

/**
 * `MULTISELECT` — shape 4 to shape 2, through `Combobox`'s new `readOnly`.
 *
 * The chips are the value, so they stay at full contrast and stay reachable.
 * The crosses that remove them are *absent* rather than greyed, which is
 * `schema-forms`' rule about a control that exists only to mutate.
 */
test("a read-only MultiSelectField keeps its chips and offers no way to change them", async () => {
  const user = userEvent.setup({ document });
  const changes: string[][] = [];

  renderPanel(
    <FormField label="Regions" readOnly>
      <MultiSelectField
        field={readOnlyField("MULTISELECT", { config: MANY_OPTIONS })}
        value={["a", "b"]}
        path="regions"
        onChange={(next: string[]) => changes.push(next)}
        onBlur={() => {}}
      />
    </FormField>,
  );

  assert.ok(screen.getByText("Alpha"));
  assert.ok(screen.getByText("Beta"));
  assert.deepEqual(screen.queryAllByRole("button"), [], "nothing that only removes a chip");

  const input = screen.getByRole("combobox") as HTMLInputElement;
  assert.equal(input.getAttribute("aria-readonly"), "true");
  assert.equal(input.disabled, false);
  input.focus();
  assert.equal(document.activeElement, input);

  // The two gestures that change a combobox: opening the list, and Backspace
  // taking the last chip back.
  await user.click(input);
  assert.equal(input.getAttribute("aria-expanded"), "false");
  await user.keyboard("{Backspace}");
  assert.deepEqual(changes, []);
});

test("an editable MultiSelectField opens, and Backspace takes the last chip back", async () => {
  const user = userEvent.setup({ document });
  const changes: string[][] = [];

  renderPanel(
    <FormField label="Regions">
      <MultiSelectField
        field={{ ...readOnlyField("MULTISELECT", { config: MANY_OPTIONS }), readOnly: false }}
        value={["a", "b"]}
        path="regions"
        onChange={(next: string[]) => changes.push(next)}
        onBlur={() => {}}
      />
    </FormField>,
  );

  const input = screen.getByRole("combobox") as HTMLInputElement;
  await user.click(input);
  assert.equal(input.getAttribute("aria-expanded"), "true");
  await user.keyboard("{Backspace}");
  assert.deepEqual(changes, [["a"]]);
});

/** `REFERENCE` — the same shape, one wrapper up. */
test("a read-only ReferenceField keeps the record reachable and refuses the list", async () => {
  const user = userEvent.setup({ document });
  const changes: unknown[] = [];

  renderPanel(
    <FieldServicesProvider
      services={{ search: async () => [{ value: "rec_1", label: "Ada Lovelace" }] }}
    >
      <FormField label="Owner" readOnly>
        <ReferenceField
          field={readOnlyField("REFERENCE", {
            config: { resource: "people", selectedLabels: { rec_1: "Ada Lovelace" } },
          })}
          value="rec_1"
          path="owner"
          onChange={(next: unknown) => changes.push(next)}
          onBlur={() => {}}
        />
      </FormField>
    </FieldServicesProvider>,
  );

  const input = screen.getByRole("combobox") as HTMLInputElement;
  assert.equal(input.value, "Ada Lovelace");
  assert.equal(input.getAttribute("aria-readonly"), "true");
  assert.equal(input.disabled, false);

  await user.click(input);
  assert.equal(input.getAttribute("aria-expanded"), "false");
  assert.deepEqual(changes, []);
});

test("an editable ReferenceField opens its list", async () => {
  const user = userEvent.setup({ document });

  renderPanel(
    <FieldServicesProvider
      services={{ search: async () => [{ value: "rec_1", label: "Ada Lovelace" }] }}
    >
      <FormField label="Owner">
        <ReferenceField
          field={{
            ...readOnlyField("REFERENCE", {
              config: { resource: "people", selectedLabels: { rec_1: "Ada Lovelace" } },
            }),
            readOnly: false,
          }}
          value="rec_1"
          path="owner"
          onChange={() => {}}
          onBlur={() => {}}
        />
      </FormField>
    </FieldServicesProvider>,
  );

  const input = screen.getByRole("combobox");
  await user.click(input);
  assert.equal(input.getAttribute("aria-expanded"), "true");
});

const VOCABULARY = [
  { id: "t1", label: "Fiction", children: [{ id: "t1a", label: "Crime" }] },
  { id: "t2", label: "Reference" },
];

/**
 * `TAXONOMY` — shape 4 to shape 3, and the mechanical reason is worth an
 * assertion of its own: `role="tree"` is not among the roles ARIA defines
 * `aria-readonly` on, so shape 2 is not reachable here at all.
 */
test("a read-only TaxonomyField renders the chosen terms and no tree", async () => {
  const changes: unknown[] = [];

  renderPanel(
    <FieldServicesProvider services={{ taxonomy: async () => VOCABULARY }}>
      <FormField label="Topics" readOnly>
        <TaxonomyField
          field={readOnlyField("TAXONOMY", { config: { vocabulary: "topics" } })}
          value={["t1a", "t2"]}
          path="topics"
          onChange={(next: unknown) => changes.push(next)}
          onBlur={() => {}}
        />
      </FormField>
    </FieldServicesProvider>,
  );

  // The vocabulary arrives from a promise, so the first paint is the spinner.
  await screen.findByText("Crime");
  assert.ok(screen.getByText("Reference"));
  assert.equal(screen.queryByText("Fiction"), null, "an unchosen branch is not the value");
  assert.deepEqual(screen.queryAllByRole("tree"), []);
  assert.deepEqual(screen.queryAllByRole("checkbox"), []);
  assert.deepEqual(screen.queryAllByRole("button"), []);
  assert.deepEqual(changes, []);
});

test("an editable TaxonomyField is a tree, and ticking a term commits", async () => {
  const user = userEvent.setup({ document });
  const changes: unknown[] = [];

  renderPanel(
    <FieldServicesProvider services={{ taxonomy: async () => VOCABULARY }}>
      <FormField label="Topics">
        <TaxonomyField
          field={{
            ...readOnlyField("TAXONOMY", { config: { vocabulary: "topics" } }),
            readOnly: false,
          }}
          value={["t1a"]}
          path="topics"
          onChange={(next: unknown) => changes.push(next)}
          onBlur={() => {}}
        />
      </FormField>
    </FieldServicesProvider>,
  );

  await screen.findByRole("tree");
  await user.click(screen.getByRole("checkbox", { name: "Reference" }));
  assert.deepEqual(changes, [["t1a", "t2"]]);
});

/**
 * `PHONE` — the last of `schema-forms`' fourth shape.
 *
 * The dialling code was the skill's one example of shape 4, on the true
 * grounds that a native `<select>` ignores `readonly`. The example stopped
 * holding the moment `SELECT` stopped being disabled: the field would have
 * been a faded box beside a full-opacity one.
 */
test("a read-only PhoneField renders both halves the same way, neither disabled", async () => {
  const user = userEvent.setup({ document });
  const changes: string[] = [];

  renderPanel(
    <FormField label="Phone" readOnly>
      <PhoneField
        field={readOnlyField("PHONE")}
        value="+989123456789"
        path="phone"
        onChange={(next: string) => changes.push(next)}
        onBlur={() => {}}
      />
    </FormField>,
  );

  assert.equal(document.querySelectorAll("select").length, 0);
  const inputs = [...document.querySelectorAll("input")];
  assert.equal(inputs.length, 2);
  for (const input of inputs) {
    assert.equal(input.readOnly, true);
    assert.equal(input.disabled, false, "the two halves must make one claim");
  }
  assert.equal(inputs[0].value, "+98");
  // Grouped: the same digits, drawn the way a number is read.
  assert.equal(inputs[1].value, "912 345 6789");

  await user.type(inputs[1], "0");
  assert.deepEqual(changes, []);
});

test("an editable PhoneField still has its dialling-code select, and commits", async () => {
  const user = userEvent.setup({ document });
  const changes: string[] = [];

  renderPanel(
    <FormField label="Phone">
      <PhoneField
        field={{ ...readOnlyField("PHONE"), readOnly: false }}
        value="+989123456789"
        path="phone"
        onChange={(next: string) => changes.push(next)}
        onBlur={() => {}}
      />
    </FormField>,
  );

  const select = screen.getByRole("combobox") as HTMLSelectElement;
  await user.selectOptions(select, "+44");
  assert.deepEqual(changes, ["+449123456789"]);
});
