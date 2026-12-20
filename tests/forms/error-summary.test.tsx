import assert from "node:assert/strict";
import test from "node:test";

/**
 * `SchemaForm`'s error summary: announced once by taking focus when a
 * submit fails, and each entry a link that puts the cursor in its field.
 */
import * as React from "react";
import { act, fireEvent, screen } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { SchemaForm } from "../../src/components/ui/schema-form.tsx";
import { registerBasicFields } from "../../src/components/fields/index.tsx";
import type { FieldMetadata } from "../../src/lib/forms/types.ts";

const fields: FieldMetadata[] = [
  { key: "name", type: "TEXT", label: "Name", required: true },
  { key: "password", type: "TEXT", label: "Password", required: true },
  {
    key: "confirm",
    type: "TEXT",
    label: "Confirm password",
    required: true,
    config: { equals: "password" },
  },
];

function mount(errorSummary: boolean) {
  registerBasicFields();
  return renderPanel(
    <SchemaForm
      fields={fields}
      defaultValues={{ password: "s3cret", confirm: "secret" }}
      onSubmit={() => {}}
      submitLabel="Save"
      successMessage="Saved"
      errorSummary={errorSummary}
    />,
  );
}

const submit = () =>
  act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
  });

test("a failed submit focuses the summary, which lists every problem in form order", async () => {
  mount(true);
  await submit();
  const summary = screen.getByRole("group", { name: /There are 2 problems/ });
  assert.equal(document.activeElement, summary);
  const links = [...summary.querySelectorAll("a")].map((a) => a.textContent);
  assert.deepEqual(links, [
    "Name: This is required.",
    "Confirm password: This must match Password.",
  ]);
  // Announced by focus, not by a live region that would speak on every blur.
  assert.equal(summary.closest('[role="alert"],[aria-live]'), null);
});

test("an entry is a real link to its field, and following it puts the cursor there", async () => {
  mount(true);
  await submit();
  const link = screen.getByRole("link", { name: /Confirm password/ });
  const target = document.getElementById(link.getAttribute("href")!.slice(1));
  assert.ok(target, "the fragment names an element on the page");
  fireEvent.click(link);
  assert.equal(document.activeElement, screen.getByRole("textbox", { name: /Confirm password/ }));
});

test("without the summary, a failed submit still focuses the first field", async () => {
  mount(false);
  await submit();
  assert.equal(screen.queryByRole("group", { name: /problem/ }), null);
  assert.equal(document.activeElement, screen.getByRole("textbox", { name: /^Name/ }));
});
