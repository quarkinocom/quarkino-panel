/**
 * The deposits screen: what it shows of each amount, what it asks for, and that it
 * only reads.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { screen, waitFor } from "@testing-library/react";

import { WalletDepositsScreen } from "../../src/screens/wallet-deposits/WalletDepositsScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const NBSP = " ";
const as = { permissions: ["wallet_deposits.*"] };
const list = <WalletDepositsScreen view="list" />;
const one = (id: string) => <WalletDepositsScreen view="detail" params={{ id }} />;

test("each amount is drawn in the currency that came with it, from its smallest unit", async () => {
  renderScreen(list, as);
  assert.ok((await screen.findAllByText("€12.50")).length >= 1);
  assert.ok(screen.getByText("$200.00"));
  assert.equal(screen.getAllByText(`100,000${NBSP}Toman`).length, 2);
  assert.equal(screen.getByText(`550,000${NBSP}Toman`).tagName, "SPAN");
});

test("a row opens its deposit, and a status filter is sent as the server's own", async () => {
  const { sent } = renderScreen(list, { ...as, search: "f.status=PAID" });
  const link = await screen.findByRole("link", { name: /^100,000 credit/ });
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
            paidAt: null,
            createdAt: "2026-12-18T11:00:00.000Z",
          },
        ],
        limit: 20,
        nextCursor: null,
      },
    }),
  });
  assert.equal((await screen.findAllByText("12,345 USDT , in its smallest unit")).length, 2);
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
      name: `Deposit of 550,000${NBSP}Toman · Zahra Karimi`,
    }),
  );
  assert.ok(screen.getByText("TRK-1003"));
  assert.ok(screen.getByText("ent_3"));
  assert.ok(screen.getByText(`500,000${NBSP}Toman`));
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
  assert.ok(await screen.findByRole("heading", { level: 1, name: /^واریز ۵۵۰٬۰۰۰ تومان/ }));
});
