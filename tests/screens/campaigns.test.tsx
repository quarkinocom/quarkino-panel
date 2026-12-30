/**
 * Price campaigns: what the list says of each, the units a form sends, and the two ways to end one.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { changes, formValues } from "../../src/screens/campaigns/campaigns.ts";
import { CampaignsScreen } from "../../src/screens/campaigns/CampaignsScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const as = { permissions: ["coupons.*", "currencies.list"] };
const list = <CampaignsScreen view="list" />;
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");
const call = ({ method, path }: RequestSpec) => `${method} ${path}`;

async function openRowMenu(name: string) {
  const row = await screen.findByRole("row", { name: new RegExp(name) });
  const menu = within(row)
    .getAllByRole("button")
    .find((one) => one.getAttribute("aria-haspopup"))!;
  fireEvent.keyDown(menu, { key: "Enter" });
}

test("the list says what each campaign takes off, on what, and where it stands", async () => {
  renderScreen(list, as);
  const running = await screen.findByRole("row", { name: /Winter night sale/ });
  assert.ok(within(running).getByText(/12\.50%/));
  assert.ok(within(running).getByText("Running"));
  const scheduled = await screen.findByRole("row", { name: /Spring opening/ });
  assert.ok(within(scheduled).getByText("Scheduled"));
  const off = await screen.findByRole("row", { name: /Old promotion/ });
  assert.ok(within(off).getByText("Off"));
  assert.ok(screen.getByRole("link", { name: "New campaign" }));
});

test("a percent is sent in hundredths and an amount in minor units, with no currency on a percent", () => {
  const percent = changes({ name: "A", discountKind: "PERCENT", value: 12.5, currencyCode: "EUR" });
  assert.equal(percent.value, 1250);
  assert.equal(percent.currencyCode, null);
  const amount = changes({ name: "A", discountKind: "FIXED", value: 12.5, currencyCode: "eur" });
  assert.equal(amount.value, 1250);
  assert.equal(amount.currencyCode, "EUR");
});

test("a campaign is made from the form and the list opens", async () => {
  const { sent, pushed } = renderScreen(<CampaignsScreen view="form" />, as);
  fireEvent.change(await screen.findByLabelText(/^Name/), { target: { value: "Summer" } });
  fireEvent.change(screen.getByLabelText(/^Key/), { target: { value: "summer" } });
  fireEvent.change(screen.getByLabelText(/^Percent or amount/), { target: { value: "10" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.deepEqual(pushed, ["/commerce/campaigns"]));
  const [made] = writes(sent);
  assert.equal(call(made!), "POST /admin/campaigns/");
  const body = made!.body as Record<string, unknown>;
  assert.equal(body.key, "summer");
  assert.equal(body.value, 1000);
  assert.equal(body.discountKind, "PERCENT");
  assert.equal(body.currencyCode, null);
});

test("a key that is taken is said beside the key", async () => {
  renderScreen(<CampaignsScreen view="form" />, {
    ...as,
    answer: ({ method }) =>
      method === "POST"
        ? {
            ok: false,
            status: 409,
            body: {
              error: {
                code: "CONFLICT",
                message: "Check the form.",
                details: { fields: { key: "A campaign has this key." } },
              },
            },
          }
        : null,
  });
  fireEvent.change(await screen.findByLabelText(/^Name/), { target: { value: "Winter" } });
  fireEvent.change(screen.getByLabelText(/^Key/), { target: { value: "yalda" } });
  fireEvent.change(screen.getByLabelText(/^Percent or amount/), { target: { value: "10" } });
  fireEvent.submit(document.querySelector("form")!);
  assert.ok(await screen.findByText("A campaign has this key."));
});

test("the edit page reads the percent as a percent, and does not send the key", async () => {
  const { sent } = renderScreen(
    <CampaignsScreen view="edit" editing params={{ id: "cmp_yalda" }} />,
    as,
  );
  const value = (await screen.findByLabelText(/^Percent or amount/)) as HTMLInputElement;
  await waitFor(() => assert.equal(Number(value.value), 12.5));
  fireEvent.change(value, { target: { value: "15" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const [saved] = writes(sent);
  assert.equal(call(saved!), "PATCH /admin/campaigns/cmp_yalda");
  const body = saved!.body as Record<string, unknown>;
  assert.equal(body.value, 1500);
  assert.equal("key" in body, false);
});

test("stopping a campaign switches it off and deletes nothing", async () => {
  const { sent } = renderScreen(list, as);
  await openRowMenu("Winter night sale");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Stop now" }));
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Stop" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "PATCH /admin/campaigns/cmp_yalda");
  assert.deepEqual(writes(sent)[0]!.body, { isActive: false });
});

test("a campaign that is off is switched on from its menu, and cannot be stopped again", async () => {
  const { sent } = renderScreen(list, as);
  await openRowMenu("Old promotion");
  assert.ok(screen.queryByRole("menuitem", { name: "Stop now" }) === null);
  fireEvent.click(await screen.findByRole("menuitem", { name: "Switch on" }));
  const dialog = await screen.findByRole("alertdialog");
  assert.deepEqual(writes(sent), []);
  fireEvent.click(within(dialog).getByRole("button", { name: "Switch on" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { isActive: true });
});

test("deleting asks for the campaign's key first, sends one call and goes back to the list", async () => {
  const { sent, pushed } = renderScreen(list, as);
  await openRowMenu("Old promotion");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
  const dialog = await screen.findByRole("alertdialog");
  const erase = within(dialog).getByRole("button", { name: "Delete" }) as HTMLButtonElement;
  assert.equal(erase.disabled, true);
  fireEvent.change(within(dialog).getByRole("textbox"), { target: { value: "old" } });
  fireEvent.click(erase);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "DELETE /admin/campaigns/cmp_old");
  await waitFor(() => assert.deepEqual(pushed, ["/commerce/campaigns"]));
});

test("whoever may only read is offered nothing to change", async () => {
  renderScreen(list, { permissions: ["coupons.list"] });
  await screen.findByRole("row", { name: /Winter night sale/ });
  assert.ok(screen.queryByRole("link", { name: "New campaign" }) === null);
});

test("a refused list says so", async () => {
  renderScreen(list, { ...as, answer: () => refusal(403, "FORBIDDEN", "Not yours.") });
  assert.ok(await screen.findByText("Not yours."));
});

test("the screen is Persian for a Persian reader", async () => {
  renderScreen(list, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "کمپین‌های قیمت" }));
});

test("a Persian reader picks the currency by its Persian name", async () => {
  renderScreen(<CampaignsScreen view="form" />, { ...as, locale: "fa" });
  const field = await screen.findByLabelText(/^ارز/);
  await waitFor(() =>
    assert.ok(
      within(field)
        .getAllByRole("option")
        .some((one) => one.textContent === "یورو"),
    ),
  );
  assert.ok(within(field).queryByRole("option", { name: /Euro/ }) === null);
});

test("a campaign opens by its own id, without paging the list", async () => {
  const { sent } = renderScreen(
    <CampaignsScreen view="edit" editing params={{ id: "cmp_old" }} />,
    as,
  );
  await screen.findByDisplayValue("Old promotion");
  const reads = sent.filter(({ method }) => method === "GET").map(({ path }) => path);
  assert.ok(reads.includes("/admin/campaigns/cmp_old"));
  assert.ok(!reads.some((path) => path === "/admin/campaigns/" || path === "/admin/campaigns"));
});

test("a campaign that is gone says so rather than draw an empty form", async () => {
  renderScreen(<CampaignsScreen view="edit" editing params={{ id: "cmp_gone" }} />, {
    ...as,
    answer: ({ path }) =>
      path === "/admin/campaigns/cmp_gone"
        ? refusal(404, "NOT_FOUND", "There is no such campaign.")
        : null,
  });
  assert.ok(await screen.findByText("There is no such campaign."));
  assert.ok(screen.queryByLabelText(/^Percent or amount/) === null);
});

test("each scope sends the targets of its own field, and everything sends none", () => {
  const values = {
    name: "A",
    targets: ["term_1"],
    targetTypes: ["product"],
    targetEntries: ["ent_1"],
    targetLists: ["pl_1"],
  };
  assert.deepEqual(changes({ ...values, scope: "CONTENT_TYPE" }).targets, ["product"]);
  assert.deepEqual(changes({ ...values, scope: "TERM" }).targets, ["term_1"]);
  assert.deepEqual(changes({ ...values, scope: "ENTRY" }).targets, ["ent_1"]);
  assert.deepEqual(changes({ ...values, scope: "PRICE_LIST" }).targets, ["pl_1"]);
  assert.deepEqual(changes({ ...values, scope: "ALL" }).targets, []);
});

test("a campaign's targets open in the field of its scope", () => {
  const read = formValues({
    id: "cmp_1",
    key: "k",
    name: "A",
    discountKind: "PERCENT",
    value: 1000,
    scope: "PRICE_LIST",
    targets: ["pl_1"],
    isActive: true,
  } as Parameters<typeof formValues>[0]);
  assert.deepEqual(read.targetLists, ["pl_1"]);
  assert.equal(read.targets, undefined);
});

test("the targets are chosen from the list the scope names, and only for that scope", async () => {
  renderScreen(<CampaignsScreen view="form" />, {
    permissions: ["coupons.*", "currencies.list", "customer_groups.list", "content_types.list"],
  });
  const scope = await screen.findByLabelText(/^Scope/);
  assert.equal(screen.queryByLabelText(/^Price lists/), null);
  fireEvent.change(scope, { target: { value: "PRICE_LIST" } });
  assert.ok(await screen.findByLabelText(/^Price lists/));
  assert.equal(screen.queryByLabelText(/^Terms/), null);
  // The form is drawn again once the price lists are read: the scope is asked for afresh.
  fireEvent.change(screen.getByLabelText(/^Scope/), { target: { value: "CONTENT_TYPE" } });
  assert.ok(await screen.findByLabelText(/^Content types/));
  assert.equal(screen.queryByLabelText(/^Price lists/), null);
});

test("terms are found by name in every vocabulary, and sent by id", async () => {
  const { sent } = renderScreen(<CampaignsScreen view="form" />, {
    permissions: ["coupons.*", "currencies.list", "taxonomy.list"],
  });
  fireEvent.change(await screen.findByLabelText(/^Name/), { target: { value: "Care week" } });
  fireEvent.change(screen.getByLabelText(/^Key/), { target: { value: "care" } });
  fireEvent.change(screen.getByLabelText(/^Percent or amount/), { target: { value: "10" } });
  fireEvent.change(screen.getByLabelText(/^Scope/), { target: { value: "TERM" } });
  const box = await screen.findByRole("combobox", { name: /^Terms/ });
  fireEvent.focus(box);
  fireEvent.change(box, { target: { value: "Care" } });
  fireEvent.pointerDown(await screen.findByRole("option", { name: "Care · Tags" }));
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const body = writes(sent)[0]!.body as Record<string, unknown>;
  assert.deepEqual([body.scope, body.targets], ["TERM", ["trm_3"]]);
});

test("the edit page names the saved targets, and says when a change moves prices", async () => {
  renderScreen(<CampaignsScreen view="edit" editing params={{ id: "cmp_nuts" }} />, {
    permissions: ["coupons.*", "taxonomy.list"],
  });
  assert.ok(await screen.findByText("Nuts"));
  assert.ok(await screen.findByText("This campaign is on prices right now"));
});

test("a campaign on no price has no such notice", async () => {
  renderScreen(<CampaignsScreen view="edit" editing params={{ id: "cmp_old" }} />, as);
  assert.ok(await screen.findByDisplayValue("Old promotion"));
  assert.equal(screen.queryByText("This campaign is on prices right now"), null);
});

test("the list can be asked for one state, and names a single target", async () => {
  const { sent } = renderScreen(list, { ...as, search: "f.state=running" });
  assert.ok(await screen.findByText("Term: Nuts"));
  assert.ok(sent.some(({ query }) => query?.state === "running"));
});
