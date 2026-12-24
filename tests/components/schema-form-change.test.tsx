/**
 * A form tells its caller of a change once it is drawn, so a caller that keeps
 * state of its own may set it; and a sentence typed reads in its own direction
 * while an empty box keeps the page's side.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent } from "@testing-library/react";

import { registerBasicFields } from "../../src/components/fields/index.tsx";
import { SchemaForm } from "../../src/components/ui/schema-form.tsx";
import { renderPanel } from "../support/render.tsx";

registerBasicFields();

const fields = [
  { key: "tagline", type: "TEXT" as const, label: "Tagline", required: false },
  { key: "about", type: "TEXTAREA" as const, label: "About", required: false },
];

function Dirtied() {
  const [dirty, setDirty] = React.useState(false);
  return (
    <>
      <output data-testid="dirty">{dirty ? "dirty" : "clean"}</output>
      <SchemaForm
        fields={fields}
        onChange={() => setDirty(true)}
        onSubmit={() => {}}
        submitLabel="Save"
        successMessage="Saved"
      />
    </>
  );
}

test("a caller that sets its own state on a change is not setting it while the form renders", () => {
  const errors: unknown[][] = [];
  const original = console.error;
  console.error = (...args: unknown[]) => errors.push(args);
  try {
    const view = renderPanel(<Dirtied />);
    fireEvent.change(view.getByLabelText(/Tagline/), { target: { value: "Clear work." } });
    assert.equal(view.getByTestId("dirty").textContent, "dirty");
    assert.equal(
      errors.filter((args) => String(args[0]).includes("Cannot update a component")).length,
      0,
    );
    view.unmount();
  } finally {
    console.error = original;
  }
});

test("typed words read in their own direction, and an empty box keeps the page's side", () => {
  const view = renderPanel(<Dirtied />, { locale: "fa" });
  const tagline = view.getByLabelText(/Tagline/);
  const about = view.getByLabelText(/About/);
  assert.equal(tagline.getAttribute("dir"), null);
  assert.equal(about.getAttribute("dir"), null);
  fireEvent.change(tagline, { target: { value: "Clear work, done well." } });
  fireEvent.change(about, { target: { value: "We make things." } });
  assert.equal(tagline.getAttribute("dir"), "auto");
  assert.equal(about.getAttribute("dir"), "auto");
  view.unmount();
});
