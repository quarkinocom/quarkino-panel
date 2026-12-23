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
  if (direction === "Debit") fireEvent.click(within(dialog).getByRole("radio", { name: "Debit" }));
  fireEvent.change(within(dialog).getByLabelText(/^Amount/), { target: { value } });
  fireEvent.change(within(dialog).getByLabelText(/^Reason/), { target: { value: why } });
  return dialog;
}

test("the list asks for a customer first, then draws what the server answers", async () => {
  const { sent } = renderScreen(list, { ...as, search: "f.userId=usr_negar" });
  const link = await screen.findByRole("link", { name: /^Main wallet/ });
  assert.equal(link.getAttribute("href"), "/commerce/wallets/wal_main");
  assert.ok(screen.getByText("350,000 Toman"));
  assert.ok(screen.getAllByText("€45.00").length >= 1);
  assert.equal(sent.find(({ path }) => path === "/admin/wallets/")!.query?.userId, "usr_negar");
});

test("with no customer named nothing is asked of the server", async () => {
  const { sent } = renderScreen(list, as);
  assert.ok(await screen.findByText("Find the customer by name or email"));
  assert.equal(sent.filter(({ path }) => path === "/admin/wallets/").length, 0);
});

test("the customer is found by name, and the list asks for their wallets by id", async () => {
  const { sent } = renderScreen(list, as);
  const box = await screen.findByRole("combobox", { name: /^Customer/ });
  fireEvent.focus(box);
  fireEvent.change(box, { target: { value: "negar" } });
  fireEvent.pointerDown(await screen.findByRole("option", { name: /^Negar Rezaei/ }));
  assert.ok(await screen.findByRole("link", { name: /^Main wallet/ }));
  assert.equal(sent.find(({ path }) => path === "/admin/wallets/")!.query?.userId, "usr_negar");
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
  assert.ok(screen.getByText("DEPOSIT"));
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
  const dialog = await screen.findByRole("alertdialog");
  assert.ok(within(dialog).getByText("Freeze “Euro wallet”?"));
  assert.equal(writes(sent).length, 0);
  fireEvent.click(within(dialog).getByRole("button", { name: "Freeze" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { status: "FROZEN" });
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

test("a role that may not read wallets is told so before it searches", async () => {
  const { sent } = renderScreen(<WalletsScreen view="list" />, { permissions: ["content.*"] });
  assert.ok(await screen.findByText("Not permitted"));
  assert.equal(screen.queryByRole("searchbox"), null);
  assert.deepEqual(
    sent.filter(({ path }) => path.startsWith("/admin/wallets")),
    [],
  );
});
