/**
 * A form's heading as the boards draw it: an edit is named by its record, with
 * where the record has got to beside it and what else an edit does behind ⋯;
 * a form that makes something experimental says so.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import { BroadcastsScreen } from "../../src/screens/broadcasts/BroadcastsScreen.tsx";
import { FormsScreen } from "../../src/screens/forms/FormsScreen.tsx";
import { renderScreen } from "../support/screen.tsx";

test("an edit is named by its record, with its status and its other actions beside it", async () => {
  renderScreen(<FormsScreen view="edit" editing params={{ id: "form_quote" }} />, {
    permissions: ["forms.*", "submissions.*", "media.*"],
  });
  const heading = await screen.findByRole("heading", { level: 1, name: "Request a quote" });
  const header = heading.closest("header")!;
  assert.ok(within(header).getByText("Published"));
  const more = within(header).getByRole("button", { name: "More actions" });
  fireEvent.keyDown(more, { key: "Enter" });
  assert.ok(await screen.findByRole("menuitem", { name: "Disable" }));
  assert.ok(screen.getByRole("menuitem", { name: "Back to draft" }));
  assert.ok(screen.getByRole("menuitem", { name: "Delete" }));
});

test("a new form has no ⋯: there is nothing yet to disable or delete", async () => {
  renderScreen(<FormsScreen view="form" />, { permissions: ["forms.*"] });
  const heading = await screen.findByRole("heading", { level: 1 });
  await waitFor(() =>
    assert.equal(
      within(heading.closest("header")!).queryByRole("button", { name: "More actions" }),
      null,
    ),
  );
});

test("a form that makes something experimental says so beside its title", async () => {
  renderScreen(<BroadcastsScreen view="form" />, {
    permissions: ["broadcasts.*", "notifications.list"],
  });
  const heading = await screen.findByRole("heading", { level: 1 });
  assert.ok(within(heading.closest("header")!).getByText("Experimental"));
});
