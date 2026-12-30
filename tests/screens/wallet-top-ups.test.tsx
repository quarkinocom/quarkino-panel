/**
 * The top-up products screen: what it shows of each amount, and the exact whole
 * numbers its forms send for the amounts a person typed.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { WalletTopUpsScreen } from "../../src/screens/wallet-top-ups/WalletTopUpsScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const as = { permissions: ["wallet_top_up_products.*", "currencies.list"] };
const list = <WalletTopUpsScreen view="list" />;
const one = (key: string) => <WalletTopUpsScreen view="detail" params={{ key }} />;
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");

/** A native list gets its options once the currencies have been read. */
async function choose(label: RegExp, value: string) {
  const select = (await screen.findByLabelText(label)) as HTMLSelectElement;
  await waitFor(() => assert.ok([...select.options].some((option) => option.value === value)));
  fireEvent.change(select, { target: { value } });
}

test("credit and price are each in the currency that came with them", async () => {
  renderScreen(list, as);
  const link = await screen.findByRole("link", { name: /^10 euro credit/ });
  assert.equal(link.getAttribute("href"), "/commerce/wallet-top-up-products/eur-10");
  assert.ok(screen.getByText("€10.00"));
  assert.ok(screen.getByText("$11.50"));
  assert.ok(screen.getAllByText("100,000 Toman").length >= 2);
});

test("a product names its currencies, not their codes", async () => {
  renderScreen(one("eur-10"), { ...as, locale: "fa" });
  assert.ok(await screen.findByText(/اعتبار به یورو/));
  assert.ok(screen.getByText(/^دلار/));
  assert.ok(screen.queryByText("USD") === null);
});

test("a product that is on and cannot be sold says so", async () => {
  renderScreen(one("credit-1m"), as);
  assert.ok(await screen.findByRole("heading", { level: 1, name: "1,000,000 credit" }));
  assert.ok(screen.getByText("Not sellable"));
});

test("a euro amount is sent as cents, and the price in its own currency", async () => {
  const { sent, pushed } = renderScreen(<WalletTopUpsScreen view="form" />, as);
  fireEvent.change(await screen.findByLabelText(/^Key/), { target: { value: "eur-12" } });
  await choose(/^Credit currency/, "EUR");
  await choose(/^Price currency/, "USD");
  fireEvent.change(screen.getByLabelText(/^Credit(?! currency)/), { target: { value: "12.5" } });
  fireEvent.change(screen.getByLabelText(/^Price(?! currency)/), { target: { value: "15" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.deepEqual(pushed, ["/commerce/wallet-top-up-products/eur-12"]));
  const [created] = writes(sent);
  assert.equal(created!.path, "/admin/wallet/top-up-products/");
  const body = created!.body as Record<string, unknown>;
  assert.equal(body.creditMinor, 1250);
  assert.equal(body.currencyCode, "EUR");
  assert.equal(body.priceMinor, 1500);
  assert.equal(body.priceCurrencyCode, "USD");
  assert.equal(body.enabled, false);
});

test("a toman amount is sent as it is, because toman has no smaller unit", async () => {
  const { sent } = renderScreen(<WalletTopUpsScreen view="form" />, as);
  fireEvent.change(await screen.findByLabelText(/^Key/), { target: { value: "gift-50" } });
  await choose(/^Credit currency/, "IRT");
  fireEvent.change(screen.getByLabelText(/^Credit(?! currency)/), { target: { value: "50000" } });
  fireEvent.change(screen.getByLabelText(/^Price(?! currency)/), { target: { value: "40000" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const body = writes(sent)[0]!.body as Record<string, unknown>;
  assert.equal(body.creditMinor, 50000);
  assert.equal(body.priceMinor, 40000);
  assert.equal("priceCurrencyCode" in body, false);
});

test("a key that is taken is said beside the form, and nothing is sent twice", async () => {
  const { sent } = renderScreen(<WalletTopUpsScreen view="form" />, {
    ...as,
    answer: ({ method }) =>
      method === "POST" ? refusal(409, "CONFLICT", "This key is taken.") : null,
  });
  fireEvent.change(await screen.findByLabelText(/^Key/), { target: { value: "credit-100" } });
  await choose(/^Credit currency/, "IRT");
  fireEvent.change(screen.getByLabelText(/^Credit(?! currency)/), { target: { value: "1000" } });
  fireEvent.change(screen.getByLabelText(/^Price(?! currency)/), { target: { value: "1000" } });
  fireEvent.submit(document.querySelector("form")!);
  assert.ok(await screen.findByText("This key is taken."));
  assert.equal(writes(sent).length, 1);
});

test("editing sends only the price that changed, in the smallest unit of its currency", async () => {
  const { sent } = renderScreen(
    <WalletTopUpsScreen view="edit" editing params={{ key: "eur-10" }} />,
    as,
  );
  const price = (await screen.findByLabelText(/^Price/)) as HTMLInputElement;
  await waitFor(() => assert.ok(price.value.length > 0));
  fireEvent.change(price, { target: { value: "12" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const [saved] = writes(sent);
  assert.equal(`${saved!.method} ${saved!.path}`, "PATCH /admin/wallet/top-up-products/eur-10");
  assert.deepEqual(saved!.body, { priceMinor: 1200 });
});

test("switching a product off asks first, and is sent once", async () => {
  const { sent } = renderScreen(one("eur-10"), as);
  await screen.findByRole("heading", { level: 1, name: "10 euro credit" });
  fireEvent.click(screen.getByRole("button", { name: "Switch off" }));
  const dialog = await screen.findByRole("alertdialog");
  assert.ok(within(dialog).getByText("Switch “10 euro credit” off?"));
  assert.equal(writes(sent).length, 0);
  fireEvent.click(within(dialog).getByRole("button", { name: "Switch off" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { enabled: false });
});

test("a product's actions are drawn only for whoever may do them", async () => {
  renderScreen(one("eur-10"), { permissions: ["wallet_top_up_products.view"] });
  await screen.findByRole("heading", { level: 1, name: "10 euro credit" });
  assert.ok(screen.queryByRole("button", { name: "Switch off" }) === null);
  assert.ok(screen.queryByRole("link", { name: "Edit" }) === null);
});

test("a product that is not there says so, and leads back", async () => {
  renderScreen(one("nope"), as);
  const back = await screen.findByRole("link", { name: "Back to the list" });
  assert.equal(back.getAttribute("href"), "/commerce/wallet-top-up-products");
});

test("a refused list is refused, with no way to try again", async () => {
  renderScreen(list, { ...as, answer: () => refusal(403, "FORBIDDEN", "Not yours.") });
  assert.ok(await screen.findByText("Not yours."));
  assert.ok(screen.queryByRole("button", { name: /again|retry/i }) === null);
});

test("the screen is Persian for a Persian reader, with the toman in its own word", async () => {
  renderScreen(list, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "بسته‌های شارژ" }));
  assert.ok((await screen.findAllByText(/۱۰۰٬۰۰۰\s*تومان/)).length > 0);
});

test("the app store is chosen from the server's, which says one is not connected", async () => {
  const { sent } = renderScreen(<WalletTopUpsScreen view="form" />, as);
  await choose(/^App store/, "cafebazaar");
  assert.ok(screen.getByRole("option", { name: "Myket · not connected" }));
  fireEvent.change(screen.getByLabelText(/^Key/), { target: { value: "qa-coins" } });
  await choose(/^Credit currency/, "EUR");
  fireEvent.change(screen.getByLabelText(/^Credit(?! currency)/), { target: { value: "1" } });
  fireEvent.change(screen.getByLabelText(/^Price(?! currency)/), { target: { value: "1" } });
  fireEvent.change(await screen.findByLabelText(/^Store product id/), {
    target: { value: "coins_100" },
  });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const body = writes(sent)[0]!.body as Record<string, unknown>;
  assert.equal(body.providerKey, "cafebazaar");
  assert.equal(body.providerProductId, "coins_100");
});

test("a product sold at no store asks for no id there, and sends neither", async () => {
  const { sent } = renderScreen(<WalletTopUpsScreen view="form" />, as);
  fireEvent.change(await screen.findByLabelText(/^Key/), { target: { value: "plain" } });
  assert.equal(screen.queryByLabelText(/^Store product id/), null);
  await choose(/^Credit currency/, "EUR");
  fireEvent.change(screen.getByLabelText(/^Credit(?! currency)/), { target: { value: "1" } });
  fireEvent.change(screen.getByLabelText(/^Price(?! currency)/), { target: { value: "1" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal("providerKey" in (writes(sent)[0]!.body as object), false);
});

test("the history says what the product was worth after each change", async () => {
  const { sent } = renderScreen(one("eur-10"), {
    permissions: [...as.permissions, "audit.list"],
    answer: ({ path }) =>
      path === "/admin/audit-logs/"
        ? {
            ok: true,
            status: 200,
            body: {
              logs: [
                {
                  id: "log_1",
                  action: "wallet_top_up_product.create",
                  actionLabel: "Created",
                  actionLabelKey: null,
                  actor: {
                    id: "u1",
                    displayName: "Sara Mohammadi",
                    avatarUrl: null,
                    deleted: false,
                  },
                  createdAt: "2026-10-23T08:00:00.000Z",
                  targetType: "wallet_top_up_product",
                  targetId: "eur-10",
                  metadata: { creditMinor: 1000, priceMinor: 1100 },
                },
              ],
              total: 1,
              page: 1,
              pageSize: 100,
            },
          }
        : null,
  });
  fireEvent.mouseDown(await screen.findByRole("tab", { name: "History" }), { button: 0 });
  assert.ok(await screen.findByText("Sara Mohammadi created the product"));
  assert.ok(screen.getByText("Credit €10.00 · price $11.00"));
  const asked = sent.find(({ path }) => path === "/admin/audit-logs/")!;
  assert.equal(asked.query?.targetId, "eur-10");
});
