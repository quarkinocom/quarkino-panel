import assert from "node:assert/strict";
import test from "node:test";

/**
 * A bulk action that needs a value asks for it once, for the whole selection,
 * and sends it as `params`. Its button waits until every required value is in.
 */
import * as React from "react";
import { fireEvent, waitFor } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { BulkActionBar } from "../../src/components/ui/bulk-actions.tsx";
import type { BulkAction, BulkRunOptions } from "../../src/lib/api/bulk.ts";

const SET: BulkAction = {
  action: "set_status",
  label: "Set the status",
  asks: [
    {
      key: "status",
      label: "New status",
      kind: "select",
      options: [
        { value: "approved", label: "Approved" },
        { value: "closed", label: "Closed" },
      ],
    },
    { key: "note", label: "Note", kind: "text", optional: true },
  ],
};

test("an action asks for its value first, and sends it with the note it was given", async () => {
  const ran: BulkRunOptions[] = [];
  const view = renderPanel(
    <BulkActionBar
      count={2}
      actions={[SET]}
      subject={(count) => `${count} records`}
      onClear={() => {}}
      onRun={async (_action, options) => {
        ran.push(options);
        return {
          action: "set_status",
          processed: 0,
          succeeded: 0,
          failed: 0,
          dryRun: false,
          results: [],
        };
      }}
    />,
  );
  fireEvent.click(view.getByRole("button", { name: "Set the status" }));
  const dialog = await view.findByRole("dialog");
  const run = [...dialog.querySelectorAll("button")].find(
    (one) => one.textContent === "Set the status",
  )!;
  assert.ok(run.disabled, "it runs before a status is chosen");
  assert.equal(ran.length, 0);

  fireEvent.change(view.getByLabelText(/^New status/), { target: { value: "closed" } });
  fireEvent.change(view.getByLabelText(/^Note/), { target: { value: "Batch closed" } });
  assert.ok(!run.disabled);
  fireEvent.click(run);
  await waitFor(() => assert.equal(ran.length, 1));
  assert.deepEqual(ran[0]!.params, { status: "closed", note: "Batch closed" });
});

test("an optional value left empty is not sent", async () => {
  const ran: BulkRunOptions[] = [];
  const view = renderPanel(
    <BulkActionBar
      count={1}
      actions={[SET]}
      subject={(count) => `${count} records`}
      onClear={() => {}}
      onRun={async (_action, options) => {
        ran.push(options);
        return {
          action: "set_status",
          processed: 0,
          succeeded: 0,
          failed: 0,
          dryRun: false,
          results: [],
        };
      }}
    />,
  );
  fireEvent.click(view.getByRole("button", { name: "Set the status" }));
  await view.findByRole("dialog");
  fireEvent.change(view.getByLabelText(/^New status/), { target: { value: "approved" } });
  fireEvent.submit(view.getByLabelText(/^New status/).closest("form")!);
  await waitFor(() => assert.equal(ran.length, 1));
  assert.deepEqual(ran[0]!.params, { status: "approved" });
});
