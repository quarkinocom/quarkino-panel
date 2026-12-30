/**
 * Promotions: a draft of rules, saved half written, and published as a version
 * that never changes.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { CouponsScreen } from "../../src/screens/coupons/CouponsScreen.tsx";
import { renderScreen } from "../support/screen.tsx";

// Publishing is a permission of its own, under no other.
const as = { permissions: ["coupons.*", "coupons.publish.create"] };
const list = <CouponsScreen view="rulebooks" />;
const detail = (id: string) => <CouponsScreen view="rulebook" params={{ id }} />;
const editing = (id: string) => <CouponsScreen view="rulebookEdit" editing params={{ id }} />;
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");

test("the codes list leads to the promotions", async () => {
  renderScreen(<CouponsScreen view="list" />, as);
  const link = await screen.findByRole("link", { name: "Promotions" });
  assert.equal(link.getAttribute("href"), "/commerce/coupons/promotions");
});

test("the promotions list says which version is live, and whose audience", async () => {
  renderScreen(list, as);
  const link = await screen.findByRole("link", { name: "Yalda" });
  assert.equal(link.getAttribute("href"), "/commerce/coupons/promotions/rb_yalda");
  const yalda = screen.getByRole("row", { name: /Yalda/ });
  assert.ok(within(yalda).getByText("Version 3"));
  assert.ok(within(yalda).getByText("Draft changed"));
  // The audience is named once the saved views are read.
  assert.ok(await within(yalda).findByText("My customers"));
  const fair = screen.getByRole("row", { name: /December fair/ });
  assert.ok(within(fair).getByText("Draft only"));
});

test("a new promotion is made by its name, and its draft opens", async () => {
  const { sent, pushed } = renderScreen(list, as);
  fireEvent.click(await screen.findByRole("button", { name: "New promotion" }));
  fireEvent.change(await screen.findByLabelText(/^Name/), { target: { value: "QA Nowruz" } });
  fireEvent.click(screen.getByRole("button", { name: "Create draft" }));
  await waitFor(() => assert.equal(pushed.length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { name: "QA Nowruz" });
  assert.match(pushed[0]!, /^\/commerce\/coupons\/promotions\/rb_new_\d+\/edit$/);
});

test("a promotion's page says its draft and its published rules in sentences", async () => {
  renderScreen(detail("rb_yalda"), as);
  assert.ok(await screen.findByRole("heading", { level: 1, name: "Yalda" }));
  assert.ok(
    await screen.findByText("20% off on orders of at least 500,000 Toman and once per customer."),
  );
  // The audience by the name of its saved view, never its id.
  assert.ok(await screen.findByText("My customers"));
  assert.equal(screen.queryByText("svw_customers"), null);
  fireEvent.mouseDown(screen.getByRole("tab", { name: "Published version" }), { button: 0 });
  assert.ok(await screen.findByText("20% off on orders of at least 500,000 Toman."));
});

test("a promotion never published says so where its version would be", async () => {
  renderScreen(detail("rb_fair"), as);
  assert.ok(await screen.findByRole("heading", { level: 1, name: "December fair" }));
  fireEvent.mouseDown(screen.getByRole("tab", { name: "Published version" }), { button: 0 });
  assert.ok((await screen.findAllByText("Not published yet")).length > 0);
});

test("publishing asks first, then sends the draft to be checked", async () => {
  const { sent } = renderScreen(detail("rb_yalda"), as);
  fireEvent.click(await screen.findByRole("button", { name: "Publish the draft" }));
  assert.ok(await screen.findByText("Publish “Yalda”?"));
  assert.equal(writes(sent).length, 0);
  fireEvent.click(screen.getByRole("button", { name: "Publish" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(writes(sent)[0]!.method, "POST");
  assert.equal(writes(sent)[0]!.path, "/admin/coupon-rulebooks/rb_yalda/publish");
});

test("a draft the server will not publish is refused with its reason, and nothing changes", async () => {
  renderScreen(detail("rb_fair"), as);
  fireEvent.click(await screen.findByRole("button", { name: "Publish the draft" }));
  fireEvent.click(await screen.findByRole("button", { name: "Publish" }));
  assert.ok(await screen.findByText("The draft cannot be published as it is."));
});

test("a promotion is renamed from its page", async () => {
  const { sent } = renderScreen(detail("rb_yalda"), as);
  await screen.findByRole("heading", { level: 1, name: "Yalda" });
  fireEvent.keyDown(screen.getByRole("button", { name: "Actions for Yalda" }), { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Rename" }));
  const name = await screen.findByLabelText(/^Name/);
  await screen.findByDisplayValue("Yalda");
  fireEvent.change(name, { target: { value: "Yalda night" } });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(writes(sent)[0]!.method, "PATCH");
  assert.deepEqual(writes(sent)[0]!.body, { name: "Yalda night" });
});

test("saving the draft sends its audience, and its rules only when they changed", async () => {
  const { sent } = renderScreen(editing("rb_yalda"), as);
  assert.ok(await screen.findByRole("heading", { level: 1, name: "Draft of “Yalda”" }));
  await screen.findByDisplayValue("Yalda");
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { audienceViewId: "svw_customers" });
});

test("half a rule is saved in a draft: it is checked when it is published", async () => {
  const { sent } = renderScreen(editing("rb_fair"), as);
  await screen.findByDisplayValue("December fair");
  fireEvent.click(await screen.findByRole("button", { name: "Add a cart condition" }));
  // A minimum total with no amount yet: a code's form would hold it back.
  fireEvent.change(screen.getByLabelText(/^What to check/), { target: { value: "MIN_TOTAL" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const body = writes(sent)[0]!.body as { audienceViewId: unknown; draftRules: { type: string }[] };
  assert.equal(body.audienceViewId, null);
  assert.deepEqual(
    [...body.draftRules].sort((a, b) => a.type.localeCompare(b.type)),
    [
      { type: "MIN_TOTAL", config: {} },
      { type: "PERCENTAGE", config: {} },
    ],
  );
});

test("the audience offers only the operator's own views of the users list", async () => {
  renderScreen(editing("rb_fair"), as);
  await screen.findByDisplayValue("December fair");
  const audience = await screen.findByLabelText(/^Audience/);
  await waitFor(() =>
    assert.ok(within(audience).queryByRole("option", { name: "My customers" }) !== null),
  );
  assert.equal(within(audience).queryByRole("option", { name: "Admins" }), null);
});

test("the promotions are drawn in Persian, with Persian digits", async () => {
  renderScreen(list, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "طرح‌های تخفیف" }));
  assert.ok(await screen.findByText("نسخهٔ ۳"));
  assert.ok(screen.getByText("فقط پیش‌نویس"));
});

test("publishing is offered only to whoever may publish", async () => {
  renderScreen(detail("rb_yalda"), { permissions: ["coupons.view", "coupons.edit"] });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "Yalda" }));
  assert.equal(screen.queryByRole("button", { name: "Publish the draft" }), null);
});

test("a promotion that would publish nothing new is not offered to be published", async () => {
  renderScreen(detail("rb_yalda"), {
    ...as,
    answer: ({ path }) =>
      path === "/admin/coupon-rulebooks/rb_yalda"
        ? {
            ok: true,
            status: 200,
            body: {
              rulebook: {
                id: "rb_yalda",
                name: "Yalda",
                audienceViewId: null,
                draftRules: [],
                publishedVersion: null,
                hasUnpublishedChanges: false,
                createdAt: "2026-12-11T08:00:00.000Z",
              },
            },
          }
        : null,
  });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "Yalda" }));
  assert.equal(screen.queryByRole("button", { name: "Publish the draft" }), null);
});

test("a promotion's codes are on its page, each a link to its own", async () => {
  renderScreen(detail("rb_yalda"), as);
  fireEvent.mouseDown(await screen.findByRole("tab", { name: /^Codes/ }), { button: 0 });
  const link = await screen.findByRole("link", { name: "SPRING10" });
  assert.equal(link.getAttribute("href"), "/commerce/coupons/cpn_promotion");
});

test("codes are minted as they were shown, all at once", async () => {
  const { sent } = renderScreen(detail("rb_yalda"), as);
  await screen.findByRole("heading", { level: 1, name: "Yalda" });
  fireEvent.keyDown(screen.getByRole("button", { name: "Actions for Yalda" }), { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Mint codes" }));
  const dialog = await screen.findByRole("alertdialog");
  const box = within(dialog).getByLabelText<HTMLTextAreaElement>(/^Codes/);
  assert.equal(box.value.split("\n").length, 10);
  fireEvent.change(box, { target: { value: "yalda-1\nYALDA-1" } });
  assert.ok(within(dialog).getByText(/appears twice: at number 1 and number 2/));
  fireEvent.change(box, { target: { value: "yalda-1\nyalda-2" } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Mint 2 codes" }));
  assert.ok(await screen.findByText("2 codes minted"));
  assert.deepEqual(writes(sent)[0]!.body, { codes: ["YALDA-1", "YALDA-2"], isActive: true });
});

test("a draft is tried on a cart described here, and a refusal says why", async () => {
  const { sent } = renderScreen(detail("rb_yalda"), as);
  fireEvent.click((await screen.findAllByRole("button", { name: "Try it" }))[0]!);
  const dialog = await screen.findByRole("dialog");
  const price = await within(dialog).findByLabelText(/^Unit price/);
  fireEvent.change(price, { target: { value: "100000" } });
  const ask = within(dialog).getByRole("button", { name: "Try" });
  await waitFor(() => assert.equal((ask as HTMLButtonElement).disabled, false));
  fireEvent.click(ask);
  assert.ok(await within(dialog).findByText("The cart is under the minimum total."));
  const body = writes(sent)[0]!.body as Record<string, unknown>;
  assert.equal(body.currency, "IRT");
  assert.deepEqual(body.lines, [{ unitPriceMinor: 100_000, quantity: 1 }]);
  fireEvent.change(price, { target: { value: "600000" } });
  fireEvent.click(ask);
  assert.ok(await within(dialog).findByText(/120,000/));
});
