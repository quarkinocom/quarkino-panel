/**
 * The payments to review: each amount in its own currency, and a decision that
 * names the amount and the payer, asks first, and is sent once.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { TransactionsScreen } from "../../src/screens/transactions/TransactionsScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const as = { permissions: ["payments.*", "orders.*"] };
const list = <TransactionsScreen view="list" />;
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");

async function openRowMenu(name: string) {
  const row = await screen.findByRole("row", { name: new RegExp(name) });
  fireEvent.keyDown(within(row).getByRole("button", { name: /^Actions for/ }), { key: "Enter" });
}

test("each payment's amount is in the currency that came with it", async () => {
  renderScreen(list, as);
  assert.ok(await screen.findByText("1,840,000 Toman"));
  assert.ok(screen.getByText("€12.50"));
  assert.ok(screen.getByText("$200.00"));
  assert.ok(screen.getAllByText("Negar Rezaei").length > 0);
});

test("the status filter is sent as the server's own word", async () => {
  const { sent } = renderScreen(list, { ...as, search: "f.status=CLAIMED" });
  await screen.findAllByText("Negar Rezaei");
  assert.equal(
    sent.find(
      ({ path, query }) => query?.pageSize !== "1" && path === "/admin/payments/transactions",
    )!.query?.status,
    "CLAIMED",
  );
});

test("confirming names the amount and the payer, asks first, and is sent once", async () => {
  const { sent } = renderScreen(list, as);
  await openRowMenu("PAY-2026-000123");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Confirm the money arrived" }));
  const dialog = await screen.findByRole("alertdialog");
  assert.ok(within(dialog).getByText("Confirm 1,840,000 Toman from Negar Rezaei arrived?"));
  assert.equal(writes(sent).length, 0);
  const confirm = within(dialog).getByRole("button", { name: "Confirm" });
  fireEvent.click(confirm);
  fireEvent.click(confirm);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(
    `${writes(sent)[0]!.method} ${writes(sent)[0]!.path}`,
    "POST /admin/payments/transactions/pay_1/confirm",
  );
});

test("a payment already decided offers no decision", async () => {
  renderScreen(list, as);
  await openRowMenu("PAY-2026-000120");
  assert.ok(await screen.findByRole("menuitem", { name: "Review" }));
  assert.ok(screen.queryByRole("menuitem", { name: "Confirm the money arrived" }) === null);
  assert.ok(screen.queryByRole("menuitem", { name: "Reject" }) === null);
});

test("rejecting sends the reason, and a refusal is said in the dialog", async () => {
  let refuseIt = true;
  const { sent } = renderScreen(list, {
    ...as,
    answer: ({ method }) =>
      method === "POST" && refuseIt ? refusal(409, "CONFLICT", "Already decided.") : null,
  });
  await openRowMenu("PAY-2026-000124");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Reject" }));
  const dialog = await screen.findByRole("dialog");
  assert.ok(within(dialog).getByText(`Reject the receipt of Ali Nouri?`));
  fireEvent.change(within(dialog).getByLabelText(/^Reason/), {
    target: { value: "The receipt is for another transfer." },
  });
  fireEvent.submit(dialog.querySelector("form")!);
  assert.ok(await screen.findByText("Already decided."));
  refuseIt = false;
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 2));
  assert.deepEqual(writes(sent)[1]!.body, { reason: "The receipt is for another transfer." });
  assert.equal(writes(sent)[1]!.path, "/admin/payments/transactions/pay_2/reject");
});

test("the review shows the payment and downloads its receipt", async (t) => {
  const saved: string[] = [];
  t.mock.method(URL, "createObjectURL", () => "blob:test");
  t.mock.method(window.HTMLAnchorElement.prototype, "click", function (this: HTMLAnchorElement) {
    saved.push(this.download);
  });
  const { sent } = renderScreen(list, as);
  await openRowMenu("PAY-2026-000123");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Review" }));
  const dialog = await screen.findByRole("dialog");
  assert.ok(within(dialog).getByText("Payment PAY-2026-000123"));
  assert.ok(within(dialog).getByText("BANK-1"));
  fireEvent.click(within(dialog).getByRole("button", { name: "Download the receipt" }));
  await waitFor(() => assert.deepEqual(saved, ["receipt.jpg"]));
  assert.ok(sent.some(({ path }) => path.endsWith("/pay_1/receipt")));
});

test("a payment with no receipt offers none", async () => {
  renderScreen(list, as);
  await openRowMenu("PAY-2026-000124");
  assert.ok(await screen.findByRole("menuitem", { name: "Review" }));
  assert.ok(screen.queryByRole("menuitem", { name: "Download receipt" }) === null);
});

test("a refused list is refused, with no way to try again", async () => {
  renderScreen(list, { ...as, answer: () => refusal(403, "FORBIDDEN", "Not yours.") });
  assert.ok(await screen.findByText("Not yours."));
  assert.ok(screen.queryByRole("button", { name: /again|retry/i }) === null);
});

test("the screen is Persian for a Persian reader", async () => {
  renderScreen(list, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "پرداخت‌های در انتظار بررسی" }));
  assert.ok((await screen.findAllByText(/۱٬۸۴۰٬۰۰۰\s*تومان/)).length > 0);
});

test("the refund attempts are a link to their own screen, for whoever may list them", async () => {
  renderScreen(list, as);
  const link = await screen.findByRole("link", { name: "Refund attempts" });
  assert.equal(link.getAttribute("href"), "/commerce/refund-attempts");
});

const failed = (status: number, key: string, message: string) => ({
  ok: false as const,
  status,
  body: { error: { code: "CONFLICT", key, message } },
});

/** Opens the question about a payment the bank never answered for, and asks. */
async function askAgain() {
  await openRowMenu("PAY-2026-000098");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Confirm: ask the gateway again" }));
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Ask" }));
}

test("a payment waiting at its gateway is not the operator's to confirm", async () => {
  renderScreen(list, as);
  await openRowMenu("PAY-2026-000090");
  assert.ok(await screen.findByRole("menuitem", { name: "Review" }));
  assert.equal(screen.queryByRole("menuitem", { name: /^Confirm/ }), null);
});

test("a gateway still silent can be asked again, and one that says no is not", async () => {
  let posts = 0;
  const { sent } = renderScreen(list, {
    ...as,
    answer: ({ method }) => {
      if (method !== "POST") return null;
      posts += 1;
      return posts === 1
        ? failed(502, "payment_gateway.gateway_unavailable", "The gateway is not available.")
        : failed(409, "payment.gateway_not_confirmed", "The provider has not confirmed it.");
    },
  });
  await askAgain();
  assert.ok(await screen.findByText("The gateway is not available."));
  fireEvent.click(screen.getByRole("button", { name: "Ask again" }));
  assert.ok(await screen.findByText("The provider has not confirmed it."));
  assert.equal(screen.queryByRole("button", { name: "Ask again" }), null);
  assert.ok(screen.getByRole("button", { name: "Read the list again" }));
  assert.equal(writes(sent).length, 2);
});

test("a payment that cannot be asked about leads to taking its mark off, with a reason", async () => {
  const { sent } = renderScreen(list, {
    ...as,
    answer: ({ path }) =>
      path.endsWith("/confirm")
        ? failed(409, "payment.not_confirmable", "It can no longer be confirmed.")
        : null,
  });
  await askAgain();
  assert.ok(await screen.findByText("It can no longer be confirmed."));
  fireEvent.click(screen.getByRole("button", { name: "Take the flag off" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.change(within(dialog).getByLabelText(/^Reason/), {
    target: { value: "No money in the gateway's panel" },
  });
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 2));
  assert.equal(writes(sent)[1]!.path, "/admin/payments/transactions/pay_5/reject");
  assert.deepEqual(writes(sent)[1]!.body, { reason: "No money in the gateway's panel" });
});

test("a disputed payment says where to answer it, and offers no decision", async () => {
  renderScreen(list, as);
  await openRowMenu("PAY-2026-000095");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Review" }));
  const dialog = await screen.findByRole("dialog");
  assert.ok(within(dialog).getByText("The payer disputes this with their bank"));
  assert.equal(within(dialog).queryByRole("button", { name: "Confirm" }), null);
  assert.equal(
    within(dialog).getByRole("link", { name: "Open the order" }).getAttribute("href"),
    "/commerce/orders/ord_1",
  );
});

test("the organisations are a column only for whoever sees more than one", async () => {
  const organizations = (count: number) => ({
    ok: true as const,
    status: 200,
    body: {
      organizations: ["Main", "North"].slice(0, count).map((name) => ({ id: name, name })),
      total: count,
      page: 1,
      pageSize: 100,
    },
  });
  const seen = (count: number) =>
    renderScreen(list, {
      permissions: [...as.permissions, "organizations.list"],
      answer: ({ path }) => (path === "/admin/organizations" ? organizations(count) : null),
    });
  const many = seen(2);
  assert.ok(await screen.findByText("Organisation"));
  many.unmount();
  seen(1);
  await screen.findByText("1,840,000 Toman");
  assert.equal(screen.queryByText("Organisation"), null);
});
