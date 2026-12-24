import assert from "node:assert/strict";
import test from "node:test";

import { fireEvent, screen } from "@testing-library/react";
import * as React from "react";

import { registerBasicFields, registerComplexFields } from "../../src/components/fields/index.tsx";
import { FieldServicesProvider } from "../../src/components/fields/services.tsx";
import Button from "../../src/components/ui/button.tsx";
import { SchemaForm } from "../../src/components/ui/schema-form.tsx";
import type { FieldMetadata } from "../../src/lib/forms/types.ts";
import { renderPanel } from "../support/render.tsx";

/**
 * A `Button` is a button unless it says it is a submit.
 *
 * The platform's default for a `<button>` with no `type` is `submit`, and
 * `MediaField`'s *Add files* — a `Button` inside `SchemaForm`'s `<form>` —
 * submitted the form the operator was filling in. Proven by a throwaway test
 * on the issue; this is the one that stays.
 *
 * Sign-in is held in `e2e/auth.spec.ts`, because it imports an
 * `.svg` that only the bundler can load.
 */

registerBasicFields();
registerComplexFields();

test("Button is type=button unless it says otherwise, and asChild is left alone", () => {
  renderPanel(
    <>
      <Button>Plain</Button>
      <Button type="submit">Send</Button>
      <Button asChild>
        <a href="/somewhere">Link</a>
      </Button>
    </>,
  );
  assert.equal(screen.getByRole("button", { name: "Plain" }).getAttribute("type"), "button");
  assert.equal(screen.getByRole("button", { name: "Send" }).getAttribute("type"), "submit");
  // A `type` on an anchor is a MIME type, not a behaviour.
  assert.equal(screen.getByRole("link", { name: "Link" }).getAttribute("type"), null);
});

test("Add files in a SchemaForm opens the picker and does not submit", async () => {
  const fields: FieldMetadata[] = [
    { key: "photos", type: "GALLERY", label: "Photos", required: false },
  ];
  let submits = 0;
  const view = renderPanel(
    <FieldServicesProvider
      services={{ upload: async () => ({ id: "a", url: "/a.png", name: "a.png" }) as never }}
    >
      <SchemaForm
        fields={fields}
        onSubmit={() => {
          submits += 1;
        }}
        submitLabel="Save"
        successMessage="Saved"
      />
    </FieldServicesProvider>,
  );

  // The uploader is fetched when a form draws it.
  const add = await screen.findByRole("button", { name: "Add files" });
  const picker = view.container.querySelector<HTMLInputElement>('input[type="file"]')!;
  let opened = 0;
  picker.addEventListener("click", (event) => {
    opened += 1;
    // jsdom has no file dialog; the click reaching the input is the claim.
    event.preventDefault();
  });

  fireEvent.click(add);
  assert.equal(opened, 1, "the file input was never clicked");
  assert.equal(submits, 0, "Add files submitted the form it is in");

  // And the form's own submit still submits.
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  return new Promise<void>((resolve) =>
    setTimeout(() => {
      assert.equal(submits, 1, "Save no longer submits");
      resolve();
    }, 20),
  );
});
