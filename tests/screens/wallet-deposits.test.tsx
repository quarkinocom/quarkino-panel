/**
 * The deposits screen: what it shows of each amount, what it asks for, and that it
 * only reads.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { screen, waitFor, within } from "@testing-library/react";

import { WalletDepositsScreen } from "../../src/screens/wallet-deposits/WalletDepositsScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const as = { permissions: ["wallet_deposits.*"] };
const list = <WalletDepositsScreen view="list" />;
const one = (id: string) => <WalletDepositsScreen view="detail" params={{ id }} />;

test("each amount is drawn in the currency that came with it, from its smallest unit", async () => {
  renderScreen(list, as);
  assert.ok((await screen.findAllByText("€12.50")).length >= 1);
  assert.ok(screen.getAllByText("$200.00").length >= 1);
  assert.equal(screen.getAllByText("100,000 Toman").length, 2);
  assert.equal(screen.getAllByText("550,000 Toman")[0]!.tagName, "BDI");
});

test("a row opens its deposit, and a status filter is sent as the server's own", async () => {
  const { sent } = renderScreen(list, { ...as, search: "f.status=PAID" });
  const link = await screen.findByRole("link", { name: /Negar Rezaei/ });
  assert.equal(link.getAttribute("href"), "/commerce/wallet-deposits/dep_1");
  const asked = sent.find(({ path }) => path === "/admin/wallet/deposits/");
  assert.equal(asked!.query?.status, "PAID");
});

test("a currency the panel cannot divide is not guessed at", async () => {
  renderScreen(list, {
    ...as,
    answer: () => ({
      ok: true,
      status: 200,
      body: {
        items: [
          {
            depositId: "dep_x",
            walletId: "wal_x",
            userId: null,
            status: "PAID",
            amountMinor: 12345,
            currencyCode: "USDT",
            priceMinor: 12345,
            priceCurrencyCode: "USDT",
            product: { key: "free-amount", title: null },
            paidBy: null,
            payment: null,
            rejectReason: null,
            entryId: null,
            reversedMinor: 0,
            refundReportedAt: null,
            paidAt: null,
            createdAt: "2026-12-18T11:00:00.000Z",
          },
        ],
        limit: 20,
        nextCursor: null,
      },
    }),
  });
  assert.equal((await screen.findAllByText("12,345 USDT, in its smallest unit")).length, 2);
});

test("a deposit says what was credited and what was paid, and offers nothing to do", async () => {
  const { sent } = renderScreen(one("dep_2"), as);
  assert.ok(
    await screen.findByRole("heading", { level: 1, name: "Deposit of €12.50 · Ali Nouri" }),
  );
  assert.ok(screen.getAllByText("€12.50").length >= 2);
  assert.ok(screen.getAllByText("Pending").length >= 1);
  assert.equal(sent.filter(({ method }) => method !== "GET").length, 0);
});

test("a reversed deposit shows its payment and its ledger entry", async () => {
  renderScreen(one("dep_3"), as);
  assert.ok(
    await screen.findByRole("heading", {
      level: 1,
      name: /^Deposit of 550,000\sToman · Zahra Karimi$/,
    }),
  );
  assert.ok(screen.getByText("TRK-1003"));
  assert.ok(screen.getByText("ent_3"));
  assert.ok(screen.getByText("500,000 Toman"));
});

test("a deposit that is not there says so, and leads back", async () => {
  renderScreen(one("dep_none"), as);
  const back = await screen.findByRole("link", { name: "Back to the list" });
  assert.equal(back.getAttribute("href"), "/commerce/wallet-deposits");
});

test("a list with nothing in it says so", async () => {
  renderScreen(list, {
    ...as,
    answer: () => ({ ok: true, status: 200, body: { items: [], limit: 20, nextCursor: null } }),
  });
  assert.ok(await screen.findByText("No deposits yet"));
  await waitFor(() => assert.ok(screen.queryByRole("table") === null));
});

test("a refused list is refused, with no way to try again", async () => {
  renderScreen(list, { ...as, answer: () => refusal(403, "FORBIDDEN", "Not yours.") });
  assert.ok(await screen.findByText("Not yours."));
  assert.ok(screen.queryByRole("button", { name: /again|retry/i }) === null);
});

test("the screen is Persian for a Persian reader, with the toman in its own word", async () => {
  renderScreen(one("dep_3"), { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1, name: /^واریز ۵۵۰٬۰۰۰\sتومان/ }));
});

test("how many there are is counted for the same filters, and days go as instants", async () => {
  const { sent } = renderScreen(list, {
    ...as,
    search: "f.status=PAID&from=2026-12-01&to=2026-12-31",
  });
  assert.ok(await screen.findByText("2 deposits"));
  const counted = sent.find(({ path }) => path === "/admin/wallet/deposits/count")!.query!;
  const listed = sent.find(({ path }) => path === "/admin/wallet/deposits/")!.query!;
  assert.equal(counted.status, "PAID");
  assert.match(String(counted.from), /T.*Z$/);
  assert.deepEqual([listed.from, listed.to], [counted.from, counted.to]);
});

test("a deposit refunded after its credit was spent says what is owed, and has no payment", async () => {
  renderScreen(one("dep_5"), { permissions: [...as.permissions, "users.view"] });
  assert.ok(await screen.findByText("550,000 Toman is still owed"));
  assert.ok(screen.getByText("Refunded, still owed"));
  assert.equal(
    screen.getByRole("link", { name: "Open the wallet" }).getAttribute("href"),
    "/commerce/wallets/wal_hossein",
  );
  assert.equal(screen.queryByRole("link", { name: "Payment" }), null);
});

test("a deposit leads to its own payment", async () => {
  renderScreen(one("dep_1"), as);
  const link = await screen.findByRole("link", { name: "Payment" });
  assert.equal(
    link.getAttribute("href"),
    "/commerce/payment-transactions?f.kind=wallet_deposit&f.relatedId=dep_1",
  );
});

test("the list says which paid deposit is still owed on", async () => {
  renderScreen(list, as);
  const table = await screen.findByRole("table");
  assert.equal(within(table).getAllByText("Refunded, still owed").length, 1);
});
