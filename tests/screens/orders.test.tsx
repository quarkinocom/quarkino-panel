/**
 * Orders: what is drawn of one, what is sent about it, and what is never offered.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen } from "@testing-library/react";

import { OrdersScreen } from "../../src/screens/orders/OrdersScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const as = {
  permissions: ["orders.*", "order_desk.*", "order_workflow.view", "coupons.release.create"],
  capabilities: ["orders:manage"],
};
const list = <OrdersScreen view="list" />;
const detail = (id: string) => <OrdersScreen view="detail" params={{ id }} />;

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
