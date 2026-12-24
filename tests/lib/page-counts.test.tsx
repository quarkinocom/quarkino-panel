/**
 * The counts in a page's header: the line under a list's title, read from the
 * server's totals, and the number beside a tab that holds one table.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { screen, waitFor, within } from "@testing-library/react";

import { CampaignsScreen } from "../../src/screens/campaigns/CampaignsScreen.tsx";
import { WebhooksScreen } from "../../src/screens/webhooks/WebhooksScreen.tsx";
import { renderScreen } from "../support/screen.tsx";

test("a list says under its title how many there are, from the server's total", async () => {
  const { sent } = renderScreen(<CampaignsScreen view="list" />, {
    permissions: ["coupons.*", "currencies.list"],
  });
  const line = await screen.findByText(/^\d+ campaigns?$/);
  const rows = within(await screen.findByRole("table")).getAllByRole("row").length - 1;
  assert.equal(line.textContent, `${rows} campaign${rows === 1 ? "" : "s"}`);
  // Counted by asking for one row, never by counting a page of them.
  assert.ok(
    sent.some(
      ({ method, path, query }) =>
        method === "GET" &&
        path === "/admin/campaigns/" &&
        Object.entries(query ?? {}).some(
          ([key, value]) => /size|limit/i.test(key) && String(value) === "1",
        ),
    ),
  );
});

test("the line is drawn in the page's language and digits", async () => {
  renderScreen(<CampaignsScreen view="list" />, {
    permissions: ["coupons.*", "currencies.list"],
    locale: "fa",
  });
  assert.ok(await screen.findByText(/^[۰-۹]+ کمپین$/));
});

test("a tab that holds one table shows its total beside its name, and keeps its name", async () => {
  renderScreen(<WebhooksScreen view="detail" params={{ id: "wh_1" }} />, {
    permissions: ["webhooks.*"],
  });
  const tab = await screen.findByRole("tab", { name: "Deliveries" });
  await waitFor(() => assert.match(tab.textContent ?? "", /^Deliveries\d+$/));
});
