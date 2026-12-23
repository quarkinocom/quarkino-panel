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
  assert.ok(screen.getByText("Negar Rezaei"));
});

test("the status filter is sent as the server's own word", async () => {
  const { sent } = renderScreen(list, { ...as, search: "f.status=CLAIMED" });
  await screen.findByText("Negar Rezaei");
  assert.equal(
    sent.find(({ path }) => path === "/admin/payments/transactions")!.query?.status,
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
