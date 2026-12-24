/**
 * Membership plans: what is sent, what is refused, and what is not offered.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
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
  const asked = sent.find(({ path }) => path === "/admin/membership-plans/");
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

test("deleting says what it does to a held plan and asks for the key", async () => {
  const { sent } = renderScreen(list, as);
  await openRowMenu("10 downloads");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
  assert.ok(await screen.findByText(/only switched off instead/));
  const confirm = screen.getByRole("button", { name: "Delete" });
  assert.equal(writes(sent).length, 0);
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "ten-downloads" } });
  fireEvent.click(confirm);
  await waitFor(() => assert.equal(writes(sent).length, 1));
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

test("a plan's saved product is shown by its id, with a note, until its title can be read", async () => {
  renderScreen(detail("plan_gold_year"), as);
  assert.ok(await screen.findByText("ent_21 · its title cannot be read yet"));
});

test("editing a plan opens on its saved product, and keeps it", async () => {
  const { sent } = renderScreen(
    <MembershipPlansScreen view="edit" editing params={{ id: "plan_gold_year" }} />,
    as,
  );
  assert.ok(await screen.findByDisplayValue("ent_21 · its title cannot be read yet"));
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal((writes(sent)[0]!.body as Record<string, unknown>).productEntryId, "ent_21");
});
