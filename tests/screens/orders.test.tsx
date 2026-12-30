/**
 * Orders: what is drawn of one, what is sent about it, and what is never offered.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import { createScreenFixtures } from "../../src/lib/api/fixtures/screens.ts";
import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { OrdersScreen } from "../../src/screens/orders/OrdersScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const as = {
  permissions: [
    "orders.*",
    "orders.reopen.create",
    "order_desk.*",
    "order_desk.payments.create",
    "order_workflow.view",
    "coupons.release.create",
  ],
  capabilities: ["orders:manage"],
};
const list = <OrdersScreen view="list" />;
const detail = (id: string) => <OrdersScreen view="detail" params={{ id }} />;

const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");
const call = ({ method, path }: RequestSpec) => `${method} ${path}`;

/** Opens the `⋯` beside the page's own heading, and presses one of its entries. */
async function choose(entry: string) {
  await screen.findByRole("heading", { level: 1, name: /^(Order|Draft) / });
  const menu = screen
    .getAllByRole("button", { name: /^Actions/ })
    .find((one) => one.getAttribute("aria-haspopup"))!;
  fireEvent.keyDown(menu, { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: entry }));
}
/** Presses a dialog's last word. */
const confirm = (dialog: HTMLElement, name: string) =>
  fireEvent.click(within(dialog).getByRole("button", { name }));
const type = (dialog: HTMLElement, label: RegExp, value: string) =>
  fireEvent.change(within(dialog).getByLabelText(label), { target: { value } });

const tab = async (name: string) => {
  const target = await screen.findByRole("tab", { name });
  fireEvent.mouseDown(target, { button: 0 });
  fireEvent.focus(target);
};

test("the list draws each order with its state, its payment and its own amount", async () => {
  renderScreen(list, as);
  const link = await screen.findByRole("link", { name: /^Hossein Moradi/ });
  assert.equal(link.getAttribute("href"), "/commerce/orders/ord_2");
  const row = await screen.findByRole("row", { name: /Hossein Moradi/ });
  assert.match(row.textContent!, /QK-10481/);
  assert.match(row.textContent!, /Pending payment/);
  assert.match(row.textContent!, /Partly paid/);
  assert.match(row.textContent!, /2,600,000/);
});

test("a state the owner added is drawn by its key, and one that is closed says so", async () => {
  renderScreen(list, as);
  assert.match((await screen.findByRole("row", { name: /Sara/ })).textContent!, /at_workshop/);
  assert.match(screen.getByRole("row", { name: /QK-10377/ }).textContent!, /Closed/);
});

test("an order with no name on it is called by its email", async () => {
  renderScreen(list, as);
  assert.ok(await screen.findByRole("link", { name: "guest@example.test" }));
});

test("a refused list is refused, with no way to try again", async () => {
  renderScreen(list, { ...as, answer: () => refusal(403, "FORBIDDEN", "Not yours.") });
  assert.ok(await screen.findByText("Not yours."));
  assert.ok(screen.queryByRole("button", { name: /again|retry/i }) === null);
});

test("an order shows the server's own totals and the code they come from", async () => {
  renderScreen(detail("ord_1"), as);
  assert.ok(await screen.findByRole("heading", { level: 1, name: "Order QK-10482" }));
  assert.ok(await screen.findByText("Walnut side table"));
  assert.ok(screen.getByText("Code WELCOME"));
  assert.equal(screen.getAllByText(/1,670,000/).length, 2);
  assert.ok(screen.queryByText("The customer’s emails are silenced") === null);
});

test("an order's address names its country, not the code", async () => {
  renderScreen(detail("ord_1"), as);
  assert.ok(await screen.findByText(/12 Example Street, Tehran, Tehran, 1234567890, Iran/));
});

test("an order that sends no email says why", async () => {
  renderScreen(detail("ord_2"), as);
  assert.ok(await screen.findByText(/Reason: The customer asked not to/));
});

test("the payment links have the order's currency and say why one is dead", async () => {
  renderScreen(detail("ord_2"), as);
  await tab("Payments");
  const row = await screen.findByRole("row", { name: /link_old/ });
  assert.match(row.textContent!, /2,600,000/);
  assert.match(row.textContent!, /Amount changed/);
});

test("an order leads to its customer's account, and a guest's to none", async () => {
  const { pushed } = renderScreen(detail("ord_1"), {
    ...as,
    permissions: [...as.permissions, "users.view"],
  });
  await choose("Open the customer’s account");
  assert.deepEqual(pushed, ["/people/users/usr_negar"]);
});

test("a guest's order has no account to open", async () => {
  renderScreen(detail("ord_5"), { ...as, permissions: [...as.permissions, "users.view"] });
  await screen.findByRole("heading", { level: 1, name: /^Order / });
  const menu = screen
    .getAllByRole("button", { name: /^Actions/ })
    .find((one) => one.getAttribute("aria-haspopup"))!;
  fireEvent.keyDown(menu, { key: "Enter" });
  await screen.findAllByRole("menuitem");
  assert.ok(screen.queryByRole("menuitem", { name: "Open the customer’s account" }) === null);
});

test("the payments of an order are asked for by its id, each in its own currency", async () => {
  const { sent } = renderScreen(detail("ord_1"), as);
  await tab("Payments");
  const row = await screen.findByRole("row", { name: /PAY-2026-000123/ });
  assert.match(row.textContent!, /1,840,000/);
  assert.match(row.textContent!, /Receipt to check/);
  assert.match(row.textContent!, /card-to-card/);
  assert.ok(screen.queryByText("PAY-2026-000124") === null);
  const asked = sent.find(({ path }) => path === "/admin/payments/transactions")!;
  assert.equal(asked.query?.orderId, "ord_1");
});

test("an order nobody tried to pay says so", async () => {
  renderScreen(detail("ord_3"), as);
  await tab("Payments");
  assert.ok(await screen.findByText("Nobody has tried to pay this order yet."));
});

test("payments the operator may not read are refused in their own place", async () => {
  renderScreen(detail("ord_1"), {
    ...as,
    answer: ({ path }) =>
      path === "/admin/payments/transactions"
        ? refusal(403, "FORBIDDEN", "Not your payments.")
        : null,
  });
  await tab("Payments");
  assert.ok(await screen.findByText("Not your payments."));
  assert.ok(screen.getByRole("heading", { level: 1, name: "Order QK-10482" }));
});

test("the invoices of an order are asked for by its id", async () => {
  const { sent } = renderScreen(detail("ord_4"), as);
  await tab("Invoices");
  assert.ok(await screen.findByText("CN-2026-000031"));
  const asked = sent.find(({ path }) => path === "/admin/fiscal-documents/")!;
  assert.equal(asked.query?.orderId, "ord_4");
});

test("the timeline has the events and the remarks, each with who wrote it", async () => {
  renderScreen(detail("ord_1"), as);
  await tab("Timeline");
  assert.ok(await screen.findByText("Order placed."));
  // Each event is named by the state it reached, the server's line under it.
  assert.ok(screen.getAllByText("Pending payment").length > 0);
  assert.ok(await screen.findByText("The customer asked us to call before sending."));
  assert.ok(screen.getByText("Sara Mohammadi"));
});

test("a reopening keeps its reason", async () => {
  renderScreen(detail("ord_4"), as);
  await tab("Closing");
  assert.ok(await screen.findByText("The invoice address was wrong"));
});

test("an order that is not there says so, and leads back", async () => {
  renderScreen(detail("ord_none"), as);
  const back = await screen.findByRole("link", { name: "Back to the list" });
  assert.equal(back.getAttribute("href"), "/commerce/orders");
});

test("the page is in Persian where the panel is", async () => {
  renderScreen(detail("ord_1"), { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "سفارش QK-10482" }));
  assert.ok(screen.getAllByText(/۱٬۶۷۰٬۰۰۰/).length > 0);
});

test("only the moves the workflow has from here are offered, and only to whoever may make them", async () => {
  const { sent } = renderScreen(detail("ord_1"), as);
  fireEvent.click(await screen.findByRole("button", { name: "Move to…" }));
  const dialog = await screen.findByRole("dialog");
  await within(dialog).findByRole("radio", { name: "Send to the workshop" });
  assert.equal(within(dialog).getAllByRole("radio").length, 2);
  fireEvent.click(within(dialog).getByRole("radio", { name: "Hand to the courier" }));
  type(dialog, /^Tracking code/, "TRK-7");
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "PATCH /admin/orders/ord_1/status");
  assert.deepEqual(writes(sent)[0]!.body, {
    status: "handed_to_courier",
    expectedState: "paid",
    trackingCode: "TRK-7",
  });
});

/** The fixtures, with the order's own answer changed. */
const orderSaying = (id: string, change: (body: Record<string, unknown>) => void) => {
  const real = createScreenFixtures();
  return (spec: RequestSpec) => {
    if (spec.method !== "GET" || spec.path !== `/admin/orders/${id}`) return null;
    const answer = real(spec, "en")!;
    change(answer.body as Record<string, unknown>);
    return answer;
  };
};

test("the moves are the ones the server offers this operator, not every move the workflow has", async () => {
  renderScreen(detail("ord_1"), {
    ...as,
    answer: orderSaying("ord_1", (body) => {
      body.availableMoves = [
        { key: "send_to_workshop", label: "Send to the workshop", status: "at_workshop" },
      ];
    }),
  });
  fireEvent.click(await screen.findByRole("button", { name: "Move to…" }));
  const dialog = await screen.findByRole("dialog");
  await within(dialog).findByRole("radio", { name: "Send to the workshop" });
  assert.equal(within(dialog).getAllByRole("radio").length, 1);
});

test("a move the server shipped is named in Persian, and a renamed one as it was named", async () => {
  renderScreen(detail("ord_1"), {
    ...as,
    locale: "fa",
    answer: orderSaying("ord_1", (body) => {
      body.availableMoves = [
        { key: "cancel_paid", label: "Order cancelled", status: "cancelled" },
        { key: "ship", label: "Off to the depot", status: "shipped" },
      ];
    }),
  });
  fireEvent.click(await screen.findByRole("button", { name: "تغییر وضعیت" }));
  const dialog = await screen.findByRole("dialog");
  await within(dialog).findByRole("radio", { name: "لغو سفارش پرداخت‌شده" });
  assert.ok(within(dialog).getByRole("radio", { name: "Off to the depot" }));
  assert.ok(within(dialog).queryByRole("radio", { name: "Order cancelled" }) === null);
});

test("an order with no move for this operator offers none to make", async () => {
  renderScreen(detail("ord_1"), {
    ...as,
    answer: orderSaying("ord_1", (body) => {
      body.availableMoves = [];
    }),
  });
  await screen.findByRole("heading", { level: 1, name: /QK-10482/ });
  assert.equal(screen.queryByRole("button", { name: "Move to…" }), null);
});

/** The gateway was asked for the money and said nothing: a named refusal, and never one to repeat. */
const GATEWAY_SILENT = {
  ok: false,
  status: 502,
  body: {
    error: {
      code: "BAD_GATEWAY",
      key: "order_payment.refund_unanswered",
      message: "The gateway did not answer.",
    },
  },
};

test("an order somebody moved since it was read is not moved again, and is read anew", async () => {
  const { sent } = renderScreen(detail("ord_1"), {
    ...as,
    answer: ({ method }) =>
      method === "PATCH"
        ? {
            ok: false,
            status: 409,
            body: {
              error: {
                code: "CONFLICT",
                key: "common.changed_since_read",
                message: "Changed since read.",
              },
            },
          }
        : null,
  });
  fireEvent.click(await screen.findByRole("button", { name: "Move to…" }));
  const dialog = await screen.findByRole("dialog");
  await within(dialog).findByRole("radio", { name: "Send to the workshop" });
  const reads = sent.filter(({ path }) => path === "/admin/orders/ord_1").length;
  fireEvent.submit(dialog.querySelector("form")!);
  assert.ok(await within(dialog).findByText("Changed since read."));
  await waitFor(() =>
    assert.ok(sent.filter(({ path }) => path === "/admin/orders/ord_1").length > reads),
  );
  assert.equal(writes(sent).length, 1);
});

test("a move the server refuses stays open and says why", async () => {
  renderScreen(detail("ord_1"), {
    ...as,
    answer: ({ method }) =>
      method === "PATCH" ? refusal(409, "CONFLICT", "It can only go to delivered.") : null,
  });
  fireEvent.click(await screen.findByRole("button", { name: "Move to…" }));
  const dialog = await screen.findByRole("dialog");
  await within(dialog).findByRole("radio", { name: "Send to the workshop" });
  fireEvent.submit(dialog.querySelector("form")!);
  assert.ok(await within(dialog).findByText("It can only go to delivered."));
});

test("a cancellation names the amount and is sent once the order's number is typed", async () => {
  const { sent } = renderScreen(detail("ord_2"), as);
  fireEvent.click(await screen.findByRole("button", { name: "Move to…" }));
  const form = await screen.findByRole("dialog");
  fireEvent.click(await within(form).findByRole("radio", { name: "Cancel the order" }));
  fireEvent.submit(form.querySelector("form")!);
  const dialog = await screen.findByRole("alertdialog");
  assert.match(dialog.textContent!, /QK-10481/);
  assert.match(dialog.textContent!, /2,600,000/);
  assert.equal(within(dialog).getByRole("button", { name: "Move" }).hasAttribute("disabled"), true);
  const [why, typed] = within(dialog).getAllByRole("textbox");
  fireEvent.change(typed!, { target: { value: "QK-10481" } });
  assert.equal(within(dialog).getByRole("button", { name: "Move" }).hasAttribute("disabled"), true);
  fireEvent.change(why!, { target: { value: "The customer called to cancel" } });
  assert.equal(writes(sent).length, 0);
  confirm(dialog, "Move");
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, {
    status: "cancelled",
    expectedState: "pending_payment",
    reason: "The customer called to cancel",
  });
});

test("a move with no answer is pressed again under the same key, and the order is read again", async () => {
  let moves = 0;
  const { sent } = renderScreen(detail("ord_2"), {
    ...as,
    answer: ({ method }) =>
      method === "PATCH" && (moves += 1) === 1 ? refusal(504, "UNAVAILABLE", "No answer.") : null,
  });
  fireEvent.click(await screen.findByRole("button", { name: "Move to…" }));
  const form = await screen.findByRole("dialog");
  fireEvent.click(await within(form).findByRole("radio", { name: "Cancel the order" }));
  fireEvent.submit(form.querySelector("form")!);
  const dialog = await screen.findByRole("alertdialog");
  const [why, typed] = within(dialog).getAllByRole("textbox");
  fireEvent.change(typed!, { target: { value: "QK-10481" } });
  fireEvent.change(why!, { target: { value: "The customer called to cancel" } });
  const before = sent.filter(
    ({ method, path }) => method === "GET" && path === "/admin/orders/ord_2",
  ).length;
  confirm(dialog, "Move");
  assert.ok(await within(dialog).findByText(/it asks about this same move/));
  await waitFor(() =>
    assert.ok(
      sent.filter(({ method, path }) => method === "GET" && path === "/admin/orders/ord_2").length >
        before,
      "the order is read again",
    ),
  );
  confirm(dialog, "Move");
  await waitFor(() => assert.equal(writes(sent).length, 2));
  const [first, second] = writes(sent);
  assert.ok(first!.idempotencyKey && first!.idempotencyKey.length >= 16);
  assert.equal(second!.idempotencyKey, first!.idempotencyKey);
  assert.deepEqual(second!.body, first!.body);
});

test("a move the gateway did not answer is not offered again, and the order is read anew", async () => {
  const { sent } = renderScreen(detail("ord_2"), {
    ...as,
    answer: ({ method }) => (method === "PATCH" ? GATEWAY_SILENT : null),
  });
  fireEvent.click(await screen.findByRole("button", { name: "Move to…" }));
  const form = await screen.findByRole("dialog");
  fireEvent.click(await within(form).findByRole("radio", { name: "Cancel the order" }));
  fireEvent.submit(form.querySelector("form")!);
  const dialog = await screen.findByRole("alertdialog");
  const [why, typed] = within(dialog).getAllByRole("textbox");
  fireEvent.change(typed!, { target: { value: "QK-10481" } });
  fireEvent.change(why!, { target: { value: "The customer called to cancel" } });
  confirm(dialog, "Move");
  await waitFor(() => assert.ok(screen.queryByRole("alertdialog") === null));
  assert.ok(await screen.findByText("The gateway did not answer."));
  assert.equal(writes(sent).length, 1);
});

test("a refund is offered only where the server says it is possible", async () => {
  renderScreen(detail("ord_2"), as);
  await screen.findByRole("heading", { level: 1, name: "Order QK-10481" });
  assert.ok(screen.queryByRole("button", { name: "Refund" }) === null);
});

test("a refund with no answer is asked about again under the same key, whichever way it is opened", async () => {
  let posts = 0;
  const { sent } = renderScreen(detail("ord_1"), {
    ...as,
    answer: ({ method }) =>
      method === "POST" && (posts += 1) <= 2 ? refusal(502, "BAD_GATEWAY", "No answer.") : null,
  });
  fireEvent.click(await screen.findByRole("button", { name: "Refund" }));
  let dialog = await screen.findByRole("alertdialog");
  assert.match(dialog.textContent!, /1,670,000/);
  assert.match(dialog.textContent!, /Negar Rezaei/);
  fireEvent.change(within(dialog).getByRole("textbox"), { target: { value: "QK-10482" } });
  confirm(dialog, "Refund");
  assert.ok(await within(dialog).findByText(/it asks about this same refund/));
  assert.equal(call(writes(sent)[0]!), "POST /admin/orders/ord_1/refund");

  // Pressed again in the same dialog: the same attempt.
  confirm(dialog, "Refund");
  await waitFor(() => assert.equal(writes(sent).length, 2));

  // Closed and opened again: still the same attempt.
  confirm(dialog, "Cancel");
  await waitFor(() => assert.ok(screen.queryByRole("alertdialog") === null));
  fireEvent.click(screen.getByRole("button", { name: "Refund" }));
  dialog = await screen.findByRole("alertdialog");
  fireEvent.change(within(dialog).getByRole("textbox"), { target: { value: "QK-10482" } });
  confirm(dialog, "Refund");
  await waitFor(() => assert.equal(writes(sent).length, 3));
  const keys = writes(sent).map(({ idempotencyKey }) => idempotencyKey);
  assert.ok(keys[0] && keys[0].length >= 16);
  assert.deepEqual(keys, [keys[0], keys[0], keys[0]]);
});

test("a refund the server refused is a new attempt when it is pressed again", async () => {
  const { sent } = renderScreen(detail("ord_1"), {
    ...as,
    answer: ({ method }) =>
      method === "POST" ? refusal(422, "VALIDATION_FAILED", "The provider said no.") : null,
  });
  fireEvent.click(await screen.findByRole("button", { name: "Refund" }));
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.change(within(dialog).getByRole("textbox"), { target: { value: "QK-10482" } });
  confirm(dialog, "Refund");
  assert.ok(await within(dialog).findByText("The provider said no."));
  assert.ok(within(dialog).queryByText(/it asks about this same refund/) === null);
  confirm(dialog, "Refund");
  await waitFor(() => assert.equal(writes(sent).length, 2));
  assert.notEqual(writes(sent)[1]!.idempotencyKey, writes(sent)[0]!.idempotencyKey);
});

test("a payment opens on what is owed, is asked about, and keeps its key when sent again", async () => {
  let answers = 0;
  const { sent } = renderScreen(detail("ord_2"), {
    ...as,
    answer: ({ method }) =>
      method === "POST" && ++answers === 1 ? refusal(503, "UNAVAILABLE", "No answer.") : null,
  });
  await choose("Record a payment");
  const form = await screen.findByRole("dialog");
  assert.match((await within(form).findByText(/Owed:/)).textContent!, /1,300,000/);
  fireEvent.submit(form.querySelector("form")!);
  const dialog = await screen.findByRole("alertdialog");
  assert.match(dialog.textContent!, /1,300,000/);
  assert.match(dialog.textContent!, /QK-10481/);
  assert.equal(writes(sent).length, 0);
  confirm(dialog, "Record the payment");
  assert.ok(await within(dialog).findByText(/does not make a second one/));
  confirm(dialog, "Record the payment");
  await waitFor(() => assert.equal(writes(sent).length, 2));
  const [first, second] = writes(sent).map(({ body }) => body as Record<string, unknown>);
  assert.equal(first!.amountCents, 1_300_000);
  assert.equal(first!.method, "cash");
  assert.ok(first!.idempotencyKey);
  assert.deepEqual(second, first);
});

test("an order that is paid in full takes no payment and no link", async () => {
  renderScreen(detail("ord_1"), as);
  await screen.findByRole("heading", { level: 1, name: "Order QK-10482" });
  const menu = screen.getAllByRole("button", { name: /^Actions/ })[0]!;
  fireEvent.keyDown(menu, { key: "Enter" });
  assert.ok(await screen.findByRole("menuitem", { name: "Close the order" }));
  assert.ok(screen.queryByRole("menuitem", { name: "Record a payment" }) === null);
  assert.ok(screen.queryByRole("menuitem", { name: "Payment link" }) === null);
  assert.ok(screen.queryByRole("menuitem", { name: "Reopen" }) === null);
});

test("a payment link is made for a time, and its token is shown once", async () => {
  const { sent } = renderScreen(detail("ord_2"), as);
  await choose("Payment link");
  const dialog = await screen.findByRole("dialog");
  type(dialog, /^Valid for/, "24");
  fireEvent.submit(dialog.querySelector("form")!);
  assert.ok(await screen.findByText("example-token-1"));
  assert.deepEqual(writes(sent)[0]!.body, { replaceExisting: true, ttlHours: 24 });
});

test("a link is revoked by its own id, on this order", async () => {
  const { sent } = renderScreen(detail("ord_2"), as);
  await tab("Payments");
  const row = await screen.findByRole("row", { name: /link_live/ });
  fireEvent.keyDown(within(row).getByRole("button"), { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Revoke link" }));
  confirm(await screen.findByRole("alertdialog"), "Revoke");
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "DELETE /admin/orders/ord_2/payment-links/link_live");
});

test("a code is given back with a reason, and the server says what the total rose by", async () => {
  const { sent } = renderScreen(detail("ord_1"), as);
  fireEvent.click(await screen.findByRole("button", { name: "Give the code back" }));
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.change(within(dialog).getByRole("textbox"), { target: { value: " Asked for it " } });
  confirm(dialog, "Give back");
  assert.ok(await screen.findByText(/the total rose by 170,000/));
  assert.equal(call(writes(sent)[0]!), "POST /admin/orders/ord_1/coupons/WELCOME/release");
  assert.deepEqual(writes(sent)[0]!.body, { reason: "Asked for it" });
});

test("a cancelled order offers no handover and keeps no code to give back", async () => {
  renderScreen(detail("ord_5"), {
    ...as,
    answer: orderSaying("ord_5", (body) => {
      (body.order as Record<string, unknown>).couponCode = "WELCOME";
    }),
  });
  await screen.findByRole("heading", { level: 1, name: "Order QK-10440" });
  assert.ok(await screen.findByText("Code WELCOME"));
  assert.ok(screen.queryByRole("button", { name: "Give the code back" }) === null);
  const menu = screen
    .getAllByRole("button", { name: /^Actions/ })
    .find((one) => one.getAttribute("aria-haspopup"))!;
  fireEvent.keyDown(menu, { key: "Enter" });
  await screen.findAllByRole("menuitem");
  assert.ok(screen.queryByRole("menuitem", { name: "Record a handover" }) === null);
});

test("a handover is recorded with who took it, and now where no time is said", async () => {
  const { sent } = renderScreen(detail("ord_7"), as);
  await choose("Record a handover");
  const dialog = await screen.findByRole("dialog");
  type(dialog, /^Received by/, "Reza Akbari");
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { handedOverTo: "Reza Akbari" });
});

test("a closed order is reopened with a reason", async () => {
  const { sent } = renderScreen(detail("ord_4"), as);
  await choose("Reopen");
  const dialog = await screen.findByRole("dialog");
  type(dialog, /^Reason/, "A mistake");
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "POST /admin/orders/ord_4/reopen");
  assert.deepEqual(writes(sent)[0]!.body, { reason: "A mistake" });
});

test("the orders keep the operator's saved views, in place of fixed tabs", async () => {
  const { sent } = renderScreen(list, as);
  await waitFor(() =>
    assert.ok(
      sent.some(
        ({ path, query }) => /saved-views/.test(path) && String(query?.resource) === "orders",
      ),
    ),
  );
});

test("an order stands on its owner's path, in the workflow's order, from the time it was placed", async () => {
  renderScreen(detail("ord_1"), as);
  const steps = await screen.findByRole("list", { name: "The order’s steps" });
  const items = within(steps).getAllByRole("listitem");
  const names = items.map((one) => one.querySelector("p")!.firstChild!.textContent);
  // Neither the draft, which has a page of its own, nor the ends an order leaves its
  // path for; the owner's own state in its place, by the name the owner gave it.
  assert.deepEqual(names, [
    "Pending payment",
    "Paid",
    "At the workshop",
    "Handed to courier",
    "Shipped",
    "Out for delivery",
    "Delivered",
  ]);
  assert.equal(items[1]!.getAttribute("aria-current"), "step");
  assert.match(items[0]!.textContent!, /Dec 19, 2026/);
  assert.doesNotMatch(items[3]!.textContent!, /2026/);
});

test("a cancelled order shows the states it went through, then where it stopped", async () => {
  renderScreen(detail("ord_5"), {
    ...as,
    answer: orderSaying("ord_5", (body) => {
      (body.order as Record<string, unknown>).events = [
        { type: "pending_payment", message: null, createdAt: "2026-12-12T08:00:00.000Z" },
        { type: "cancelled", message: null, createdAt: "2026-12-14T08:00:00.000Z" },
      ];
    }),
  });
  const steps = await screen.findByRole("list", { name: "The order’s steps" });
  const items = within(steps).getAllByRole("listitem");
  assert.deepEqual(
    items.map((one) => one.querySelector("p")!.firstChild!.textContent),
    ["Pending payment", "Cancelled"],
  );
  assert.equal(items[1]!.getAttribute("aria-current"), null);
});

test("an order whose workflow cannot be read draws no path, and the rest of its page", async () => {
  renderScreen(detail("ord_1"), {
    ...as,
    answer: ({ method, path }) =>
      method === "GET" && path === "/admin/order-workflow/"
        ? refusal(403, "FORBIDDEN", "Not yours.")
        : null,
  });
  assert.ok(await screen.findByText("Walnut side table"));
  assert.equal(screen.queryByRole("list", { name: "The order’s steps" }), null);
});

test("what is still owed is the server's settlement, beside the order's own amounts", async () => {
  const real = createScreenFixtures();
  const { sent } = renderScreen(detail("ord_2"), {
    ...as,
    // Not the total less what was paid: whatever the server settles on.
    answer: (spec) => {
      if (!spec.path.endsWith("/edit-policy")) return null;
      const answer = real(spec, "en")!;
      (answer.body as { settlement: { owedCents: number } }).settlement.owedCents = 990_000;
      return answer;
    },
  });
  const owed = await screen.findByText("Owed");
  await waitFor(() => assert.match(owed.parentElement!.textContent!, /990,000/));
  assert.doesNotMatch(owed.parentElement!.textContent!, /1,300,000/);
  assert.ok(sent.some(({ path }) => path === "/admin/orders/ord_2/edit-policy"));
});

test("where the settlement cannot be read, what is owed is left out and nothing worked out", async () => {
  renderScreen(detail("ord_2"), {
    ...as,
    answer: ({ path }) =>
      path.endsWith("/edit-policy") ? refusal(403, "FORBIDDEN", "Not yours.") : null,
  });
  assert.ok(await screen.findByText("Oak bookshelf"));
  await waitFor(() => assert.equal(screen.queryByText("Owed"), null));
});

test("an address is corrected from the order's page while the server still allows it", async () => {
  const { sent } = renderScreen(detail("ord_1"), as);
  fireEvent.click(await screen.findByRole("button", { name: "Correct address" }));
  const dialog = await screen.findByRole("dialog");
  type(dialog, /^Postcode/, "1111111111");
  fireEvent.click(await within(dialog).findByRole("button", { name: "Save" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "PUT /admin/orders/ord_1/address");
});

test("an address that may no longer change says why, and offers no form", async () => {
  const { sent } = renderScreen(detail("ord_3"), as);
  fireEvent.click(await screen.findByRole("button", { name: "Correct address" }));
  const dialog = await screen.findByRole("dialog");
  assert.ok(await within(dialog).findByText("The order has ended and can no longer be edited."));
  assert.equal(within(dialog).queryByRole("button", { name: "Save" }), null);
  assert.equal(writes(sent).length, 0);
});

test("a cancelled order offers no address to correct", async () => {
  renderScreen(detail("ord_5"), as);
  await screen.findByRole("heading", { level: 1, name: /QK-10440/ });
  assert.equal(screen.queryByRole("button", { name: "Correct address" }), null);
});

test("an order not yet shipped says so once where its tracking code would be", async () => {
  renderScreen(detail("ord_1"), as);
  const label = await screen.findByText("Tracking code", { selector: "dt" });
  const value = label.nextElementSibling!;
  assert.equal(value.textContent, "Not shipped yet");
  assert.equal(value.querySelector('[aria-hidden="true"]'), null);
});

test("the state filter keeps the states every instance has when the workflow cannot be read", async () => {
  const { sent } = renderScreen(<OrdersScreen view="list" />, { permissions: ["orders.*"] });
  await waitFor(() => assert.ok(sent.some(({ path }) => path.startsWith("/admin/orders"))));
  assert.deepEqual(
    sent.filter(({ path }) => path.startsWith("/admin/order-workflow")),
    [],
  );
});
