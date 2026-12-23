/**
 * The six extended types through the form renderer: registered by one call,
 * parsed on the way in, serialised on the way out, and refused by their own
 * rules before the server hears about them.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { renderPanel } from "../support/render.tsx";
import { SchemaForm } from "../../src/components/ui/schema-form.tsx";
import {
  EXTENDED_FIELD_TYPES,
  registerExtendedFields,
} from "../../src/components/fields/extended.tsx";
import { getField } from "../../src/lib/forms/registry.ts";
import type { FieldMetadata, FormValues } from "../../src/lib/forms/types.ts";

registerExtendedFields();

const FIELDS: FieldMetadata[] = [
  { key: "color", type: "COLOR", label: "Brand colour", required: false },
  { key: "slug", type: "SLUG", label: "Address", required: false, config: { prefix: "/blog/" } },
  { key: "headers", type: "KEYVALUE", label: "Headers", required: false },
  {
    key: "title",
    type: "TRANSLATIONS",
    label: "Title",
    required: false,
    config: {
      locales: [
        { code: "en", label: "English", dir: "ltr" },
        { code: "fa", label: "فارسی", dir: "rtl" },
      ],
    },
  },
  { key: "size", type: "RANGE", label: "Order size", required: false },
  { key: "startsAt", type: "DATETIME", label: "Starts at", required: false },
];

test("every extended type is registered, with a control", () => {
  for (const type of EXTENDED_FIELD_TYPES) assert.ok(getField(type)?.control, type);
  // Idempotent, like the other two sets.
  registerExtendedFields();
});

test("each type draws its control, named by the field's label", async () => {
  renderPanel(
    <SchemaForm fields={FIELDS} onSubmit={() => {}} submitLabel="Save" successMessage="Saved" />,
  );
  // All but the slug are fetched when a form draws them.
  assert.ok(await screen.findByRole("textbox", { name: /Brand colour/ }));
  assert.ok(screen.getByRole("textbox", { name: /Address/ }));
  for (const name of [/Headers/, /Title/, /Order size/, /Starts at/]) {
    assert.ok(await screen.findByRole("group", { name }), String(name));
  }
});

test("server shapes are parsed in and one wire shape is serialised out", async () => {
  const user = userEvent.setup({ document });
  let sent: FormValues | undefined;
  renderPanel(
    <SchemaForm
      fields={FIELDS}
      defaultValues={{
        color: "#4af",
        slug: "spring-sale",
        headers: { a: "1" },
        title: { en: "Sale", fa: "حراج", extra: 3 },
        size: [1, 5],
        startsAt: "2026-09-22T14:30:00Z",
      }}
      onSubmit={(values) => {
        sent = values;
      }}
      submitLabel="Save"
      successMessage="Saved"
    />,
  );
  await user.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => assert.ok(sent));
  assert.deepEqual(sent, {
    color: "#44AAFF",
    slug: "spring-sale",
    headers: [{ key: "a", value: "1" }],
    title: { en: "Sale", fa: "حراج" },
    size: { from: 1, to: 5 },
    startsAt: "2026-09-22T14:30:00.000Z",
  });
});

test("a start past the end is refused before anything is sent", async () => {
  const user = userEvent.setup({ document });
  let submitted = false;
  renderPanel(
    <SchemaForm
      fields={FIELDS}
      defaultValues={{ size: { from: 9, to: 2 } }}
      onSubmit={() => {
        submitted = true;
      }}
      submitLabel="Save"
      successMessage="Saved"
    />,
  );
  await user.click(screen.getByRole("button", { name: "Save" }));
  assert.equal(submitted, false);
  assert.ok(screen.getAllByText("The start must not be above the end.").length >= 1);
});
