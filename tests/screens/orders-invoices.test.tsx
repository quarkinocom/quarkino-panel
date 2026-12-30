/**
 * Invoices and credit notes: a document is read as it was issued, its page is a
 * file the panel saves, and nothing here can change one.
 */
import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { OrdersScreen } from "../../src/screens/orders/OrdersScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const as = { permissions: ["orders.*"] };
const list = <OrdersScreen view="invoices" />;
const invoice = (id: string) => <OrdersScreen view="invoice" params={{ id }} />;

const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");
const tab = async (name: string) => {
  const target = await screen.findByRole("tab", { name });
  fireEvent.mouseDown(target, { button: 0 });
  fireEvent.focus(target);
};
/** Presses one entry of the `⋯` in this row. */
async function onRow(row: RegExp, entry: string) {
  const found = await screen.findByRole("row", { name: row });
  fireEvent.keyDown(within(found).getByRole("button"), { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: entry }));
}
/** The names of the files the browser was handed. */
function saves(t: TestContext) {
  const saved: string[] = [];
  t.mock.method(URL, "createObjectURL", () => "blob:test");
  t.mock.method(window.HTMLAnchorElement.prototype, "click", function (this: HTMLAnchorElement) {
    saved.push(this.download);
  });
  return saved;
}

test("the list has the documents with their own currency, and each leads to its page", async () => {
  renderScreen(list, as);
  const row = await screen.findByRole("row", { name: /CN-2026-000031/ });
  assert.match(row.textContent!, /Credit note/);
  assert.match(row.textContent!, /100,000/);
  assert.equal(
    within(row).getByRole("link").getAttribute("href"),
    "/commerce/orders/invoices/doc_3",
  );
});

test("the list asks the server for the kind, and never sifts what it has", async () => {
  const { sent } = renderScreen(list, { ...as, search: "?f.kind=CREDIT_NOTE" });
  await screen.findByRole("row", { name: /CN-2026-000031/ });
  assert.ok(screen.queryByText("INV-2026-000812") === null);
  assert.equal(
    sent.find(({ path, query }) => path.startsWith("/admin/fiscal") && query?.pageSize !== "1")
      ?.query?.kind,
    "CREDIT_NOTE",
  );
});

test("a document says what it corrects, or what corrects it", async () => {
  renderScreen(invoice("doc_2"), as);
  assert.ok(await screen.findByRole("heading", { level: 1, name: "Invoice INV-2026-000790" }));
  const link = await screen.findByRole("link", { name: "CN-2026-000031" });
  assert.equal(link.getAttribute("href"), "/commerce/orders/invoices/doc_3");
  assert.ok(screen.getByText("Sample Store"));
});

test("a credit note leads to the invoice it corrects and to its order", async () => {
  renderScreen(invoice("doc_3"), as);
  const corrected = await screen.findByRole("link", { name: "Corrects INV-2026-000790" });
  assert.equal(corrected.getAttribute("href"), "/commerce/orders/invoices/doc_2");
  const order = screen.getByRole("link", { name: "Order QK-10377" });
  assert.match(order.getAttribute("href")!, /^\/commerce\/orders\/ord_/);
});

test("a document is saved as a file under the server's name", async (t) => {
  const saved = saves(t);
  const { sent } = renderScreen(invoice("doc_1"), as);
  fireEvent.click(await screen.findByRole("button", { name: "Download PDF" }));
  await waitFor(() => assert.deepEqual(saved, ["INV-2026-000812.pdf"]));
  assert.ok(sent.some(({ path }) => path === "/admin/fiscal-documents/doc_1/pdf"));
});

test("a page that is still being made is said, and no file is saved", async (t) => {
  const saved = saves(t);
  renderScreen(invoice("doc_1"), {
    ...as,
    answer: ({ path }) =>
      path.endsWith("/pdf") ? { ok: true, status: 202, body: { render: { id: "ren_9" } } } : null,
  });
  fireEvent.click(await screen.findByRole("button", { name: "Download PDF" }));
  assert.ok(await screen.findByText("The file is being prepared"));
  assert.deepEqual(saved, []);
});

test("a page that failed is asked for again in its own language", async () => {
  const { sent } = renderScreen(invoice("doc_1"), as);
  await tab("Files");
  await onRow(/English/, "Make it again");
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Make it again" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(writes(sent)[0]!.path, "/admin/fiscal-documents/doc_1/render");
  assert.deepEqual(writes(sent)[0]!.body, { locale: "en" });
});

test("a page that is ready is saved in its own language, and is not made again", async (t) => {
  const saved = saves(t);
  const { sent } = renderScreen(invoice("doc_1"), as);
  await tab("Files");
  const row = await screen.findByRole("row", { name: /Persian/ });
  fireEvent.keyDown(within(row).getByRole("button"), { key: "Enter" });
  const entry = await screen.findByRole("menuitem", { name: "Download" });
  assert.ok(screen.queryByRole("menuitem", { name: "Make it again" }) === null);
  fireEvent.click(entry);
  await waitFor(() => assert.equal(saved.length, 1));
  assert.equal(sent.find(({ path }) => path.endsWith("/pdf"))?.query?.locale, "fa");
});

test("a refused document is refused", async () => {
  renderScreen(invoice("doc_1"), {
    ...as,
    answer: () => refusal(403, "FORBIDDEN", "Not yours."),
  });
  assert.ok((await screen.findAllByText("Not yours.")).length > 0);
});

test("the document is in Persian where the panel is", async () => {
  renderScreen(invoice("doc_1"), { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "فاکتور INV-2026-000812" }));
});
