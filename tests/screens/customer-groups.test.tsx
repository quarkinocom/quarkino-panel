/**
 * Customer groups and price lists: what is sent, what is refused, and what is
 * not offered.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { CustomerGroupsScreen } from "../../src/screens/customer-groups/CustomerGroupsScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const as = { permissions: ["customer_groups.*", "currencies.*"] };
const staff = {
  permissions: [
    "customer_groups.*",
    "users.*",
    "subscriptions.*",
    "membership_plans.*",
    "orders.*",
  ],
};
const list = <CustomerGroupsScreen view="list" />;
const lists = <CustomerGroupsScreen view="priceLists" />;
const group = (id: string) => <CustomerGroupsScreen view="group" params={{ id }} />;
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");

async function openRowMenu(name: string) {
  const row = await screen.findByRole("row", { name: new RegExp(name) });
  const menu = within(row)
    .getAllByRole("button")
    .find((one) => one.getAttribute("aria-haspopup"))!;
  fireEvent.keyDown(menu, { key: "Enter" });
}

test("the list draws the groups and leads to each one", async () => {
  renderScreen(list, as);
  const link = await screen.findByRole("link", { name: /^Wholesale/ });
  assert.equal(link.getAttribute("href"), "/commerce/customer-groups/grp_wholesale");
  assert.ok(screen.getAllByText("Tax-free").length > 0);
  assert.ok(screen.getAllByText("Default").length > 0);
});

test("a refused list is refused, with nothing to create", async () => {
  renderScreen(list, { ...as, answer: () => refusal(403, "FORBIDDEN", "Not yours.") });
  assert.ok(await screen.findByText("Not yours."));
  assert.ok(screen.queryByRole("link", { name: "New group" }) === null);
});

test("the created filter asks for the days between", async () => {
  const { sent } = renderScreen(list, { ...as, search: "from=2026-11-01&to=2026-11-30" });
  await screen.findByRole("link", { name: /^Wholesale/ });
  const asked = sent.find(
    ({ method, path }) => method === "GET" && path === "/admin/commerce/groups",
  );
  assert.equal(asked?.query?.createdFrom, "2026-11-01");
  assert.equal(asked?.query?.createdTo, "2026-11-30");
});

test("a group's page is read by its id and shows its price lists", async () => {
  const { sent } = renderScreen(group("grp_wholesale"), as);
  assert.ok(await screen.findByRole("heading", { level: 1, name: "Wholesale" }));
  assert.ok(await screen.findByText("wholesale-irt"));
  assert.ok(sent.some(({ path }) => path === "/admin/commerce/groups/grp_wholesale"));
  assert.ok(!sent.some(({ path }) => path === "/admin/commerce/groups"));
  assert.ok(
    sent.some(
      ({ path, query }) =>
        path === "/admin/commerce/price-lists" && query?.groupId === "grp_wholesale",
    ),
  );
});

test("making a group the default sends only that", async () => {
  const { sent } = renderScreen(list, as);
  await openRowMenu("Wholesale");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Make default" }));
  fireEvent.click(await screen.findByRole("button", { name: "Make default" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(writes(sent)[0]!.method, "PATCH");
  assert.equal(writes(sent)[0]!.path, "/admin/commerce/groups/grp_wholesale");
  assert.deepEqual(writes(sent)[0]!.body, { isDefault: true });
});

test("the default group cannot be made the default again", async () => {
  renderScreen(list, as);
  await openRowMenu("Retail");
  await screen.findByRole("menuitem", { name: "Open" });
  assert.ok(screen.queryByRole("menuitem", { name: "Make default" }) === null);
});

test("charging tax again is offered to a tax-free group, and sends only that", async () => {
  const { sent } = renderScreen(group("grp_wholesale"), as);
  await screen.findByRole("heading", { level: 1, name: "Wholesale" });
  fireEvent.keyDown(await screen.findByRole("button", { name: /more|actions/i }), { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Charge tax again" }));
  fireEvent.click(await screen.findByRole("button", { name: "Charge tax" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { taxExempt: false });
});

test("a group that is in use is refused by the server, and said so", async () => {
  const { sent } = renderScreen(list, as);
  await openRowMenu("Gold members");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
  fireEvent.click(await screen.findByRole("button", { name: "Delete" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(writes(sent)[0]!.method, "DELETE");
  // The server's answer takes the question's place, with the way out.
  assert.ok(await screen.findByText(/6 members and 1 price lists/));
  assert.ok(screen.getByText("“Gold members” cannot be deleted yet"));
  fireEvent.click(screen.getByRole("button", { name: "Got it" }));
  await waitFor(() => assert.equal(screen.queryByRole("dialog"), null));
});

test("the default group is not offered to be deleted", async () => {
  renderScreen(list, as);
  await openRowMenu("Retail");
  await screen.findByRole("menuitem", { name: "Open" });
  assert.equal(screen.queryByRole("menuitem", { name: "Delete" }), null);
});

test("a group's members are listed, and one is taken out by the group's key", async () => {
  const { sent } = renderScreen(group("grp_wholesale"), staff);
  assert.ok(await screen.findByText("48 members"));
  // Two lists are for it, and no plan gives it.
  const plans = (await screen.findByText("Plans that give this group")).parentElement!;
  assert.ok(await within(plans).findByText("0"));
  fireEvent.mouseDown(screen.getByRole("tab", { name: /^Members/ }), { button: 0 });
  assert.ok(await screen.findByText("Negar Rezaei"));
  assert.ok(sent.some(({ path, query }) => path === "/admin/users/" && query?.group));
  await openRowMenu("Negar Rezaei");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Remove from the group" }));
  assert.ok(await screen.findByText("Take Negar Rezaei out of “Wholesale”?"));
  fireEvent.click(screen.getByRole("button", { name: "Take out" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(writes(sent)[0]!.path, "/admin/commerce/customers/usr_negar/groups");
  assert.deepEqual(writes(sent)[0]!.body, { groupKey: "wholesale", member: false });
});

test("a group nobody is in is deleted", async () => {
  const { sent } = renderScreen(list, as);
  await openRowMenu("Staff");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
  fireEvent.click(await screen.findByRole("button", { name: "Delete" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(writes(sent)[0]!.path, "/admin/commerce/groups/grp_staff");
});

test("editing a group never sends its key", async () => {
  const { sent } = renderScreen(
    <CustomerGroupsScreen view="groupEdit" editing params={{ id: "grp_wholesale" }} />,
    as,
  );
  const name = await screen.findByLabelText(/^Name/);
  await screen.findByDisplayValue("Wholesale");
  fireEvent.change(name, { target: { value: "Trade" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, {
    name: "Trade",
    taxExempt: true,
    priceDisplayMode: "EXCLUSIVE",
    sortOrder: 20,
  });
});

test("the edit page offers the price display as the new form does, two radios", async () => {
  const { sent } = renderScreen(
    <CustomerGroupsScreen view="groupEdit" editing params={{ id: "grp_wholesale" }} />,
    as,
  );
  await screen.findByDisplayValue("Wholesale");
  const including = await screen.findByRole("radio", { name: /^Including tax/ });
  await waitFor(() =>
    assert.equal(
      screen.getByRole("radio", { name: /^Excluding tax/ }).getAttribute("aria-checked"),
      "true",
    ),
  );
  assert.ok(screen.queryByRole("combobox", { name: /^Price display/ }) === null);
  fireEvent.click(including);
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal((writes(sent)[0]!.body as Record<string, unknown>).priceDisplayMode, "INCLUSIVE");
});

test("a new group says a taken key beside the key", async () => {
  const { sent, pushed } = renderScreen(<CustomerGroupsScreen view="groupForm" />, {
    ...as,
    answer: ({ method }) =>
      method === "POST"
        ? {
            ok: false,
            status: 409,
            body: {
              error: {
                code: "CONFLICT",
                message: "A group has this key.",
                details: { fields: { key: "A group has this key." } },
              },
            },
          }
        : null,
  });
  fireEvent.change(await screen.findByLabelText(/^Name/), { target: { value: "Trade" } });
  fireEvent.change(screen.getByLabelText(/^Key/), { target: { value: "retail" } });
  fireEvent.submit(document.querySelector("form")!);
  assert.ok(await screen.findByText("A group has this key."));
  assert.deepEqual(pushed, []);
  assert.deepEqual(writes(sent)[0]!.body, {
    name: "Trade",
    key: "retail",
    taxExempt: false,
    priceDisplayMode: "INCLUSIVE",
    isDefault: false,
  });
});

test("the price lists switch off with one request", async () => {
  const { sent } = renderScreen(lists, as);
  await openRowMenu("Wholesale, toman");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Switch off" }));
  fireEvent.click(await screen.findByRole("button", { name: "Switch off" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(writes(sent)[0]!.path, "/admin/commerce/price-lists/pl_wholesale");
  assert.deepEqual(writes(sent)[0]!.body, { isActive: false });
});

test("a list that is off is not offered to be switched off again", async () => {
  renderScreen(lists, as);
  await openRowMenu("Old wholesale");
  await screen.findByRole("menuitem", { name: "Switch on" });
  assert.ok(screen.queryByRole("menuitem", { name: "Switch off" }) === null);
});

test("the lists can be asked for one group's", async () => {
  const { sent } = renderScreen(lists, { ...as, search: "f.groupId=grp_gold" });
  assert.ok(await screen.findByRole("link", { name: /^Gold, euro/ }));
  assert.ok(screen.queryByRole("link", { name: /^Wholesale, toman/ }) === null);
  assert.ok(sent.some(({ query }) => query?.groupId === "grp_gold"));
});

test("a list that holds prices is deleted with them once its key is typed", async () => {
  const { sent } = renderScreen(lists, as);
  await openRowMenu("Wholesale, toman");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete with its prices" }));
  fireEvent.click(await screen.findByRole("button", { name: "Delete" }));
  assert.ok(await screen.findByText(/holds 148 prices/));
  assert.equal(writes(sent)[0]!.query, undefined);
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "wholesale-irt" } });
  fireEvent.click(screen.getByRole("button", { name: "Delete list and prices" }));
  await waitFor(() => assert.equal(writes(sent).length, 2));
  assert.equal(writes(sent)[1]!.path, "/admin/commerce/price-lists/pl_wholesale");
  assert.deepEqual(writes(sent)[1]!.query, { force: "true" });
});

test("a list with no prices is deleted when asked", async () => {
  const { sent } = renderScreen(lists, as);
  await openRowMenu("Old wholesale");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete with its prices" }));
  fireEvent.click(await screen.findByRole("button", { name: "Delete" }));
  assert.ok(await screen.findByText("List deleted"));
  assert.equal(writes(sent).length, 1);
});

test("a price list says whose it is, by the group's name", async () => {
  renderScreen(lists, as);
  const own = await screen.findByRole("row", { name: /Old wholesale/ });
  assert.ok(await within(own).findByText("Wholesale"));
  const fair = screen.getByRole("row", { name: /Two-day fair/ });
  assert.ok(within(fair).getByText("Everybody (no group)"));
});

test("editing a list sends no key and no currency", async () => {
  const { sent } = renderScreen(
    <CustomerGroupsScreen view="priceListEdit" editing params={{ id: "pl_old" }} />,
    as,
  );
  const name = await screen.findByLabelText(/^Name/);
  await screen.findByDisplayValue("Old wholesale");
  fireEvent.change(name, { target: { value: "Older wholesale" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, {
    name: "Older wholesale",
    groupId: "grp_wholesale",
    isActive: false,
    validFrom: null,
    validTo: null,
    priority: 5,
  });
});

test("a new list is made for a currency and, if asked, a group", async () => {
  const { sent } = renderScreen(<CustomerGroupsScreen view="priceListForm" />, as);
  fireEvent.change(await screen.findByLabelText(/^Name/), { target: { value: "Gold, dollar" } });
  fireEvent.change(screen.getByLabelText(/^Key/), { target: { value: "gold-usd" } });
  await screen.findByRole("option", { name: "US Dollar" });
  fireEvent.change(screen.getByLabelText(/^Currency/), { target: { value: "USD" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, {
    name: "Gold, dollar",
    key: "gold-usd",
    currencyCode: "USD",
    groupId: null,
    isActive: false,
    validFrom: null,
    validTo: null,
  });
});

test("an action is drawn only for whoever may do it", async () => {
  renderScreen(group("grp_wholesale"), { permissions: ["customer_groups.list"] });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "Wholesale" }));
  assert.ok(screen.queryByRole("link", { name: "Edit" }) === null);
});

test("the page is drawn in Persian", async () => {
  renderScreen(list, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "گروه‌های مشتری" }));
});

test("a group and a price list open by their own ids", async () => {
  const { sent } = renderScreen(group("grp_staff"), as);
  assert.ok(await screen.findByRole("heading", { level: 1, name: /Staff/ }));
  assert.ok(
    sent.some(
      ({ method, path }) => method === "GET" && path === "/admin/commerce/groups/grp_staff",
    ),
  );
  const edit = renderScreen(
    <CustomerGroupsScreen view="priceListEdit" editing params={{ id: "pl_fair" }} />,
    as,
  );
  await screen.findByDisplayValue("Two-day fair");
  assert.ok(
    edit.sent.some(
      ({ method, path }) => method === "GET" && path === "/admin/commerce/price-lists/pl_fair",
    ),
  );
});

test("a group that is gone is said to be gone", async () => {
  renderScreen(group("grp_gone"), {
    ...as,
    answer: ({ path }) =>
      path === "/admin/commerce/groups/grp_gone"
        ? refusal(404, "NOT_FOUND", "There is no such group.")
        : null,
  });
  assert.ok(await screen.findByText("Not found"));
});

const customer = <CustomerGroupsScreen view="customer" params={{ userId: "usr_negar" }} />;

test("a customer is found by name, and their groups and memberships open", async () => {
  const { pushed } = renderScreen(list, staff);
  fireEvent.click(
    await screen.findByRole("button", { name: "A customer’s groups and memberships" }),
  );
  const dialog = await screen.findByRole("dialog");
  const box = await within(dialog).findByRole("combobox", { name: /^Customer/ });
  fireEvent.focus(box);
  fireEvent.change(box, { target: { value: "neg" } });
  fireEvent.pointerDown(await screen.findByRole("option", { name: /^Negar Rezaei/ }));
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.deepEqual(pushed, ["/commerce/customer-groups/customers/usr_negar"]));
});

test("a customer's groups say which one decides the prices, strongest first", async () => {
  renderScreen(customer, staff);
  assert.ok(await screen.findByRole("heading", { level: 1, name: "Negar Rezaei" }));
  const first = await screen.findByRole("row", { name: /Wholesale/ });
  assert.ok(within(first).getByText("In force"));
  assert.ok(within(first).getByText("Tax-free"));
  const second = screen.getByRole("row", { name: /Gold members/ });
  assert.ok(within(second).getByText("Weaker"));
});

test("adding a customer to a group sends the group's key", async () => {
  const { sent } = renderScreen(customer, staff);
  fireEvent.click(await screen.findByRole("button", { name: "Add to a group" }));
  const dialog = await screen.findByRole("dialog");
  const group = await within(dialog).findByLabelText(/^Group/);
  await waitFor(() => assert.ok(within(group).queryByRole("option", { name: "Staff" })));
  fireEvent.change(group, { target: { value: "staff" } });
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(writes(sent)[0]!.path, "/admin/commerce/customers/usr_negar/groups");
  assert.deepEqual(writes(sent)[0]!.body, { groupKey: "staff", member: true });
});

test("removing a customer from a group asks first, by its name", async () => {
  const { sent } = renderScreen(customer, staff);
  await openRowMenu("Gold members");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Remove from the group" }));
  const dialog = await screen.findByRole("alertdialog");
  assert.ok(within(dialog).getByText("Remove from “Gold members”?"));
  fireEvent.click(within(dialog).getByRole("button", { name: "Remove" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { groupKey: "gold", member: false });
});

test("memberships say where they came from and where they stand, and only live ones are revoked", async () => {
  const { sent } = renderScreen(customer, staff);
  fireEvent.mouseDown(await screen.findByRole("tab", { name: /Memberships/ }), { button: 0 });
  const late = await screen.findByRole("row", { name: /Supporter/ });
  assert.ok(within(late).getByText("Bought"));
  assert.ok(within(late).getByText("In grace"));
  const over = screen.getByRole("row", { name: /Gold, yearly/ });
  assert.ok(within(over).getByText("Ended"));
  await openRowMenu("Gold, yearly");
  await screen.findByRole("menuitem", { name: "Renewals" });
  assert.equal(screen.queryByRole("menuitem", { name: "Revoke" }), null);
  fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
  await openRowMenu("Supporter");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Revoke" }));
  const dialog = await screen.findByRole("alertdialog");
  assert.ok(within(dialog).getByText(/nothing is refunded/));
  assert.equal(
    within(dialog).getByRole("link", { name: "Open the order" }).getAttribute("href"),
    "/commerce/orders/ord_1",
  );
  fireEvent.change(within(dialog).getByLabelText(/^Reason/), {
    target: { value: "Asked to stop" },
  });
  fireEvent.click(within(dialog).getByRole("button", { name: "Revoke" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(
    writes(sent)[0]!.path,
    "/admin/commerce/customers/usr_negar/memberships/sub_supporter/revoke",
  );
  assert.deepEqual(writes(sent)[0]!.body, { reason: "Asked to stop" });
});

test("a membership is given with a plan and a reason, and without an end unless one is picked", async () => {
  const { sent } = renderScreen(customer, staff);
  fireEvent.click(await screen.findByRole("button", { name: "Give a membership" }));
  const dialog = await screen.findByRole("dialog");
  const plan = await within(dialog).findByLabelText(/^Plan/);
  await waitFor(() => assert.ok(within(plan).queryByRole("option", { name: "Gold, monthly" })));
  fireEvent.change(plan, { target: { value: "plan_gold_year" } });
  fireEvent.change(within(dialog).getByLabelText(/^Reason/), { target: { value: "Thank you" } });
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { planId: "plan_gold_year", reason: "Thank you" });
});

test("a customer's page is in Persian for a Persian reader", async () => {
  renderScreen(customer, { ...staff, locale: "fa" });
  assert.ok(await screen.findByText("در اختیار"));
  assert.ok(screen.getByText("بدون مالیات"));
});

test("a second membership in one category is refused in words for the operator", async () => {
  renderScreen(customer, staff);
  fireEvent.click(await screen.findByRole("button", { name: "Give a membership" }));
  const dialog = await screen.findByRole("dialog");
  const plan = await within(dialog).findByLabelText(/^Plan/);
  await waitFor(() => assert.ok(within(plan).queryByRole("option", { name: "Gold, monthly" })));
  fireEvent.change(plan, { target: { value: "plan_gold" } });
  fireEvent.change(within(dialog).getByLabelText(/^Reason/), { target: { value: "Thank you" } });
  fireEvent.submit(dialog.querySelector("form")!);
  assert.ok(await within(dialog).findByText(/^This customer already has an active membership/));
  assert.equal(within(dialog).queryByText(/^You already/), null);
});

test("use of an allowance is recorded once, and what is left is said", async () => {
  const { sent } = renderScreen(customer, staff);
  fireEvent.mouseDown(await screen.findByRole("tab", { name: /Memberships/ }), { button: 0 });
  await openRowMenu("10 downloads");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Record use of the allowance" }));
  const dialog = await screen.findByRole("alertdialog");
  assert.ok(await within(dialog).findByText(/^This plan allows 10 downloads/));
  fireEvent.change(within(dialog).getByLabelText(/^Reason/), { target: { value: "By hand" } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Record use" }));
  assert.ok(await screen.findByText("Recorded; 6 of 10 left"));
  const { idempotencyKey, ...body } = writes(sent)[0]!.body as Record<string, unknown>;
  assert.deepEqual(body, { amount: 1, reason: "By hand" });
  assert.equal(typeof idempotencyKey, "string");
});

test("who is in no group is priced by the shop's default, and it is said so", async () => {
  renderScreen(<CustomerGroupsScreen view="customer" params={{ userId: "usr_maryam" }} />, staff);
  assert.ok(await screen.findByText("Group in force"));
  assert.ok(await screen.findByText("Retail"));
});
