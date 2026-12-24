/**
 * A record deleted from its own page is not read again: the page goes to the
 * list, and asking for what was just deleted is a 404 in the console.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import { WebhooksScreen } from "../../src/screens/webhooks/WebhooksScreen.tsx";
import { renderScreen } from "../support/screen.tsx";

test("deleting from a detail page asks nothing more of the deleted record", async () => {
  const { sent, pushed } = renderScreen(<WebhooksScreen view="detail" params={{ id: "wh_1" }} />, {
    permissions: ["webhooks.*"],
  });
  await screen.findByRole("heading", { level: 1 });
  fireEvent.keyDown(await screen.findByRole("button", { name: /more|actions/i }), {
    key: "Enter",
  });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete subscription" }));
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.change(within(dialog).getByRole("textbox"), { target: { value: "DELETE" } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Delete forever" }));
  await waitFor(() => assert.deepEqual(pushed, ["/system/webhooks"]));
  // Long enough for a refetch the delete set off to have been sent.
  await new Promise((resolve) => setTimeout(resolve, 50));
  const deleted = sent.findIndex(({ method }) => method === "DELETE");
  assert.ok(deleted >= 0);
  const after = sent
    .slice(deleted + 1)
    .filter(
      ({ path }) => path === "/admin/webhooks/wh_1" || path.startsWith("/admin/webhooks/wh_1/"),
    );
  assert.deepEqual(
    after.map(({ method, path }) => `${method} ${path}`),
    [],
  );
});
