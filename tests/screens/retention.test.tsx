/**
 * Data retention: the report, and the preview that deletes nothing.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import {
  dryRunRetention,
  purgeRetentionNow,
} from "../../src/lib/api/generated/quarkino-operations.ts";
import { RetentionScreen } from "../../src/screens/retention/RetentionScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const as = { permissions: ["settings.*"], capabilities: ["settings:manage"] };

test("the report draws each table, its job and what the report does not cover", async () => {
  renderScreen(<RetentionScreen view="report" />, as);
  const table = await screen.findByRole("table", { name: "Tables" });
  assert.ok(within(table).getByText("LoginAttempt"));
  assert.ok(within(table).getByText("security-retention"));
  assert.ok(within(table).getByText("No purge job"));
  assert.ok(within(table).getByText(/Count unknown/));
  assert.ok(screen.getByText("Generated export files"));
  const preview = screen.getByRole("link", { name: "Preview the purge" });
  assert.equal(preview.getAttribute("href"), "/system/retention/dry-run");
});

test("the preview is a read, says nothing was deleted, and sends nothing else", async () => {
  const { sent } = renderScreen(<RetentionScreen view="dry" />, as);
  const table = await screen.findByRole("table", { name: "Tables" });
  assert.ok(within(table).getByText("RefreshToken"));
  assert.ok(within(table).getByText("Deleted with the accounts they belong to"));
  assert.ok(screen.getByText("Dry run"));
  assert.ok(screen.getByText(/Nothing was deleted/));
  assert.deepEqual(
    sent.map(({ method, path }) => `${method} ${path}`),
    [`GET ${dryRunRetention.path}`],
  );
});

test("a refused read is refused, with no way to try again", async () => {
  renderScreen(<RetentionScreen view="dry" />, {
    ...as,
    answer: () => refusal(403, "FORBIDDEN", "Not yours."),
  });
  assert.ok(await screen.findByText("Not yours."));
  assert.ok(screen.queryByRole("button", { name: /try again|retry/i }) === null);
});

test("the screen is Persian for a Persian reader", async () => {
  renderScreen(<RetentionScreen view="report" />, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("table", { name: "جدول‌ها" }));
});

test("purging now names how many rows the preview counted, and shows what was deleted", async () => {
  const { sent } = renderScreen(<RetentionScreen view="dry" />, as);
  await screen.findByRole("table", { name: "Tables" });
  fireEvent.click(screen.getByRole("button", { name: "Purge now" }));
  const dialog = await screen.findByRole("alertdialog");
  assert.match(dialog.textContent ?? "", /counted 48,210 rows/);
  fireEvent.click(within(dialog).getByRole("button", { name: "Purge" }));

  const done = await screen.findByRole("table", { name: "What was deleted" });
  assert.ok(within(done).getByText("LoginAttempt"));
  assert.ok(screen.getByText(/Purged, finished at/));
  await waitFor(() =>
    assert.ok(
      sent.some(({ method, path }) => method === "POST" && path === purgeRetentionNow.path),
    ),
  );
});

test("a purge already running is said in the dialog, and nothing is claimed deleted", async () => {
  renderScreen(<RetentionScreen view="dry" />, {
    ...as,
    answer: ({ method }) =>
      method === "POST"
        ? {
            ok: false,
            status: 409,
            body: {
              error: {
                code: "CONFLICT",
                key: "retention.purge_running",
                message: "Running.",
              },
            },
          }
        : null,
  });
  await screen.findByRole("table", { name: "Tables" });
  fireEvent.click(screen.getByRole("button", { name: "Purge now" }));
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Purge" }));
  assert.ok(await within(dialog).findByText(/A purge is already running, so nothing was deleted/));
  assert.ok(screen.queryByRole("table", { name: "What was deleted" }) === null);
});

test("an operator without the instance's settings is not offered a purge", async () => {
  renderScreen(<RetentionScreen view="dry" />, { permissions: ["settings.*"] });
  await screen.findByRole("table", { name: "Tables" });
  assert.ok(screen.queryByRole("button", { name: "Purge now" }) === null);
});
