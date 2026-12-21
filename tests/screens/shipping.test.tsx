/**
 * Shipping: a fee is sent in its currency's smallest unit, only what changed is
 * sent, a secret is never shown, and what cannot be undone asks for a word.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { ShippingScreen } from "../../src/screens/shipping/ShippingScreen.tsx";
import { changedOnly } from "../../src/screens/shipping/shipping.ts";
import { refusal, renderScreen } from "../support/screen.tsx";

const as = {
  permissions: ["shipping.*", "currencies.list", "tax.list", "forms.list", "media.list"],
};
const hub = <ShippingScreen view="hub" />;
const courier = <ShippingScreen view="method" params={{ id: "mth_courier" }} />;
const post = <ShippingScreen view="method" params={{ id: "mth_post" }} />;
const sample = <ShippingScreen view="carrier" params={{ id: "car_sample" }} />;

const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");
const call = ({ method, path }: RequestSpec) => `${method} ${path}`;

const fill = (within_: ReturnType<typeof within>, label: RegExp, value: string) =>
  fireEvent.change(within_.getByLabelText(label), { target: { value } });

async function openRowMenu(name: RegExp) {
  const row = await screen.findByRole("row", { name });
  const menu = within(row)
    .getAllByRole("button")
    .find((one) => one.getAttribute("aria-haspopup"))!;
  fireEvent.keyDown(menu, { key: "Enter" });
}

const choose = async (name: string) =>
  fireEvent.click(await screen.findByRole("menuitem", { name }));

const tab = async (name: string) => {
  const target = await screen.findByRole("tab", { name });
  fireEvent.mouseDown(target, { button: 0 });
  fireEvent.focus(target);
};

test("the methods say what they need, what prices them and what is missing", async () => {
  renderScreen(hub, as);
  const row = within(await screen.findByRole("row", { name: /Digital gift card/ }));
  assert.ok(row.getByText("Tax class missing"));
  assert.ok(row.getByText("No charge"));
  assert.ok(row.getByText("Off"));
  const post = within(screen.getByRole("row", { name: /Standard post/ }));
  assert.ok(post.getByText("1 rule"));
  assert.equal(post.getByRole("link").getAttribute("href"), "/commerce/shipping/methods/mth_post");
});

test("a rate is called by its method and zone, and its fee is written in its currency", async () => {
  const { sent } = renderScreen(hub, as);
  await tab("Rates");
  const row = await screen.findByRole("row", { name: /Standard post.*Islands/ });
  assert.ok(within(row).getByText(/12\.90/));
  assert.ok(within(row).getByText("Cannot be converted"));
  const names = sent.find(
    ({ path, query }) => path === "/admin/shipping/methods" && query?.ids !== undefined,
  );
  assert.equal(names?.query?.ids, "mth_courier,mth_post");
});

test("a changed fee is sent in the smallest unit, with the rate's own currency", async () => {
  const { sent } = renderScreen(hub, as);
  await tab("Rates");
  await screen.findByRole("row", { name: /Standard post.*Islands/ });
  await openRowMenu(/Standard post.*Islands/);
  await choose("Change fee");
  const dialog = await screen.findByRole("dialog");
  fill(within(dialog), /^Fee/, "14.5");
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "PATCH /admin/shipping/rates/rat_3");
  assert.deepEqual(writes(sent)[0]!.body, { amountMinor: 1450, currencyCode: "EUR" });
});

test("a new rate cannot be sent without its currency", async () => {
  const { sent } = renderScreen(hub, as);
  await tab("Rates");
  fireEvent.click(await screen.findByRole("button", { name: "New rate" }));
  const dialog = await screen.findByRole("dialog");
  fill(within(dialog), /^Fee/, "85000");
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() =>
    assert.ok(
      within(dialog)
        .getByLabelText(/^Currency/)
        .getAttribute("aria-invalid") === "true",
    ),
  );
  assert.equal(writes(sent).length, 0);
});

test("deleting a method asks for its key, and leads back to the list", async () => {
  const { sent, pushed } = renderScreen(post, as);
  await screen.findByRole("heading", { level: 1, name: "Standard post" });
  const more = screen
    .getAllByRole("button")
    .find((one) => one.getAttribute("aria-haspopup") === "menu")!;
  fireEvent.keyDown(more, { key: "Enter" });
  await choose("Delete method");
  const dialog = within(await screen.findByRole("alertdialog"));
  const remove = dialog.getByRole("button", { name: "Delete forever" }) as HTMLButtonElement;
  assert.equal(remove.disabled, true);
  fireEvent.change(dialog.getByRole("textbox"), { target: { value: "post" } });
  fireEvent.click(remove);
  await waitFor(() => assert.deepEqual(pushed, ["/commerce/shipping"]));
  assert.deepEqual(writes(sent).map(call), ["DELETE /admin/shipping/methods/mth_post"]);
});

test("a method that is off is not offered to be switched off", async () => {
  renderScreen(hub, as);
  await openRowMenu(/Digital gift card/);
  assert.ok(await screen.findByRole("menuitem", { name: "Edit" }));
  assert.ok(screen.queryByRole("menuitem", { name: "Switch off" }) === null);
});

test("a method's rates are its own, and a rate is deleted by its id", async () => {
  const { sent } = renderScreen(courier, as);
  await tab("Rates");
  assert.ok(await screen.findByRole("row", { name: /Tehran/ }));
  assert.ok(screen.queryByRole("row", { name: /Islands/ }) === null);
  await openRowMenu(/Tehran/);
  await choose("Delete");
  const dialog = within(await screen.findByRole("alertdialog"));
  assert.ok(dialog.getByText("Delete the rate of Store courier, Tehran?"));
  fireEvent.click(dialog.getByRole("button", { name: "Delete" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "DELETE /admin/shipping/rates/rat_1");
});

test("the calendar is saved whole, with what was not changed", async () => {
  const { sent } = renderScreen(courier, as);
  await tab("Calendar and slots");
  assert.ok(await screen.findByText("Friday"));
  fireEvent.click(screen.getByRole("button", { name: "Edit days" }));
  const dialog = await screen.findByRole("dialog");
  await within(dialog).findByLabelText(/^Notice/);
  fill(within(dialog), /^Notice/, "3");
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "PUT /admin/shipping/methods/mth_courier/window");
  assert.deepEqual(writes(sent)[0]!.body, {
    leadDays: 3,
    maxAdvanceDays: 14,
    closedWeekdays: [5],
    holidays: ["2027-03-21"],
    cutoffTime: "14:00",
    timezone: "Asia/Tehran",
  });
});

test("a holiday is read in the reader's own calendar beside its date", async () => {
  renderScreen(courier, { ...as, locale: "fa" });
  await tab("تقویم و نوبت‌ها");
  fireEvent.click(await screen.findByRole("button", { name: "ویرایش روزها" }));
  const dialog = within(await screen.findByRole("dialog"));
  assert.ok(await dialog.findByText(/۱ فروردین ۱۴۰۶/));
  const box = dialog.getByRole("textbox", { name: /تعطیل/ });
  fireEvent.change(box, { target: { value: "2027-02-31" } });
  fireEvent.keyDown(box, { key: "Enter" });
  assert.ok(await dialog.findByText("تاریخ درستی نیست"));
});

test("a slot a delivery is booked in is not deleted, and the dialog says why", async () => {
  const { sent } = renderScreen(courier, as);
  await tab("Calendar and slots");
  await openRowMenu(/Afternoon/);
  await choose("Delete");
  const dialog = within(await screen.findByRole("alertdialog"));
  fireEvent.change(dialog.getByRole("textbox"), { target: { value: "Afternoon" } });
  fireEvent.click(dialog.getByRole("button", { name: "Delete slot" }));
  assert.ok(await dialog.findByText("A delivery is still booked in this slot."));
  assert.equal(call(writes(sent)[0]!), "DELETE /admin/shipping/slots/slt_afternoon");
});

test("a rule is named by what it does, and the form lists the types there are", async () => {
  const { unmount } = renderScreen(post, as);
  assert.ok(await screen.findByText("Tiers by weight"));
  assert.ok(screen.getByText("Price"));
  unmount();
  renderScreen(<ShippingScreen view="methodForm" />, as);
  assert.ok(await screen.findByText("Free from an amount up"));
  assert.ok(screen.getByText("thresholdMinor"));
});

test("a secret taken away is sent as null, and the others are not sent", async () => {
  const { sent } = renderScreen(sample, as);
  fireEvent.click(await screen.findByRole("button", { name: "Replace secrets" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.click(within(dialog).getByRole("checkbox", { name: "apiKey" }));
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { credentials: { apiKey: null } });
});

test("fewer seats are saved, and the days that go over are named", async () => {
  const { sent } = renderScreen(courier, as);
  await tab("Calendar and slots");
  await openRowMenu(/Afternoon/);
  await choose("Edit");
  const dialog = await screen.findByRole("dialog");
  fill(within(dialog), /^Seats a day/, "3");
  fireEvent.submit(dialog.querySelector("form")!);
  assert.ok(await screen.findByText("These days hold more than the slot has seats"));
  assert.ok(screen.getByText("5 booked, 3 seats"));
  assert.ok(screen.getByText("4 booked, 3 seats"));
  assert.equal(call(writes(sent)[0]!), "PATCH /admin/shipping/slots/slt_afternoon");
});

test("the days ahead show what is left, and a method with no calendar says so", async () => {
  const { unmount } = renderScreen(courier, as);
  await tab("Next days");
  assert.ok(await screen.findByText("Full"));
  assert.ok(screen.getByText("3 of 8"));
  unmount();
  renderScreen(post, as);
  await tab("Next days");
  assert.ok(await screen.findByText("This method has no calendar."));
});

test("editing a method sends only what was changed", async () => {
  const { sent, pushed } = renderScreen(
    <ShippingScreen view="methodForm" editing params={{ id: "mth_post" }} />,
    as,
  );
  const title = await screen.findByLabelText(/^Title/);
  fireEvent.change(title, { target: { value: "Post" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.deepEqual(pushed, ["/commerce/shipping"]));
  assert.equal(call(writes(sent)[0]!), "PATCH /admin/shipping/methods/mth_post");
  assert.deepEqual(writes(sent)[0]!.body, { title: "Post" });
});

test("what changed is told by its value, whatever the order of its keys", () => {
  const before = { title: "a", rules: [{ type: "x", config: { a: 1, b: 2 } }] };
  const after = { title: "a", rules: [{ config: { b: 2, a: 1 }, type: "x" }] };
  assert.deepEqual(changedOnly(before, after, "title"), { title: "a" });
  assert.deepEqual(changedOnly(before, { ...after, rules: [] }, "title"), { rules: [] });
});

test("a carrier's secrets are named and never shown, and only what is typed is sent", async () => {
  const { sent } = renderScreen(sample, as);
  assert.ok(await screen.findByText("apiKey"));
  fireEvent.click(screen.getByRole("button", { name: "Replace secrets" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.submit(dialog.querySelector("form")!);
  assert.ok(await within(dialog).findByText("Nothing has changed."));
  const [first] = within(dialog).getAllByLabelText(/^apiKey/);
  assert.equal((first as HTMLInputElement).value, "");
  fill(within(dialog), /^Name of a new secret/, "accountId");
  fill(within(dialog), /^Value of the new secret/, "abc");
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "PATCH /admin/shipping/carriers/car_sample");
  assert.deepEqual(writes(sent)[0]!.body, { credentials: { accountId: "abc" } });
});

test("a refusal to delete a carrier is said in the dialog", async () => {
  renderScreen(hub, {
    ...as,
    answer: ({ method }) =>
      method === "DELETE" ? refusal(403, "FORBIDDEN", "You may not delete carriers.") : null,
  });
  await tab("Carriers");
  await openRowMenu(/Second carrier/);
  await choose("Delete");
  const dialog = within(await screen.findByRole("alertdialog"));
  fireEvent.change(dialog.getByRole("textbox"), { target: { value: "second" } });
  fireEvent.click(dialog.getByRole("button", { name: "Delete" }));
  assert.ok(await dialog.findByText("You may not delete carriers."));
});

test("a zone with no place is refused, and the form says so", async () => {
  renderScreen(hub, as);
  await tab("Zones");
  fireEvent.click(await screen.findByRole("button", { name: "New zone" }));
  const dialog = await screen.findByRole("dialog");
  fill(within(dialog), /^Name/, "Nowhere");
  fireEvent.submit(dialog.querySelector("form")!);
  assert.ok(await screen.findByText("Give the zone at least one place."));
});

test("whoever may only look is offered nothing that changes shipping", async () => {
  renderScreen(hub, { permissions: ["shipping.list", "shipping.view"] });
  assert.ok(await screen.findByRole("row", { name: /Store courier/ }));
  assert.ok(screen.queryByRole("link", { name: "New method" }) === null);
  await tab("Zones");
  assert.ok(await screen.findByRole("row", { name: /Whole country/ }));
  assert.ok(screen.queryByRole("button", { name: "New zone" }) === null);
});

test("the screen is Persian for a Persian reader", async () => {
  renderScreen(hub, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "ارسال" }));
  assert.ok(await screen.findByRole("tab", { name: "منطقه‌ها" }));
});
