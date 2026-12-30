/**
 * Membership plans: what is sent, what is refused, and what is not offered.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import "../../src/screens/membership-plans/RenewalsDialog.tsx";
import { MembershipPlansScreen } from "../../src/screens/membership-plans/MembershipPlansScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const as = { permissions: ["membership_plans.*"] };
const list = <MembershipPlansScreen view="list" />;
const detail = (id: string) => <MembershipPlansScreen view="plan" params={{ id }} />;
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");

async function openRowMenu(name: string) {
  const row = await screen.findByRole("row", { name: new RegExp(name) });
  const menu = within(row)
    .getAllByRole("button")
    .find((one) => one.getAttribute("aria-haspopup"))!;
  fireEvent.keyDown(menu, { key: "Enter" });
}

test("the list draws the plans with their term, and each leads to its own page", async () => {
  renderScreen(list, as);
  const link = await screen.findByRole("link", { name: /^Gold, monthly/ });
  assert.equal(link.getAttribute("href"), "/commerce/membership-plans/plan_gold");
  assert.ok(screen.getByText("1 month"));
});

test("a refused list is refused, with nothing to create", async () => {
  renderScreen(list, { ...as, answer: () => refusal(403, "FORBIDDEN", "Not yours.") });
  assert.ok(await screen.findByText("Not yours."));
  assert.ok(screen.queryByRole("link", { name: "New plan" }) === null);
});

test("the form sends a plan by term, and says a taken key beside the key", async () => {
  const { sent, pushed } = renderScreen(<MembershipPlansScreen view="form" />, {
    ...as,
    answer: ({ method }) =>
      method === "POST"
        ? {
            ok: false,
            status: 409,
            body: {
              error: {
                code: "CONFLICT",
                message: "Another plan has this key.",
                details: { fields: { key: "Another plan has this key." } },
              },
            },
          }
        : null,
  });
  fireEvent.change(await screen.findByLabelText(/^Name/), { target: { value: "Silver" } });
  fireEvent.change(screen.getByLabelText(/^Key/), { target: { value: "gold-monthly" } });
  await screen.findByRole("option", { name: "Customer club" });
  fireEvent.change(screen.getByLabelText(/^Category/), { target: { value: "cat_club" } });
  fireEvent.submit(document.querySelector("form")!);
  assert.ok(await screen.findByText("Another plan has this key."));
  assert.deepEqual(pushed, []);
  const body = writes(sent)[0]!.body as Record<string, unknown>;
  assert.equal(body.volumeType, "TIME");
  assert.equal(body.categoryId, "cat_club");
  assert.deepEqual(body.entitlements, []);
  assert.ok(!("customerGroupId" in body));
});

test("the unlocks and the group are the ones the server declares", async () => {
  // The groups are read with their own permission.
  renderScreen(<MembershipPlansScreen view="form" />, {
    permissions: [...as.permissions, "customer_groups.list"],
  });
  assert.ok(await screen.findByRole("option", { name: "Gold members" }));
  assert.ok(screen.getByLabelText(/^Unlocks/));
});

test("the plans can be filtered by category", async () => {
  const { sent } = renderScreen(list, { ...as, search: "f.categoryId=cat_media" });
  assert.ok(await screen.findByRole("link", { name: /^10 downloads/ }));
  assert.ok(screen.queryByRole("link", { name: /^Gold, monthly/ }) === null);
  assert.ok(sent.some(({ query }) => query?.categoryId === "cat_media"));
});

test("the created filter asks for the days between", async () => {
  const { sent } = renderScreen(list, { ...as, search: "from=2026-09-01&to=2026-09-30" });
  await screen.findByRole("link", { name: /^Gold, monthly/ });
  const asked = sent.find(
    ({ path, query }) => query?.pageSize !== "1" && path === "/admin/membership-plans/",
  );
  assert.equal(asked?.query?.createdFrom, "2026-09-01");
  assert.equal(asked?.query?.createdTo, "2026-09-30");
});

test("deactivating sends only that the plan is off", async () => {
  const { sent } = renderScreen(list, as);
  await openRowMenu("Gold, monthly");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Deactivate" }));
  fireEvent.click(await screen.findByRole("button", { name: "Deactivate" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { active: false });
  assert.equal(writes(sent)[0]!.path, "/admin/membership-plans/plan_gold");
});

test("a plan somebody held is kept, and can be taken off sale instead", async () => {
  const { sent } = renderScreen(list, as);
  await openRowMenu("Gold, monthly");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
  fireEvent.change(await screen.findByRole("textbox"), { target: { value: "gold-monthly" } });
  fireEvent.click(screen.getByRole("button", { name: "Delete" }));
  assert.ok(await screen.findByText("“Gold, monthly” cannot be deleted"));
  fireEvent.click(screen.getByRole("button", { name: "Deactivate" }));
  await waitFor(() => assert.equal(writes(sent).length, 2));
  assert.deepEqual(writes(sent)[1]!.body, { active: false });
});

test("a plan nobody held is deleted once its key is typed", async () => {
  const { sent } = renderScreen(list, as);
  await openRowMenu("10 downloads");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
  fireEvent.change(await screen.findByRole("textbox"), { target: { value: "ten-downloads" } });
  fireEvent.click(screen.getByRole("button", { name: "Delete" }));
  assert.ok(await screen.findByText("Plan deleted"));
  assert.equal(writes(sent)[0]!.method, "DELETE");
});

test("an action is drawn only for whoever may do it", async () => {
  renderScreen(detail("plan_gold"), { permissions: ["membership_plans.view"] });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "Gold, monthly" }));
  assert.ok(screen.queryByRole("link", { name: "Edit" }) === null);
});

test("an inactive plan cannot be deactivated again", async () => {
  renderScreen(list, as);
  await openRowMenu("10 downloads");
  assert.ok(screen.queryByRole("menuitem", { name: "Deactivate" }) === null);
});

test("the categories page lists them, and a delete asks first", async () => {
  const { sent } = renderScreen(<MembershipPlansScreen view="categories" />, as);
  assert.ok(await screen.findByText("customer-club"));
  fireEvent.click(screen.getAllByRole("button", { name: "Delete category" })[0]!);
  assert.equal(writes(sent).length, 0);
  fireEvent.click(await screen.findByRole("button", { name: "Delete" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
});

test("the page is drawn in Persian", async () => {
  renderScreen(list, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "طرح‌های عضویت" }));
});

test("the product that sells a plan is found by its title and sent as its id", async () => {
  const { sent } = renderScreen(<MembershipPlansScreen view="form" />, as);
  fireEvent.change(await screen.findByLabelText(/^Name/), { target: { value: "QA Silver" } });
  fireEvent.change(screen.getByLabelText(/^Key/), { target: { value: "qa-silver" } });
  await screen.findByRole("option", { name: "Customer club" });
  fireEvent.change(screen.getByLabelText(/^Category/), { target: { value: "cat_club" } });
  const box = await screen.findByRole("combobox", { name: /^Product that sells it/ });
  fireEvent.focus(box);
  fireEvent.change(box, { target: { value: "Cotton" } });
  fireEvent.pointerDown(await screen.findByRole("option", { name: "Cotton shirt" }));
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal((writes(sent)[0]!.body as Record<string, unknown>).productEntryId, "ent_21");
});

test("editing a plan opens on its saved product, and keeps it", async () => {
  const { sent } = renderScreen(
    <MembershipPlansScreen view="edit" editing params={{ id: "plan_gold_year" }} />,
    as,
  );
  assert.ok(await screen.findByDisplayValue("Gold membership, one year"));
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal((writes(sent)[0]!.body as Record<string, unknown>).productEntryId, "ent_21");
});

test("an allowance plan is made with what it counts, and no term", async () => {
  const { sent } = renderScreen(<MembershipPlansScreen view="form" />, as);
  const fill = (label: RegExp, value: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  fireEvent.click(await screen.findByRole("radio", { name: /^Allowance/ }));
  await screen.findByLabelText(/^What is counted/);
  assert.equal(screen.queryByLabelText(/^Grace days/) === null, false);
  assert.equal(screen.queryByLabelText(/^Count/), null);
  fill(/^Name/, "Five sessions");
  fill(/^Key/, "five-sessions");
  await screen.findByRole("option", { name: "Media" });
  fill(/^Category/, "cat_media");
  fill(/^Allowance\b(?!.*e\.g)/, "5");
  fill(/^What is counted/, "sessions");
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const body = writes(sent)[0]!.body as Record<string, unknown>;
  assert.equal(body.volumeType, "QUOTA");
  assert.equal(body.quotaAmount, 5);
  assert.equal(body.quotaUnit, "sessions");
  assert.ok(!("termCount" in body) && !("termUnit" in body));
});

const everything = { permissions: ["membership_plans.*", "subscriptions.*", "users.list"] };

test("a plan says what it unlocks, in the panel's words and by its key where it has none", async () => {
  renderScreen(detail("plan_gold"), as);
  assert.ok(await screen.findByText("Free delivery"));
  assert.ok(screen.getByText("fulfilment.free_shipping"));
  assert.ok(await screen.findByText("Fulfilment"));
  // Who may not read memberships is told no figure of them.
  assert.equal(screen.queryByText("Active holders"), null);
});

test("who holds a plan is counted, listed and named", async () => {
  const { sent } = renderScreen(detail("plan_gold"), everything);
  assert.ok(await screen.findByText("Active holders"));
  fireEvent.mouseDown(await screen.findByRole("tab", { name: /^Holders/ }), { button: 0 });
  assert.ok(await screen.findByText(/^Negar Rezaei/));
  assert.ok(screen.getByText("In grace"));
  // Only the people on the screen are asked for.
  const asked = sent.filter(({ path }) => path === "/admin/users/");
  assert.ok(asked.length > 0 && asked.every(({ query }) => query?.ids));
});

test("the renewals of a bought membership say why one failed, and a given one has none", async () => {
  renderScreen(<MembershipPlansScreen view="memberships" />, everything);
  await openRowMenu("Negar Rezaei");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Renewals" }));
  const dialog = await screen.findByRole("dialog");
  assert.ok(within(dialog).getByText("Cycle 3"));
  assert.ok(within(dialog).getByText("Declined for now"));
  assert.ok(within(dialog).getByText(/Invoice INV-2041/));
  fireEvent.click(within(dialog).getAllByRole("button", { name: "Close" }).at(-1)!);
  await openRowMenu("Given");
  assert.ok(await screen.findByRole("menuitem", { name: /^Open the person/ }));
  assert.equal(screen.queryByRole("menuitem", { name: "Renewals" }), null);
});

test("the edit page says how many the change reaches", async () => {
  renderScreen(
    <MembershipPlansScreen view="edit" editing params={{ id: "plan_gold" }} />,
    everything,
  );
  assert.ok(await screen.findByText("2 people hold this plan"));
});
