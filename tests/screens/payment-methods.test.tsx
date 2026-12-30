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
  await screen.findByRole("option", { name: "Offline payment" });
  fireEvent.change(provider, { target: { value: "offline" } });
  fireEvent.click(screen.getByRole("switch", { name: /^Offline/ }));
  const codes = screen.getByLabelText(/^Currencies/);
  for (const value of ["eur", "EUR", "usd"]) {
    fireEvent.change(codes, { target: { value } });
    fireEvent.keyDown(codes, { key: "Enter" });
  }
  fireEvent.change(screen.getByLabelText(/^Key/), { target: { value: "card" } });
  fireEvent.change(screen.getByLabelText(/^Title/), { target: { value: "Card" } });
  // The offline provider declares nothing, so nothing is asked for it.
  assert.ok(await screen.findByText("This provider does not say which credentials it needs."));
  fireEvent.submit(document.querySelector("form")!);
  assert.ok(await screen.findByText("Another method has this key."));
  assert.deepEqual(pushed, []);
  const body = writes(sent)[0]!.body as Record<string, unknown>;
  assert.equal(body.key, "card");
  assert.deepEqual(body.currencyCodes, ["EUR", "USD"]);
  assert.equal(body.providerKey, "offline");
  assert.ok(!("settings" in body) && !("credentials" in body));
});

test("the providers offered are the ones the instance knows, by their names in its language", async () => {
  renderScreen(<PaymentMethodsScreen view="form" />, as);
  await screen.findByRole("option", { name: "ZarinPal" });
  assert.ok(screen.getByRole("option", { name: "Behpardakht Mellat" }));
  assert.ok(screen.getByRole("option", { name: "Pasargad Electronic Payment (PEP)" }));
  assert.ok(screen.getByText("Choose a provider first: its credentials and settings appear here."));
});

test("each provider's own credentials and settings are drawn, and only those are sent", async () => {
  const { sent } = renderScreen(<PaymentMethodsScreen view="form" />, as);
  const provider = await screen.findByLabelText(/^Provider/);
  await screen.findByRole("option", { name: "ZarinPal" });

  fireEvent.change(provider, { target: { value: "zarinpal" } });
  const merchant = await screen.findByLabelText(/^Merchant ID/);
  assert.ok(screen.getByLabelText(/^Return address/));
  assert.ok(screen.getByRole("switch", { name: /^Use the gateway's test environment/ }));
  assert.ok(screen.getByText(/^Not set yet\. Until it is filled/));
  // The gateway's own step, which no call does: a line for each thing to register.
  assert.ok(screen.getByText("Register with the gateway first"));
  assert.ok(screen.getByText("Ask whoever runs the server for its IP address"));
  assert.ok(screen.getByText(/^This instance’s API domain/));
  fireEvent.change(screen.getByLabelText(/^Return address/), {
    target: { value: "https://pay.example.test/back" },
  });
  assert.ok(await screen.findByText("pay.example.test"));
  fireEvent.change(screen.getByLabelText(/^Return address/), { target: { value: "" } });
  fireEvent.change(merchant, { target: { value: "zp-merchant" } });

  fireEvent.change(provider, { target: { value: "pasargad" } });
  const terminal = await screen.findByLabelText(/^Terminal number/);
  assert.ok(screen.queryByLabelText(/^Merchant ID/) === null);
  fireEvent.change(screen.getByLabelText(/^Username/), { target: { value: "shop" } });
  fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: "s3cret" } });
  fireEvent.change(terminal, { target: { value: "7" } });
  fireEvent.change(screen.getByLabelText(/^Service address/), {
    target: { value: "https://pep.example.test/terminal-7" },
  });
  fireEvent.change(screen.getByLabelText(/^Key/), { target: { value: "pep" } });
  fireEvent.change(screen.getByLabelText(/^Title/), { target: { value: "Pasargad" } });
  fireEvent.submit(document.querySelector("form")!);

  await waitFor(() => assert.equal(writes(sent).length, 1));
  const body = writes(sent)[0]!.body as Record<string, unknown>;
  assert.equal(body.providerKey, "pasargad");
  // What was typed for another provider stays behind.
  assert.deepEqual(body.credentials, {
    username: "shop",
    password: "s3cret",
    terminal_number: "7",
  });
  assert.deepEqual(body.settings, { service_url: "https://pep.example.test/terminal-7" });
});

test("a method is saved without what its gateway needs, and the box says what that means", async () => {
  const { sent } = renderScreen(<PaymentMethodsScreen view="form" />, as);
  const provider = await screen.findByLabelText(/^Provider/);
  await screen.findByRole("option", { name: "ZarinPal" });
  fireEvent.change(provider, { target: { value: "zarinpal" } });
  await screen.findByLabelText(/^Merchant ID/);
  fireEvent.change(screen.getByLabelText(/^Key/), { target: { value: "zp" } });
  fireEvent.change(screen.getByLabelText(/^Title/), { target: { value: "ZarinPal" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.ok(!("credentials" in (writes(sent)[0]!.body as object)));
});

test("on an edit a credential says whether it is set, its box stays empty, and empty keeps it", async () => {
  const { sent } = renderScreen(
    <PaymentMethodsScreen view="form" editing params={{ id: "pm_mellat" }} />,
    as,
  );
  const terminal = await screen.findByLabelText(/^Terminal ID/);
  const password = screen.getByLabelText(/^Password/);
  assert.equal((terminal as HTMLInputElement).value, "");
  assert.equal((password as HTMLInputElement).value, "");
  assert.equal(screen.getAllByText("Set. Leave the box empty to keep it.").length, 2);
  assert.equal(screen.getAllByText(/^Not set yet\./).length, 1);
  fireEvent.change(password, { target: { value: "pw" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const body = writes(sent)[0]!.body as Record<string, unknown>;
  assert.deepEqual(body.credentials, { password: "pw" });
  assert.ok(!("settings" in body));
});

test("an unchanged edit sends no settings and no credentials", async () => {
  const { sent } = renderScreen(
    <PaymentMethodsScreen view="form" editing params={{ id: "pm_pasargad" }} />,
    as,
  );
  await screen.findByDisplayValue("https://pep.example.test/terminal-7");
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const body = writes(sent)[0]!.body as Record<string, unknown>;
  assert.ok(!("settings" in body) && !("credentials" in body));
  assert.deepEqual(body.currencyCodes, ["IRR"]);
});

test("a changed setting sends the settings whole, with the ones the provider does not declare", async () => {
  const { sent } = renderScreen(
    <PaymentMethodsScreen view="form" editing params={{ id: "pm_pasargad" }} />,
    as,
  );
  // A saved form is on its way to the record, so each save is a page of its own.
  const address = await screen.findByDisplayValue("https://pep.example.test/terminal-7");
  fireEvent.change(address, { target: { value: "https://pep.example.test/terminal-8" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const body = writes(sent)[0]!.body as Record<string, unknown>;
  assert.deepEqual(body.settings, {
    service_url: "https://pep.example.test/terminal-8",
    retries: 3,
  });
});

test("a refusal the server words is shown as it comes, not as the form's own sentence", async () => {
  const message = "12,345 rials is not a whole number of tomans, so this gateway cannot take it.";
  renderScreen(<PaymentMethodsScreen view="form" editing params={{ id: "pm_zarinpal" }} />, {
    ...as,
    answer: ({ method }) =>
      method === "PATCH"
        ? {
            ok: false,
            status: 400,
            body: {
              error: { code: "BAD_REQUEST", key: "payment_gateway.amount_out_of_range", message },
            },
          }
        : null,
  });
  await screen.findByLabelText(/^Merchant ID/);
  fireEvent.submit(document.querySelector("form")!);
  assert.ok(await screen.findByText(message));
});

test("an action is drawn only for whoever may do it", async () => {
  renderScreen(detail("pm_transfer"), { permissions: ["payment_methods.view"] });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "Bank transfer" }));
  assert.ok(screen.queryByRole("link", { name: "Edit" }) === null);
  assert.ok(screen.queryByRole("button", { name: "Replace credentials" }) === null);
});

test("the credentials tab says which of the provider's credentials are set, never a value", async () => {
  renderScreen(detail("pm_mellat"), as);
  await screen.findByRole("heading", { level: 1, name: "Bank card (Mellat)" });
  fireEvent.mouseDown(screen.getByRole("tab", { name: "Credentials" }), { button: 0 });
  const row = async (name: string) => within((await screen.findByText(name)).closest("li")!);
  assert.ok((await row("Terminal ID")).getByText("Set"));
  assert.ok((await row("Username")).getByText("Set"));
  assert.ok((await row("Password")).getByText("Not set"));
});

test("the credentials dialog asks for the provider's own credentials and sends only what is typed", async () => {
  const { sent } = renderScreen(detail("pm_mellat"), as);
  await screen.findByRole("heading", { level: 1, name: "Bank card (Mellat)" });
  fireEvent.click(screen.getByRole("button", { name: "Replace credentials" }));
  const box = await screen.findByLabelText(/^Password/);
  assert.ok(screen.getByLabelText(/^Terminal ID/));
  fireEvent.change(box, { target: { value: "abc" } });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => assert.equal(writes(sent).length > 0, true));
  assert.deepEqual(writes(sent)[0]!.body, { credentials: { password: "abc" } });
});

test("the page is drawn in Persian", async () => {
  renderScreen(list, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("link", { name: /^Bank transfer/ }));
  assert.ok(screen.getByRole("heading", { level: 1, name: "روش‌های پرداخت" }));
});

test("a method that lacks something says so beside being on, and names what is missing", async () => {
  renderScreen(list, as);
  const row = await screen.findByRole("row", { name: /Second gateway/ });
  assert.ok(within(row).getByText("Incomplete"));
  // The provider by the server's own name, its key under it.
  assert.ok(await within(row).findByText("ZarinPal"));
  assert.ok(within(row).getByText("zarinpal"));

  renderScreen(detail("pm_second"), as);
  assert.ok(await screen.findByText("It is on, but payers do not see it"));
  const complete = screen.getByRole("link", { name: "Complete it" });
  assert.equal(complete.getAttribute("href"), "/commerce/payment-methods/pm_second/edit");
  assert.ok(await screen.findByText("credentials.merchant_id"));
  assert.ok(await screen.findByText("Merchant ID"));
  assert.ok(await screen.findByText("Register with the gateway first"));
  assert.ok(await screen.findByText("No refund through the gateway"));
});

test("a method with nothing missing and no gateway says none of it", async () => {
  renderScreen(detail("pm_transfer"), as);
  await screen.findByText("Offline payment (offline)");
  for (const text of ["Incomplete", "Missing fields", "Register with the gateway first"])
    assert.equal(screen.queryByText(text), null);
  assert.equal(screen.queryByText("No refund through the gateway"), null);
});
