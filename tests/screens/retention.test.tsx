/**
 * Data retention: the report, and the preview that deletes nothing.
 */
import assert from "node:assert/strict";
import test, { afterEach } from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import {
  dryRunRetention,
  purgeRetentionNow,
} from "../../src/lib/api/generated/quarkino-operations.ts";
import { MOBILE_QUERY } from "../../src/hooks/useMediaQuery.ts";
import { RetentionScreen } from "../../src/screens/retention/RetentionScreen.tsx";
import { setMediaQuery } from "../support/dom.ts";
import { refusal, renderScreen } from "../support/screen.tsx";

afterEach(() => setMediaQuery(MOBILE_QUERY, false));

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
  assert.match(dialog.textContent ?? "", /46,480 rows of EntryVisit/);
  fireEvent.click(within(dialog).getByRole("button", { name: "Purge" }));

  const done = await screen.findByRole("table", { name: "What was deleted" });
  assert.ok(within(done).getByText("LoginAttempt"));
  assert.ok(within(done).getByText("security-retention"));
  assert.ok(screen.getByText("The purge is done"));
  // The result takes the preview's place: what it counted is no longer so.
  assert.equal(screen.queryByRole("table", { name: "Tables" }), null);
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
  assert.ok(await within(dialog).findByText("Running."));
  assert.ok(screen.queryByRole("table", { name: "What was deleted" }) === null);
});

test("the last run is a figure beside the counts", async () => {
  renderScreen(<RetentionScreen view="report" />, as);
  // The table's column says it too; the figure is the one beside the counts.
  const figure = await screen.findByText("Purgeable tables");
  // The row of stat cards, not a card's own header row, which wraps too.
  const row = figure.closest(".flex-wrap.gap-4") as HTMLElement;
  assert.ok(within(row).getByText("Last run"));
  assert.ok(row.querySelector("time"), "the last run is not a time in a card");
});

test("on a phone each table is a card, not a table to scroll sideways", async () => {
  setMediaQuery(MOBILE_QUERY, true);
  renderScreen(<RetentionScreen view="report" />, as);
  const list = await screen.findByRole("list", { name: "Tables" });
  assert.equal(screen.queryByRole("table", { name: "Tables" }), null);
  const card = within(list).getByText("LoginAttempt").closest("li")!;
  assert.ok(within(card).getByText("security-retention"));
  assert.ok(within(list).getByText("No purge job"));
  assert.ok(screen.getByRole("link", { name: "Preview the purge" }));
});

test("a purge that failed on the way does not claim anything, and leads to the audit log", async () => {
  renderScreen(<RetentionScreen view="dry" />, {
    ...as,
    permissions: [...as.permissions, "audit.list"],
    answer: ({ method }) => (method === "POST" ? refusal(500, "INTERNAL", "It broke.") : null),
  });
  fireEvent.click(await screen.findByRole("button", { name: "Purge now" }));
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Purge" }));
  assert.ok(await screen.findByText("Part of it may be done"));
  const link = screen.getByRole("link", { name: "Audit log" });
  assert.equal(link.getAttribute("href"), "/system/audit?f.action=retention.purge");
});

test("a table with a setting of its own leads to it, and another does not", async () => {
  renderScreen(<RetentionScreen view="report" />, as);
  const link = await screen.findByRole("link", { name: /window of LoginAttempt/ });
  assert.equal(link.getAttribute("href"), "/system/settings/keys?q=security_log_retention_days");
  assert.equal(screen.queryByRole("link", { name: /window of OtpToken/ }), null);
});
