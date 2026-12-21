/**
 * Payment methods: what the screen sends, what it refuses, and what it does
 * not offer.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { PaymentMethodsScreen } from "../../src/screens/payment-methods/PaymentMethodsScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const as = { permissions: ["payment_methods.*"] };
const list = <PaymentMethodsScreen view="list" />;
const detail = (id: string) => <PaymentMethodsScreen view="detail" params={{ id }} />;
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");

async function openRowMenu(name: string) {
  const row = await screen.findByRole("row", { name: new RegExp(name) });
  const menu = within(row)
    .getAllByRole("button")
    .find((one) => one.getAttribute("aria-haspopup"))!;
  fireEvent.keyDown(menu, { key: "Enter" });
}

test("the list draws the methods and leads to each one", async () => {
  renderScreen(list, as);
  const link = await screen.findByRole("link", { name: /^Bank transfer/ });
  assert.equal(link.getAttribute("href"), "/commerce/payment-methods/pm_transfer");
  assert.ok(screen.queryByText("Old card-to-card") === null);
});

test("a lower-case currency code is drawn as it was stored", async () => {
  renderScreen(list, as);
  assert.ok(await screen.findByText("eur"));
});

test("a refused list is refused, with nothing to create", async () => {
  renderScreen(list, { ...as, answer: () => refusal(403, "FORBIDDEN", "Not yours.") });
  assert.ok(await screen.findByText("Not yours."));
  assert.ok(screen.queryByRole("link", { name: "New method" }) === null);
});

test("switching a method off sends only that it is off", async () => {
  const { sent } = renderScreen(list, as);
  await openRowMenu("Bank transfer");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Switch off" }));
  fireEvent.click(await screen.findByRole("button", { name: "Switch off" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const [write] = writes(sent);
  assert.equal(write!.method, "PATCH");
  assert.equal(write!.path, "/admin/payments/methods/pm_transfer");
  assert.deepEqual(write!.body, { enabled: false });
});

test("the form says a taken key beside the key, and sends the codes in capitals", async () => {
  const { sent, pushed } = renderScreen(<PaymentMethodsScreen view="form" />, {
    ...as,
    answer: ({ method }) =>
      method === "POST"
        ? {
            ok: false,
            status: 422,
            body: {
              error: {
                code: "VALIDATION_FAILED",
                message: "Check the form.",
                details: { fields: { key: "Another method has this key." } },
              },
            },
          }
        : null,
  });
  const provider = await screen.findByLabelText(/^Provider/);
  await screen.findByRole("option", { name: "Redirect gateway" });
  fireEvent.change(provider, { target: { value: "offline" } });
  const codes = screen.getByLabelText(/^Currencies/);
  for (const value of ["eur", "EUR", "usd"]) {
    fireEvent.change(codes, { target: { value } });
    fireEvent.keyDown(codes, { key: "Enter" });
  }
  fireEvent.change(screen.getByLabelText(/^Key/), { target: { value: "card" } });
  fireEvent.change(screen.getByLabelText(/^Title/), { target: { value: "Card" } });
  fireEvent.submit(document.querySelector("form")!);
  assert.ok(await screen.findByText("Another method has this key."));
  assert.deepEqual(pushed, []);
  const body = writes(sent)[0]!.body as Record<string, unknown>;
  assert.equal(body.key, "card");
  assert.deepEqual(body.currencyCodes, ["EUR", "USD"]);
  assert.equal(body.providerKey, "offline");
  assert.ok(!("settings" in body) && !("credentials" in body));
});

test("the providers offered are the ones the instance knows", async () => {
  renderScreen(<PaymentMethodsScreen view="form" />, as);
  await screen.findByRole("option", { name: "Card" });
  assert.ok(screen.getByRole("option", { name: "Redirect gateway" }));
});

test("editing sends the settings only when they were changed", async () => {
  const { sent } = renderScreen(
    <PaymentMethodsScreen view="form" editing params={{ id: "pm_gateway" }} />,
    as,
  );
  await screen.findByDisplayValue("mode");
  await screen.findByDisplayValue("live");
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const body = writes(sent)[0]!.body as Record<string, unknown>;
  assert.ok(!("settings" in body));
  assert.deepEqual(body.currencyCodes, []);
});

test("an action is drawn only for whoever may do it", async () => {
  renderScreen(detail("pm_transfer"), { permissions: ["payment_methods.view"] });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "Bank transfer" }));
  assert.ok(screen.queryByRole("link", { name: "Edit" }) === null);
  assert.ok(screen.queryByRole("button", { name: "Replace credentials" }) === null);
});

test("the credentials dialog asks for the names the method stores and sends only what is typed", async () => {
  const { sent } = renderScreen(detail("pm_gateway"), as);
  await screen.findByRole("heading", { level: 1, name: "Online payment gateway" });
  fireEvent.click(screen.getByRole("button", { name: "Replace credentials" }));
  const box = await screen.findByLabelText(/merchantId/);
  fireEvent.change(box, { target: { value: "abc" } });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => assert.equal(writes(sent).length > 0, true));
  assert.deepEqual(writes(sent)[0]!.body, { credentials: { merchantId: "abc" } });
});

test("the page is drawn in Persian", async () => {
  renderScreen(list, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("link", { name: /^Bank transfer/ }));
  assert.ok(screen.getByRole("heading", { level: 1, name: "روش‌های پرداخت" }));
});
