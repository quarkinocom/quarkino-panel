/**
 * The renderer, proved on a list, a record, a form and their dialogs.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { CurrenciesScreen } from "../../src/screens/currencies/CurrenciesScreen.tsx";
import { NavigationProvider } from "../../src/lib/navigation/NavigationProvider.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const list = <CurrenciesScreen view="list" />;
const euro = <CurrenciesScreen view="detail" params={{ code: "EUR" }} />;
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");

const empty = () => ({
  ok: true,
  status: 200,
  body: { currencies: [], total: 0, page: 1, pageSize: 25 },
});

test("the list draws the rows the server sent, and each leads to its own page", async () => {
  renderScreen(list);
  const link = await screen.findByRole("link", { name: /^Euro\b/ });
  assert.equal(link.getAttribute("href"), "/system/currencies/EUR");
  assert.ok(within(screen.getByRole("table")).getByText("Inactive"));
  const create = screen.getByRole("link", { name: "New currency" });
  assert.equal(create.getAttribute("href"), "/system/currencies/new");
});

test("each currency shows a price written its own way, its symbol's side and its rounding by name", async () => {
  renderScreen(list);
  await screen.findByRole("link", { name: /^Euro\b/ });
  // Its own digits, separators and side: two decimals before, none after.
  assert.ok(screen.getAllByText("€12.00").length > 0);
  assert.ok(screen.getAllByText("12٬000 تومان").length > 0);
  assert.ok(screen.getAllByText("12.00 AED").length > 0);
  assert.ok(screen.getAllByText("€ (before)").length > 0);
  assert.ok(screen.getAllByText("تومان (after)").length > 0);
  assert.ok(screen.getAllByText("Half up").length > 0);
  assert.ok(screen.getAllByText("Half even").length > 0);
  assert.ok(screen.queryByText("HALF_UP") === null);
});

test("in Persian the sample price has Persian digits and the sides are named in Persian", async () => {
  renderScreen(list, { locale: "fa" });
  assert.ok((await screen.findAllByText("€۱۲.۰۰")).length > 0);
  assert.ok(screen.getAllByText("تومان (بعد)").length > 0);
  assert.ok(screen.getAllByText("نیم به بالا").length > 0);
});

test("the form names the rounding modes rather than giving their codes", async () => {
  renderScreen(<CurrenciesScreen view="form" />);
  const rounding = await screen.findByLabelText(/^Rounding/);
  const names = within(rounding)
    .getAllByRole("option")
    .map((option) => option.textContent);
  for (const name of ["Half up", "Half even", "Down", "Up"]) assert.ok(names.includes(name));
  assert.ok(!names.some((name) => /HALF|_/.test(name ?? "")));
});

test("a list with nothing in it offers the first one", async () => {
  renderScreen(list, { answer: empty });
  await waitFor(() => assert.ok(screen.queryByRole("table") === null));
  assert.ok((await screen.findAllByRole("link", { name: /currency/i })).length > 0);
});

test("a search that finds nothing keeps its box, and can be cleared", async () => {
  renderScreen(list);
  await screen.findByRole("link", { name: /^Euro\b/ });
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "zzz" } });
  assert.ok(await screen.findByText("Nothing matches"));
  assert.ok(screen.getByRole("searchbox"));
  fireEvent.click(screen.getByRole("button", { name: "Clear search and filters" }));
  assert.ok(await screen.findByRole("link", { name: /^Euro\b/ }));
});

test("a failed list says what the server said, and asks again", async () => {
  let fail = true;
  renderScreen(list, {
    answer: () => (fail ? refusal(500, "INTERNAL", "The store is closed.") : null),
  });
  assert.ok(await screen.findByText("The store is closed."));
  fail = false;
  fireEvent.click(screen.getByRole("button", { name: /again|retry/i }));
  assert.ok(await screen.findByRole("link", { name: /^Euro\b/ }));
});

test("a refused list is refused, with no way to try again and nothing to create", async () => {
  renderScreen(list, { answer: () => refusal(403, "FORBIDDEN", "Not yours.") });
  assert.ok(await screen.findByText("Not yours."));
  assert.ok(screen.queryByRole("button", { name: /again|retry/i }) === null);
  assert.ok(screen.queryByRole("link", { name: "New currency" }) === null);
});

test("an action is drawn only for whoever may do it", async () => {
  renderScreen(euro, { permissions: ["currencies.list", "currencies.view"] });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "Euro" }));
  assert.ok(screen.queryByRole("link", { name: "Edit" }) === null);
  assert.ok(screen.queryByRole("button", { name: "Record a rate" }) === null);
});

test("a record that is not there says so, and leads back", async () => {
  renderScreen(<CurrenciesScreen view="detail" params={{ code: "XXX" }} />);
  const back = await screen.findByRole("link", { name: "Back to the list" });
  assert.equal(back.getAttribute("href"), "/system/currencies");
});

test("the form creates what it holds and goes to it", async () => {
  const { sent, pushed } = renderScreen(<CurrenciesScreen view="form" />);
  fireEvent.change(await screen.findByLabelText(/^Code/), { target: { value: "gbp" } });
  fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: "Pound" } });
  fireEvent.change(screen.getByLabelText(/^Symbol(?! position)/), { target: { value: "£" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.deepEqual(pushed, ["/system/currencies/GBP"]));
  const [created] = writes(sent);
  assert.equal(created!.path, "/admin/currencies/");
  assert.deepEqual(created!.body, {
    code: "GBP",
    name: "Pound",
    symbol: "£",
    isActive: true,
    isDefault: false,
    thousandSeparator: null,
    decimalSeparator: null,
  });
});

test("the same form edits a record, and never sends the code", async () => {
  const { sent, pushed } = renderScreen(
    <CurrenciesScreen view="form" editing params={{ code: "EUR" }} />,
  );
  const name = (await screen.findByLabelText(/^Name/)) as HTMLInputElement;
  assert.equal(name.value, "Euro");
  fireEvent.change(name, { target: { value: "The euro" } });
  fireEvent.submit(document.querySelector("form")!);
  // A saved edit goes back to the record it changed.
  await waitFor(() => assert.deepEqual(pushed, ["/system/currencies/EUR"]));
  const [saved] = writes(sent);
  assert.equal(`${saved!.method} ${saved!.path}`, "PATCH /admin/currencies/EUR");
  const body = saved!.body as Record<string, unknown>;
  assert.equal(body.name, "The euro");
  assert.equal("code" in body, false);
});

test("saving a currency whose state the server left out does not turn it off", async () => {
  const { sent } = renderScreen(<CurrenciesScreen view="form" editing params={{ code: "EUR" }} />, {
    answer: ({ method }) =>
      method === "GET"
        ? { ok: true, status: 200, body: { code: "EUR", name: "Euro", symbol: "€" } }
        : null,
  });
  await screen.findByLabelText(/^Name/);
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal((writes(sent)[0]!.body as { isActive: boolean }).isActive, true);
});

test("a refusal about the whole form is said above it, and one about a field beside it", async () => {
  const answers = [
    refusal(409, "CONFLICT", "This code is taken."),
    {
      ok: false,
      status: 422,
      body: {
        error: {
          code: "VALIDATION_FAILED",
          message: "Check the form.",
          details: { fields: { name: "Too plain." } },
        },
      },
    },
  ];
  renderScreen(<CurrenciesScreen view="form" />, {
    answer: ({ method }) => (method === "POST" ? answers.shift()! : null),
  });
  fireEvent.change(await screen.findByLabelText(/^Code/), { target: { value: "IRT" } });
  fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: "Toman" } });
  fireEvent.change(screen.getByLabelText(/^Symbol(?! position)/), { target: { value: "T" } });
  fireEvent.submit(document.querySelector("form")!);
  assert.ok(await screen.findByText("This code is taken."));
  fireEvent.submit(document.querySelector("form")!);
  assert.ok(await screen.findByText("Too plain."));
  assert.ok(screen.queryByText("This code is taken.") === null);
});

test("nobody without the permission is given the form", async () => {
  renderScreen(<CurrenciesScreen view="form" />, { permissions: ["currencies.list"] });
  assert.ok(await screen.findByRole("heading", { level: 1 }));
  assert.ok(document.querySelector("form") === null);
});

test("a confirmed action is sent once, and the page reads again", async () => {
  const { sent } = renderScreen(euro);
  await screen.findByRole("heading", { level: 1, name: "Euro" });
  const menu = screen.getAllByRole("button").find((one) => one.getAttribute("aria-haspopup"))!;
  fireEvent.keyDown(menu, { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Deactivate" }));
  const dialog = await screen.findByRole("alertdialog");
  assert.ok(within(dialog).getByText("Deactivate Euro?"));
  fireEvent.click(within(dialog).getByRole("button", { name: "Deactivate" }));
  assert.ok(await screen.findByText("Inactive"));
  assert.deepEqual(
    writes(sent).map(({ method, path, body }) => [method, path, body]),
    [["PATCH", "/admin/currencies/EUR", { isActive: false }]],
  );
});

test("a currency becomes the default, and how it is written is on a tab of its own", async () => {
  const { sent } = renderScreen(euro);
  await screen.findByRole("heading", { level: 1, name: "Euro" });
  const format = screen.getByRole("tab", { name: "Format" });
  fireEvent.mouseDown(format, { button: 0 });
  assert.ok(await screen.findByText("Before the number"));
  assert.ok(screen.getByText("Half up"));

  const menu = screen.getAllByRole("button").find((one) => one.getAttribute("aria-haspopup"))!;
  fireEvent.keyDown(menu, { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Make default" }));
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Make default" }));
  assert.ok(await screen.findByText("Default"));
  assert.deepEqual(
    writes(sent).map(({ body }) => body),
    [{ isDefault: true }],
  );
});

test("the default currency offers neither", async () => {
  renderScreen(<CurrenciesScreen view="detail" params={{ code: "IRT" }} />);
  await screen.findByRole("heading", { level: 1, name: "Iranian toman" });
  assert.equal(
    screen.queryAllByRole("button").some((one) => one.getAttribute("aria-haspopup") === "menu"),
    false,
  );
});

test("the rate dialog offers the other currencies and keeps the rate as text", async () => {
  const { sent } = renderScreen(euro);
  fireEvent.click((await screen.findAllByRole("button", { name: "Record a rate" }))[0]!);
  const dialog = await screen.findByRole("dialog");
  assert.ok(within(dialog).getByText("Record a Euro rate"));
  fireEvent.change(within(dialog).getByLabelText(/^Rate/), { target: { value: "1.0800" } });
  // Named by the reader's language, as `Intl` has it, not by the server's English.
  await within(dialog).findByText("US Dollar");
  assert.ok(within(dialog).queryByText("Euro") === null);
  const select = dialog.querySelector("select");
  assert.ok(select, "the options are a native list");
  fireEvent.change(select, { target: { value: "USD" } });
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.ok(screen.queryByRole("dialog") === null));
  assert.deepEqual(writes(sent)[0]!.body, { toCode: "USD", rate: "1.0800" });
  assert.ok(await screen.findByText("1.0800"));
});

test("the screen is Persian for a Persian reader", async () => {
  renderScreen(list, { locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "ارزها" }));
});

test("where the bottom bar's create leads to this list, the page's own create does not float over it", async () => {
  const creates = (paths: string[]) => (
    <NavigationProvider
      sections={[]}
      quickCreate={paths.map((path) => ({ key: path, label: "Currencies", path }))}
    >
      {list}
    </NavigationProvider>
  );
  const offered = renderScreen(creates(["/system/currencies"]));
  await screen.findByRole("link", { name: /^Euro\b/ });
  assert.equal(document.querySelector(".page-action"), null);
  assert.ok(screen.getByRole("link", { name: "New currency" }));
  offered.unmount();
  // Another list in the sheet leaves this one's create where the thumb is.
  renderScreen(creates(["/content/entries"]));
  await screen.findByRole("link", { name: /^Euro\b/ });
  assert.ok(document.querySelector(".page-action"));
});

/* ---- What a change of state can run into ---------------------------------- */

const openMenuFor = async (entry: string) => {
  await screen.findByRole("heading", { level: 1, name: "Euro" });
  const menu = screen.getAllByRole("button").find((one) => one.getAttribute("aria-haspopup"))!;
  fireEvent.keyDown(menu, { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: entry }));
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.click(within(dialog).getByRole("button", { name: entry }));
  return dialog;
};
const conflict = (key: string, message: string, details?: Record<string, unknown>) => ({
  ok: false,
  status: 409,
  body: { error: { code: "CONFLICT", key, message, ...(details && { details }) } },
});

test("what keeps a currency on is said whole, and what has a page here is a link", async () => {
  const uses = [
    { use: "orders", count: 3 },
    { use: "wallets", count: 1 },
    { use: "somethingNew", count: 2 },
  ];
  renderScreen(euro, {
    permissions: ["currencies.*", "orders.list"],
    answer: ({ method }) =>
      method === "PATCH" ? conflict("currency.in_use", "Still in use: 3 orders.", { uses }) : null,
  });
  const dialog = await openMenuFor("Deactivate");
  assert.ok(await within(dialog).findByText("Still in use: 3 orders."));
  const link = await within(dialog).findByRole("link", { name: "Orders (3)" });
  assert.equal(link.getAttribute("href"), "/commerce/orders");
  // Not for a page this role may not read, nor for a use the panel does not know.
  assert.equal(within(dialog).getAllByRole("link").length, 1);
});

test("a default chosen by somebody else meanwhile is said, with the way to the list", async () => {
  const { pushed } = renderScreen(euro, {
    answer: ({ method }) =>
      method === "PATCH" ? conflict("currency.default_changed", "Another one was made it.") : null,
  });
  await openMenuFor("Make default");
  const dialog = await screen.findByRole("dialog", { name: "The default has changed" });
  assert.ok(within(dialog).getByText("Another one was made it."));
  fireEvent.click(within(dialog).getByRole("button", { name: "See the list" }));
  await waitFor(() => assert.deepEqual(pushed, ["/system/currencies"]));
});

test("the rates are narrowed to one currency, and say where each came from", async () => {
  const { sent } = renderScreen(<CurrenciesScreen view="detail" params={{ code: "USD" }} />);
  assert.ok((await screen.findAllByText("European Central Bank")).length > 0);
  fireEvent.change(await screen.findByLabelText("To currency"), { target: { value: "IRT" } });
  await waitFor(() => assert.equal(screen.queryByText("European Central Bank"), null));
  assert.ok(sent.some(({ path, query }) => path.endsWith("/rates") && query?.to === "IRT"));
});

test("the list is narrowed to what is on or off by the server", async () => {
  const { sent } = renderScreen(list, { search: "?f.isActive=false" });
  await screen.findByRole("table");
  assert.ok(sent.some(({ query }) => query?.isActive === "false"));
});
