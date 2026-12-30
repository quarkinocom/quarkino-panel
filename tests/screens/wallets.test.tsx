/**
 * The wallets screen: every figure is the server's, in the wallet's own currency, and a
 * hand-made credit or debit is said in full before it is sent, once.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { WalletsScreen } from "../../src/screens/wallets/WalletsScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const as = { permissions: ["users.*", "users.*.*"] };
const list = <WalletsScreen view="list" />;
const one = (id: string) => <WalletsScreen view="wallet" params={{ id }} />;
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");

async function adjust(id: string, direction: "Credit" | "Debit", value: string, why: string) {
  fireEvent.click(await screen.findByRole("button", { name: "Credit or debit" }));
  const dialog = await screen.findByRole("alertdialog");
  if (direction === "Debit") fireEvent.click(within(dialog).getByRole("radio", { name: /^Debit/ }));
  fireEvent.change(within(dialog).getByLabelText(/^Amount/), { target: { value } });
  fireEvent.change(within(dialog).getByLabelText(/^Reason/), { target: { value: why } });
  return dialog;
}

const asked = (sent: readonly RequestSpec[]) =>
  sent.filter(({ path }) => path === "/admin/wallets/").map(({ query }) => query?.userId);

test("the list opens with everybody's wallets, each with whose it is", async () => {
  const { sent } = renderScreen(list, as);
  const table = await screen.findByRole("table");
  assert.ok(within(table).getAllByText("Negar Rezaei").length >= 2);
  assert.ok(within(table).getAllByText("Hossein Moradi").length >= 1);
  assert.ok(within(table).getByText("Ledger drift"));
  assert.deepEqual(asked(sent), [undefined]);
});

test("a customer in the address narrows the list to their wallets", async () => {
  const { sent } = renderScreen(list, { ...as, search: "f.userId=usr_negar" });
  const table = await screen.findByRole("table");
  assert.ok(within(table).getByText("350,000 Toman"));
  assert.ok(within(table).getAllByText("€45.00").length >= 1);
  assert.equal(within(table).queryByText("Hossein Moradi"), null);
  assert.deepEqual(asked(sent), ["usr_negar"]);
});

test("the customer is found by name, and the list asks for their wallets by id", async () => {
  const { sent } = renderScreen(list, as);
  const box = await screen.findByRole("combobox", { name: /^Customer/ });
  fireEvent.focus(box);
  fireEvent.change(box, { target: { value: "negar" } });
  fireEvent.pointerDown(await screen.findByRole("option", { name: /^Negar Rezaei/ }));
  await waitFor(() => assert.equal(asked(sent).at(-1), "usr_negar"));
});

test("a customer the address already names is shown by name, not by id", async () => {
  renderScreen(list, { ...as, search: "f.userId=usr_negar" });
  assert.ok(await screen.findByDisplayValue("Negar Rezaei"));
  // The person is a filter of its own: the list has no search box to mean it.
  assert.equal(screen.queryByRole("searchbox"), null);
});

test("a wallet shows its balance and its entries in its own currency", async () => {
  renderScreen(one("wal_eur"), as);
  assert.ok(await screen.findByRole("heading", { level: 1, name: "Euro wallet" }));
  assert.ok(await screen.findByText("+€45.00"));
  assert.ok(screen.getAllByText("Deposit (top-up)"));
});

test("a euro credit is said with its amount and the wallet, and sent as cents, once", async () => {
  const { sent } = renderScreen(one("wal_eur"), as);
  await screen.findByRole("heading", { level: 1, name: "Euro wallet" });
  const dialog = await adjust("wal_eur", "Credit", "12.5", "Apology");
  assert.ok(within(dialog).getByText(/Credit €12\.50 to “Euro wallet”\?/));
  assert.equal(writes(sent).length, 0);
  const confirm = within(dialog).getByRole("button", { name: "Record" });
  fireEvent.click(confirm);
  fireEvent.click(confirm);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const [recorded] = writes(sent);
  assert.equal(`${recorded!.method} ${recorded!.path}`, "POST /admin/wallets/wal_eur/adjust");
  const body = recorded!.body as Record<string, unknown>;
  assert.equal(body.amountMinor, 1250);
  assert.equal(body.direction, "CREDIT");
  assert.equal(body.reason, "Apology");
  assert.equal(typeof body.idempotencyKey, "string");
  // The header names the same attempt, or the server refuses the two as a mismatch.
  assert.equal(recorded!.idempotencyKey, body.idempotencyKey);
});

test("a toman debit is sent as it is typed, and one over what is available is refused", async () => {
  const { sent } = renderScreen(one("wal_main"), as);
  await screen.findByRole("heading", { level: 1, name: "Main wallet" });
  const dialog = await adjust("wal_main", "Debit", "999999999", "Too much");
  fireEvent.click(within(dialog).getByRole("button", { name: "Record" }));
  assert.ok(await screen.findByText("More than is available."));
  assert.equal((writes(sent)[0]!.body as Record<string, unknown>).amountMinor, 999999999);
  fireEvent.change(within(dialog).getByLabelText(/^Amount/), { target: { value: "50000" } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Record" }));
  await waitFor(() => assert.equal(writes(sent).length, 2));
  const second = writes(sent)[1]!.body as Record<string, unknown>;
  assert.equal(second.amountMinor, 50000);
  assert.equal(second.direction, "DEBIT");
  // A changed amount is another adjustment, so it has a key of its own.
  assert.notEqual(
    second.idempotencyKey,
    (writes(sent)[0]!.body as Record<string, unknown>).idempotencyKey,
  );
});

test("nothing is offered to record until an amount is typed", async () => {
  renderScreen(one("wal_eur"), as);
  fireEvent.click(await screen.findByRole("button", { name: "Credit or debit" }));
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.change(within(dialog).getByLabelText(/^Reason/), { target: { value: "Why" } });
  assert.equal(
    (within(dialog).getByRole("button", { name: "Record" }) as HTMLButtonElement).disabled,
    true,
  );
});

test("freezing asks first, names the wallet, and sends the status", async () => {
  const { sent } = renderScreen(one("wal_eur"), as);
  await screen.findByRole("heading", { level: 1, name: "Euro wallet" });
  fireEvent.click(screen.getByRole("button", { name: "Freeze" }));
  const dialog = await screen.findByRole("dialog");
  assert.ok(within(dialog).getByText("Freeze “Euro wallet”?"));
  assert.equal(writes(sent).length, 0);
  fireEvent.change(within(dialog).getByLabelText(/^Reason/), { target: { value: "Odd sign-in" } });
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { status: "FROZEN", reason: "Odd sign-in" });
  assert.equal(writes(sent)[0]!.path, "/admin/wallets/wal_eur/status");
});

test("a hand-made adjustment is offered only to whoever may make one", async () => {
  renderScreen(one("wal_eur"), { permissions: ["users.view", "users.list"] });
  await screen.findByRole("heading", { level: 1, name: "Euro wallet" });
  assert.ok(screen.queryByRole("button", { name: "Credit or debit" }) === null);
});

test("a wallet that is not there says so, and leads back", async () => {
  renderScreen(one("wal_none"), as);
  const back = await screen.findByRole("link", { name: "Back to the list" });
  assert.equal(back.getAttribute("href"), "/commerce/wallets");
});

test("a refused list is refused, with no way to try again", async () => {
  renderScreen(list, {
    ...as,
    search: "f.userId=usr_negar",
    answer: () => refusal(403, "FORBIDDEN", "Not yours."),
  });
  assert.ok(await screen.findByText("Not yours."));
  assert.ok(screen.queryByRole("button", { name: /again|retry/i }) === null);
});

test("the screen is Persian for a Persian reader", async () => {
  renderScreen(one("wal_main"), { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "Main wallet" }));
  assert.ok(await screen.findByRole("button", { name: "شارژ یا برداشت" }));
});

test("an entry about an order says its number and leads to it", async () => {
  const { pushed } = renderScreen(one("wal_main"), {
    permissions: [...as.permissions, "orders.*"],
  });
  assert.ok(await screen.findByText("QK-10482"));
  const row = screen.getByRole("row", { name: /QK-10482/ });
  fireEvent.keyDown(within(row).getByRole("button", { expanded: false }), { key: "Enter" });
  const lead = await screen.findByRole("menuitem", { name: "Open the order" });
  assert.equal(screen.queryByRole("menuitem", { name: "Open the deposit" }), null);
  fireEvent.click(lead);
  assert.deepEqual(pushed, ["/commerce/orders/ord_1"]);
});

test("the entries can be narrowed to one of the kinds this wallet has", async () => {
  const { sent } = renderScreen(one("wal_main"), as);
  const kind = (await screen.findByLabelText("Kind")) as HTMLSelectElement;
  assert.deepEqual(
    [...kind.options].map(({ text }) => text),
    ["All", "Order refund", "Admin adjustment"],
  );
  fireEvent.change(kind, { target: { value: "ADMIN_ADJUST" } });
  await waitFor(() =>
    assert.ok(
      sent.some(({ path, query }) => path.endsWith("/entries") && query?.kind === "ADMIN_ADJUST"),
    ),
  );
});

test("a wallet whose ledger is off offers no money button, and says who can repair it", async () => {
  renderScreen(one("wal_ali"), as);
  assert.ok(await screen.findByText("This wallet needs a technical check"));
  assert.ok(screen.getByText("npm run wallet:reconcile"));
  assert.equal(screen.queryByRole("button", { name: "Credit or debit" }), null);
  assert.ok(screen.getByRole("button", { name: "Freeze" }));
});

test("a frozen wallet says who froze it and why, and again before it is opened", async () => {
  const { sent } = renderScreen(one("wal_gift"), as);
  assert.ok(await screen.findByText("Sara Mohammadi froze this wallet"));
  assert.ok(screen.getByText(/Reason: A suspicious sign-in/));
  fireEvent.click(screen.getByRole("button", { name: "Unfreeze" }));
  const dialog = await screen.findByRole("alertdialog");
  assert.ok(within(dialog).getByText("A suspicious sign-in"));
  fireEvent.click(within(dialog).getByRole("button", { name: "Unfreeze" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { status: "ACTIVE" });
});

test("a wallet the system froze says what is owed before it can be opened", async () => {
  renderScreen(one("wal_hossein"), {
    permissions: [...as.permissions, "wallet_deposits.*"],
  });
  assert.ok(await screen.findByText(/550,000 Toman is owed/));
  assert.equal(
    screen.getByRole("link", { name: "Open the deposit" }).getAttribute("href"),
    "/commerce/wallet-deposits/dep_5",
  );
  fireEvent.click(screen.getByRole("button", { name: "Unfreeze" }));
  const dialog = await screen.findByRole("alertdialog");
  assert.ok(await within(dialog).findByText("Unfreeze with 550,000 Toman still owed?"));
});

test("a new wallet is made for the customer chosen, and opened", async () => {
  const { sent, pushed } = renderScreen(<WalletsScreen view="newWallet" />, {
    permissions: [...as.permissions, "currencies.*"],
  });
  const box = await screen.findByRole("combobox", { name: /^Customer/ });
  fireEvent.focus(box);
  fireEvent.change(box, { target: { value: "negar" } });
  fireEvent.pointerDown(await screen.findByRole("option", { name: /^Negar Rezaei/ }));
  fireEvent.change(screen.getByLabelText(/^Title/), { target: { value: "Yalda gift" } });
  fireEvent.change(screen.getByLabelText(/^Code/), { target: { value: "gift-yalda" } });
  const currency = (await screen.findByLabelText(/^Currency/)) as HTMLSelectElement;
  await waitFor(() => assert.ok([...currency.options].some(({ value }) => value === "IRT")));
  fireEvent.change(currency, { target: { value: "IRT" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.deepEqual(pushed, ["/commerce/wallets/wal_gift-yalda"]));
  assert.deepEqual(writes(sent)[0]!.body, {
    ownerUserId: "usr_negar",
    title: "Yalda gift",
    currencyCode: "IRT",
    isDefault: false,
    code: "gift-yalda",
  });
});

test("the summary is read between two days as the instants they begin and end at", async () => {
  const { sent } = renderScreen(one("wal_main"), as);
  fireEvent.mouseDown(await screen.findByRole("tab", { name: "Summary" }), { button: 0 });
  const table = await screen.findByRole("table", { name: "By kind" });
  assert.match(table.textContent!, /Order refund/);
  assert.ok(sent.some(({ path }) => path === "/admin/wallets/wal_main/summary"));
});
