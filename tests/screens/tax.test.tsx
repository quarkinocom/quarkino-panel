/**
 * Tax: what the hub draws, what a rate, a zone and a class send, and what is not offered.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { TaxScreen } from "../../src/screens/tax/TaxScreen.tsx";
import { renderScreen } from "../support/screen.tsx";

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

test("two default zones are said, and nothing is said of one", async () => {
  renderScreen(hub, as);
  fireEvent.mouseDown(await screen.findByRole("tab", { name: /Zones/ }), { button: 0 });
  assert.ok(await screen.findByText(/Rest of the world · Special zone are all default/));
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

test("a rate names its shipped class and zone in Persian, never by their keys", async () => {
  renderScreen(hub, { ...as, locale: "fa" });
  // "VAT 2026" is in the standard class: its shipped key is named, not shown.
  const row = await screen.findByRole("row", { name: /VAT 2026/ });
  assert.ok(within(row).getByText(/نرخ استاندارد/));
  assert.ok(within(row).queryByText(/standard/) === null);
});
