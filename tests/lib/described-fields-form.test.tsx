import assert from "node:assert/strict";
import test from "node:test";

import { fireEvent, screen, waitFor } from "@testing-library/react";
import * as React from "react";

import { registerBasicFields, registerComplexFields } from "../../src/components/fields/index.tsx";
import { SchemaForm } from "../../src/components/ui/schema-form.tsx";
import type { FormValues } from "../../src/lib/forms/types.ts";
import {
  describedChanges,
  describedFields,
  describedValues,
  humanised,
  type DescribedField,
} from "../../src/lib/pages/described-fields.ts";
import { registerPageFields } from "../../src/lib/pages/fields.tsx";
import { renderPanel } from "../support/render.tsx";

registerBasicFields();
registerComplexFields();
registerPageFields();

const DECLARED: DescribedField[] = [
  { name: "endpoint", kind: "text", type: "string", required: true },
  { name: "accessKey", kind: "secret", type: "string", required: true, secret: true },
  { name: "regionCode", type: "string", pattern: "^[A-Z]{2}$", patternMessageKey: "x.region" },
  { name: "tier", type: "string", options: ["basic", "priority"] },
  { name: "callbackUrl", type: "string", systemOwned: true },
];
const STORED = { endpoint: "api.example.test", regionCode: "EU", tier: "basic", other: 1 };

function Form({ onSend }: { onSend: (body: Record<string, unknown>) => void }) {
  const fields = describedFields(
    DECLARED,
    {
      label: ({ name }) => humanised(name),
      option: (_field, value) => `Tier ${value}`,
      shape: () => "Two capital letters.",
      kept: "Leave empty to keep it",
    },
    { stored: STORED, holds: (name) => name === "accessKey" },
  );
  return (
    <SchemaForm
      fields={fields}
      defaultValues={describedValues(DECLARED, STORED)}
      submitLabel="Save"
      successMessage="Saved"
      onSubmit={(values: FormValues) => onSend(describedChanges(DECLARED, values, STORED))}
    />
  );
}

test("described settings are drawn as labelled controls, and what the server fills is not", async () => {
  renderPanel(<Form onSend={() => {}} />);
  assert.equal((screen.getByLabelText(/^Endpoint/) as HTMLInputElement).value, "api.example.test");
  await waitFor(() =>
    assert.equal((screen.getByLabelText(/^Access key/) as HTMLInputElement).tagName, "INPUT"),
  );
  const key = screen.getByLabelText(/^Access key/) as HTMLInputElement;
  assert.equal(key.type, "password");
  assert.equal(key.value, "");
  assert.equal(key.getAttribute("placeholder"), "Leave empty to keep it");
  assert.ok(key.getAttribute("aria-required") !== "true");
  const tier = screen.getByLabelText(/^Tier/) as HTMLSelectElement;
  assert.deepEqual([...tier.options].map(({ textContent }) => textContent).filter(Boolean), [
    "Tier basic",
    "Tier priority",
  ]);
  assert.ok(screen.queryByLabelText(/^Callback url/) === null);
});

test("a value of the wrong shape is said in the words of the shape, and nothing is sent", async () => {
  const sent: Record<string, unknown>[] = [];
  renderPanel(<Form onSend={(body) => sent.push(body)} />);
  fireEvent.change(screen.getByLabelText(/^Region code/), { target: { value: "eu" } });
  fireEvent.submit(document.querySelector("form")!);
  assert.ok((await screen.findAllByText("Two capital letters.")).length > 0);
  assert.equal(sent.length, 0);
});

test("a held secret left blank is kept, and an emptied setting is cleared", async () => {
  const sent: Record<string, unknown>[] = [];
  renderPanel(<Form onSend={(body) => sent.push(body)} />);
  fireEvent.change(screen.getByLabelText(/^Region code/), { target: { value: "" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(sent.length, 1));
  assert.deepEqual(sent[0], { endpoint: "api.example.test", regionCode: null, tier: "basic" });
});
