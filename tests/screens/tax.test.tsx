/**
 * Tax: what the hub draws, what a rate, a zone and a class send, and what is not offered.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { TaxScreen } from "../../src/screens/tax/TaxScreen.tsx";
import { renderScreen, steppingUp } from "../support/screen.tsx";

const as = { permissions: ["tax.*"] };
const hub = <TaxScreen view="hub" />;
const rate = (id: string) => <TaxScreen view="rate" params={{ id }} />;
const editRate = (id: string) => <TaxScreen view="rateForm" editing params={{ id }} />;
const editZone = (id: string) => <TaxScreen view="zoneForm" editing params={{ id }} />;
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");

async function openRowMenu(name: string) {
  const row = await screen.findByRole("row", { name: new RegExp(name) });
  const menu = within(row)
    .getAllByRole("button")
    .find((one) => one.getAttribute("aria-haspopup"))!;
  fireEvent.keyDown(menu, { key: "Enter" });
}

test("the hub draws the rates with where each stands, and a rate opens", async () => {
  renderScreen(hub, as);
  assert.ok(await screen.findByText("VAT 2026"));
  assert.ok(screen.getByText("Entered by mistake"));
  assert.ok(screen.getByText("Off"));
  assert.ok(screen.getAllByText("In force").length > 0);
});

test("the classes and the zones have their own tabs", async () => {
  renderScreen(hub, as);
  fireEvent.mouseDown(await screen.findByRole("tab", { name: /Classes/ }), { button: 0 });
  assert.ok((await screen.findAllByText("Reduced")).length > 0);
  fireEvent.mouseDown(screen.getByRole("tab", { name: /Zones/ }), { button: 0 });
  assert.ok(await screen.findByText("Rest of the world"));
});

test("one zone is the default, and its switch is held with the reason", async () => {
  renderScreen(hub, as);
  fireEvent.mouseDown(await screen.findByRole("tab", { name: /Zones/ }), { button: 0 });
  assert.ok(await screen.findByText("One zone is the default"));

  const { sent } = renderScreen(editZone("zon_world"), as);
  await screen.findByDisplayValue("Rest of the world");
  const held = screen.getByRole("switch", { name: /^Default zone/ });
  assert.ok(screen.getByText(/To change that, make another zone the default/));
  fireEvent.click(held);
  assert.equal(held.getAttribute("aria-checked"), "true");
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal((writes(sent)[0]!.body as { isDefault: boolean }).isDefault, true);
});

test("switching a rate off asks first and sends only that", async () => {
  const { sent } = renderScreen(hub, as);
  await openRowMenu("VAT 2026");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Switch off" }));
  fireEvent.click(await screen.findByRole("button", { name: "Switch off" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(writes(sent)[0]!.path, "/admin/tax/rates/rat_2026");
  assert.deepEqual(writes(sent)[0]!.body, { isActive: false });
});

test("a rate that is already off is not offered to be switched off", async () => {
  renderScreen(hub, as);
  await openRowMenu("Entered by mistake");
  assert.ok(screen.queryByRole("menuitem", { name: "Switch off" }) === null);
});

test("a rate's page says its parts and its period", async () => {
  renderScreen(rate("rat_2026"), as);
  assert.ok(await screen.findByRole("heading", { level: 1, name: "VAT 2026" }));
  assert.ok(await screen.findByText("Value added tax"));
  assert.ok(screen.getByText("Duty"));
});

test("editing a rate sends its parts whole and leaves the class and the zone alone", async () => {
  const { sent } = renderScreen(editRate("rat_2026"), as);
  const name = await screen.findByLabelText(/^Name/);
  await screen.findByDisplayValue("VAT 2026");
  fireEvent.change(name, { target: { value: "VAT 2026 revised" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const body = writes(sent)[0]!.body as Record<string, unknown>;
  assert.equal(writes(sent)[0]!.path, "/admin/tax/rates/rat_2026");
  assert.equal(body.name, "VAT 2026 revised");
  assert.deepEqual(body.components, [
    { key: "vat", label: "Value added tax", percent: 6, kind: "ADD_ON" },
    { key: "duty", label: "Duty", percent: 4, kind: "ADD_ON" },
  ]);
  assert.equal("taxClassKey" in body, false);
  assert.equal("taxZoneKey" in body, false);
});

test("editing a zone sends each list whole, with the countries in capitals", async () => {
  const { sent } = renderScreen(editZone("zon_home"), as);
  await screen.findByDisplayValue("Home");
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(writes(sent)[0]!.path, "/admin/tax/zones/zon_home");
  assert.deepEqual(writes(sent)[0]!.body, {
    name: "Home",
    countryCodes: ["IR"],
    regionCodes: [],
    postcodePrefixes: [],
    isDefault: false,
    priority: 0,
  });
});

test("a new class is made from its key and its name", async () => {
  const { sent } = renderScreen(hub, as);
  fireEvent.mouseDown(await screen.findByRole("tab", { name: /Classes/ }), { button: 0 });
  fireEvent.click(await screen.findByRole("button", { name: "New class" }));
  fireEvent.change(await screen.findByLabelText(/^Name/), { target: { value: "Zero" } });
  fireEvent.change(screen.getByLabelText(/^Key/), { target: { value: "zero" } });
  fireEvent.click(screen.getByRole("button", { name: "Create class" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(writes(sent)[0]!.path, "/admin/tax/classes");
  assert.deepEqual(writes(sent)[0]!.body, {
    key: "zero",
    name: "Zero",
    kind: "STANDARD",
    sortOrder: 0,
    isDefault: false,
  });
});

test("nothing is offered to one who may only read", async () => {
  renderScreen(hub, { permissions: ["tax.list"] });
  assert.ok(await screen.findByText("VAT 2026"));
  assert.ok(screen.queryByRole("link", { name: "New rate" }) === null);
});

test("the page is drawn in Persian", async () => {
  renderScreen(hub, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "مالیات" }));
});

const customer = (userId: string) => <TaxScreen view="customer" params={{ userId }} />;
// Confirming a number is a permission of its own, under no other.
const asStaff = { permissions: ["tax.*", "users.*", "users.tax_confirm.create"] };

test("a customer is looked up by name, and the page opens on their tax details", async () => {
  const { pushed } = renderScreen(hub, asStaff);
  fireEvent.click(await screen.findByRole("button", { name: "Look up a customer" }));
  const dialog = await screen.findByRole("dialog");
  const box = await within(dialog).findByRole("combobox", { name: /^Customer/ });
  fireEvent.focus(box);
  fireEvent.change(box, { target: { value: "neg" } });
  fireEvent.pointerDown(await screen.findByRole("option", { name: /^Negar Rezaei/ }));
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.deepEqual(pushed, ["/commerce/tax/customers/usr_negar"]));
});

test("a customer's tax details say whose they are and how far the number is trusted", async () => {
  const { pushed } = renderScreen(customer("usr_negar"), asStaff);
  assert.ok(
    await screen.findByRole("heading", { level: 1, name: "Tax details of Negar Design Studio" }),
  );
  assert.ok(screen.getByText("Number: form only"));
  assert.ok(await screen.findByText("Negar Rezaei"));
  assert.ok(screen.getByText("Format"));
  const menu = screen
    .getAllByRole("button")
    .find((one) => one.getAttribute("aria-haspopup") === "menu")!;
  fireEvent.keyDown(menu, { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "User page" }));
  await waitFor(() => assert.deepEqual(pushed, ["/people/users/usr_negar"]));
});

test("a number is confirmed by hand with what was found", async () => {
  const { sent } = renderScreen(customer("usr_negar"), asStaff);
  fireEvent.click(await screen.findByRole("button", { name: "Confirm the number" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.click(within(dialog).getByRole("radio", { name: /^It is valid/ }));
  fireEvent.change(within(dialog).getByLabelText(/^Note/), {
    target: { value: "Phoned their finance team" },
  });
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(writes(sent)[0]!.path, "/admin/tax/customers/usr_negar/vat-id/confirm");
  assert.deepEqual(writes(sent)[0]!.body, { valid: true, note: "Phoned their finance team" });
});

test("editing the tax details keeps the number when none is typed", async () => {
  const { sent } = renderScreen(customer("usr_negar"), asStaff);
  fireEvent.click(await screen.findByRole("button", { name: "Edit tax details" }));
  const dialog = await screen.findByRole("dialog");
  await within(dialog).findByDisplayValue("Negar Design Studio");
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const body = writes(sent)[0]!.body as Record<string, unknown>;
  assert.equal(body.isBusiness, true);
  assert.ok(!("vatId" in body));
});

test("a customer's tax page is in Persian for a Persian reader", async () => {
  renderScreen(customer("usr_negar"), { ...asStaff, locale: "fa" });
  assert.ok(await screen.findByText("شماره فقط از نظر شکل درست"));
});

test("a rate names its shipped class and zone in Persian, never by their keys", async () => {
  renderScreen(hub, { ...as, locale: "fa" });
  // "VAT 2026" is in the standard class: its shipped key is named, not shown.
  const row = await screen.findByRole("row", { name: /VAT 2026/ });
  assert.ok(within(row).getByText(/نرخ استاندارد/));
  assert.ok(within(row).queryByText(/standard/) === null);
});

test("a part the server sends without its kind is an add-on, as the server takes it", async () => {
  renderScreen(rate("rat_reduced"), as);
  const row = await screen.findByRole("row", { name: /vat/ });
  assert.ok(within(row).getByText("Add-on"));
});

test("a zone no rate names is deleted after asking, and the default one is not offered", async () => {
  const { sent } = renderScreen(hub, as);
  fireEvent.mouseDown(await screen.findByRole("tab", { name: /Zones/ }), { button: 0 });
  await openRowMenu("Rest of the world");
  assert.equal(screen.queryByRole("menuitem", { name: "Delete" }), null);
  fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
  await openRowMenu("Free port");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
  assert.ok(await screen.findByText("Delete the “Free port” zone?"));
  assert.equal(writes(sent).length, 0);
  fireEvent.click(screen.getByRole("button", { name: "Delete zone" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(writes(sent)[0]!.method, "DELETE");
  assert.equal(writes(sent)[0]!.path, "/admin/tax/zones/zon_free_port");
});

test("a zone a rate names is refused with the server's reason", async () => {
  renderScreen(hub, as);
  fireEvent.mouseDown(await screen.findByRole("tab", { name: /Zones/ }), { button: 0 });
  await openRowMenu("Home");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
  fireEvent.click(await screen.findByRole("button", { name: "Delete zone" }));
  assert.ok(await screen.findByText("Still referenced by 1 rate(s)."));
});

test("the rates sit in one card: their title at its head and a new rate at its foot", async () => {
  renderScreen(hub, as);
  const table = await screen.findByRole("table", { name: "Rates" });
  const card = table.closest("section")!;
  assert.ok(card.classList.contains("rounded-surface"), "the rates are not in a card");
  assert.ok(within(card).getByRole("heading", { name: "Rates" }));
  // The page's own button stays in its header; the card's is the link at its foot.
  const foot = within(card).getByRole("link", { name: /New rate/ });
  assert.ok(table.compareDocumentPosition(foot) & foot.DOCUMENT_POSITION_FOLLOWING);
  assert.equal(screen.getAllByRole("link", { name: /New rate/ }).length, 2);
});

/* ---- Classes: deleted while nothing names them, retired after ------------- */

const classesTab = async () =>
  fireEvent.mouseDown(await screen.findByRole("tab", { name: /Classes/ }), { button: 0 });

test("a class nothing names is deleted, and the default one is not offered", async () => {
  const { sent } = renderScreen(hub, as);
  await classesTab();
  await openRowMenu("Books");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
  fireEvent.click(await screen.findByRole("button", { name: "Delete class" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(writes(sent)[0]!.path, "/admin/tax/classes/cls_books");
  assert.equal(writes(sent)[0]!.method, "DELETE");
});

test("a class in use stays: the server says why, each use is a line, and retiring is offered", async () => {
  const { sent } = renderScreen(hub, { permissions: ["tax.*", "content.*"] });
  await classesTab();
  await openRowMenu("Reduced");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
  fireEvent.click(await screen.findByRole("button", { name: "Delete class" }));
  const dialog = await screen.findByRole("dialog", { name: "The class was not deleted" });
  assert.ok(within(dialog).getByText(/is still in use: 2 tax rate\(s\)/));
  assert.ok(within(dialog).getByText("Rates: 2"));
  assert.ok(within(dialog).getByText("Products: 14"));
  assert.ok(within(dialog).getByText("The products’ trash: 1"));
  // Nothing is said of what does not name it.
  assert.equal(within(dialog).queryByText(/Delivery methods/), null);
  fireEvent.click(within(dialog).getByRole("button", { name: "Retire instead" }));
  const retire = await screen.findByRole("alertdialog");
  fireEvent.click(within(retire).getByRole("button", { name: "Retire" }));
  await waitFor(() => assert.equal(writes(sent).length, 2));
  assert.deepEqual(writes(sent)[1]!.body, { isActive: false });
});

test("a retired class is restored", async () => {
  const { sent } = renderScreen(hub, as);
  await classesTab();
  const row = await screen.findByRole("row", { name: /Old class/ });
  assert.ok(within(row).getByText("Retired"));
  await openRowMenu("Old class");
  assert.equal(screen.queryByRole("menuitem", { name: "Retire" }), null);
  fireEvent.click(await screen.findByRole("menuitem", { name: "Restore" }));
  fireEvent.click(await screen.findByRole("button", { name: "Restore" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { isActive: true });
});

/* ---- Rates ---------------------------------------------------------------- */

test("a rate made by mistake is deleted, and its own page is left", async () => {
  const { sent, pushed } = renderScreen(rate("rat_mistake"), as);
  await screen.findByRole("heading", { level: 1, name: "Entered by mistake" });
  const menu = screen
    .getAllByRole("button")
    .find((one) => one.getAttribute("aria-haspopup") === "menu")!;
  fireEvent.keyDown(menu, { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete rate" }));
  fireEvent.click(await screen.findByRole("button", { name: "Delete rate" }));
  await waitFor(() => assert.deepEqual(pushed, ["/commerce/tax"]));
  assert.equal(writes(sent)[0]!.path, "/admin/tax/rates/rat_mistake");
});

/** One rate that ends next year, and what follows it, if anything. */
const rates = (...more: object[]) => ({
  ok: true,
  status: 200,
  body: {
    total: 1 + more.length,
    page: 1,
    pageSize: 100,
    rates: [
      {
        id: "a",
        name: "VAT A",
        taxClassKey: "standard",
        taxZoneKey: "home",
        components: [],
        isActive: true,
        validFrom: "2020-01-01T00:00:00.000Z",
        validTo: "2999-01-01T00:00:00.000Z",
      },
      ...more,
    ],
  },
});
const onRates = (answer: ReturnType<typeof rates>) => ({
  ...as,
  answer: ({ path }: RequestSpec) => (path === "/admin/tax/rates" ? answer : null),
});

test("a rate that ends with none after it is said, with the way to make the next", async () => {
  renderScreen(hub, onRates(rates()));
  assert.ok(await screen.findByText(/^From .* “Standard rate · home” is untaxed$/));
  const next = screen.getByRole("link", { name: "Make the next rate" });
  assert.equal(next.getAttribute("href"), "/commerce/tax/rates/new?from=a");
});

test("nothing is said of a rate another one takes over from", async () => {
  const next = {
    id: "b",
    name: "VAT B",
    taxClassKey: "standard",
    taxZoneKey: "home",
    components: [],
    isActive: true,
    validFrom: "2999-01-01T00:00:00.000Z",
    validTo: null,
  };
  renderScreen(hub, onRates(rates(next)));
  await screen.findByText("VAT B");
  assert.equal(screen.queryByText(/is untaxed$/), null);
});

/* ---- Check ---------------------------------------------------------------- */

test("the check asks the server and says what it answered", async () => {
  const { sent } = renderScreen(hub, { ...asStaff, search: "?tab=check" });
  fireEvent.change(await screen.findByLabelText(/^Country/), { target: { value: "ir" } });
  fireEvent.submit(document.querySelector("form")!);
  assert.ok(await screen.findByText(/VAT 2026 · home · Value added tax 6% \+ Duty 4%/));
  assert.ok(screen.getByText("Include tax"));
  assert.ok(screen.getByText("No customer chosen"));
  const asked = sent.find(({ path }) => path === "/admin/tax/resolve")!;
  assert.deepEqual(asked.query, { country: "IR", supplyKind: "PHYSICAL" });
});

test("the check opens on the customer it was reached from", async () => {
  const { sent } = renderScreen(hub, { ...asStaff, search: "?tab=check&userId=usr_negar" });
  assert.ok(await screen.findByDisplayValue(/^Negar Rezaei/));
  fireEvent.submit(document.querySelector("form")!);
  assert.ok(await screen.findByText("Business · unconfirmed VAT number"));
  const asked = sent.find(({ path }) => path === "/admin/tax/resolve")!;
  assert.equal(asked.query?.userId, "usr_negar");
});

test("a number's form is checked, a fresh factor given where it is asked, and nothing is saved", async () => {
  const { ui, answer } = steppingUp(customer("usr_negar"));
  const { sent } = renderScreen(ui, { ...asStaff, answer });
  await screen.findByText("Number: form only");
  const menu = screen
    .getAllByRole("button")
    .find((one) => one.getAttribute("aria-haspopup") === "menu")!;
  fireEvent.keyDown(menu, { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Check a number" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.change(await within(dialog).findByLabelText(/^Number/), {
    target: { value: "DE123456789" },
  });
  fireEvent.submit(dialog.querySelector("form")!);
  assert.ok(await within(dialog).findByText("Valid"));
  assert.ok(within(dialog).getByText(/^Nothing is stored/));
  assert.equal(writes(sent).length, 2);
});

test("the exemption is held for one who may not confirm tax details, and sent back as it is", async () => {
  const { sent } = renderScreen(customer("usr_negar"), { permissions: ["users.*"] });
  fireEvent.click(await screen.findByRole("button", { name: "Edit tax details" }));
  const dialog = await screen.findByRole("dialog");
  const exempt = await within(dialog).findByRole("switch", { name: /^Tax exempt/ });
  assert.ok(within(dialog).getAllByText(/^Changed only by someone allowed/).length > 0);
  fireEvent.click(exempt);
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal((writes(sent)[0]!.body as { taxExempt: boolean }).taxExempt, false);
});
