/**
 * Coupon codes: what is sent, what is refused, and what is not offered.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { CouponsScreen } from "../../src/screens/coupons/CouponsScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const as = { permissions: ["coupons.*"] };
const list = <CouponsScreen view="list" />;
const detail = (id: string) => <CouponsScreen view="detail" params={{ id }} />;
const editing = (id: string) => <CouponsScreen view="edit" editing params={{ id }} />;
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");

async function openRowMenu(name: string) {
  const row = await screen.findByRole("row", { name: new RegExp(name) });
  const menu = within(row)
    .getAllByRole("button")
    .find((one) => one.getAttribute("aria-haspopup"))!;
  fireEvent.keyDown(menu, { key: "Enter" });
}

test("the list draws the codes and leads to each one", async () => {
  renderScreen(list, as);
  const link = await screen.findByRole("link", { name: "YALDA20" });
  assert.equal(link.getAttribute("href"), "/commerce/coupons/cpn_yalda");
  assert.ok(screen.getByRole("link", { name: "New code" }));
});

test("a refused list is refused, with nothing to create", async () => {
  renderScreen(list, { ...as, answer: () => refusal(403, "FORBIDDEN", "Not yours.") });
  assert.ok(await screen.findByText("Not yours."));
  assert.ok(screen.queryByRole("link", { name: "New code" }) === null);
});

test("the created filter asks for the days between", async () => {
  const { sent } = renderScreen(list, { ...as, search: "from=2026-12-01&to=2026-12-31" });
  await screen.findByRole("link", { name: "YALDA20" });
  const asked = sent.find(({ method, path }) => method === "GET" && path === "/admin/coupons/");
  assert.equal(asked?.query?.createdFrom, "2026-12-01");
  assert.equal(asked?.query?.createdTo, "2026-12-31");
});

test("a new code is built from rows, said in plain words, and sent as rules", async () => {
  const { sent, pushed } = renderScreen(<CouponsScreen view="form" />, as);
  fireEvent.change(await screen.findByLabelText(/^Code/), { target: { value: "NOWRUZ15" } });
  fireEvent.click(await screen.findByRole("button", { name: "Add a cart condition" }));
  fireEvent.change(screen.getByLabelText(/^What to check/), { target: { value: "MIN_TOTAL" } });
  fireEvent.change(await screen.findByLabelText(/^At least/), { target: { value: "50000" } });
  fireEvent.click(screen.getByRole("button", { name: "Add a discount" }));
  fireEvent.change(screen.getByLabelText(/^What it takes off/), {
    target: { value: "PERCENTAGE" },
  });
  fireEvent.change(await screen.findByLabelText(/^Percentage/), { target: { value: "10" } });
  assert.ok(await screen.findByText(/^10% off on orders of at least 50,000 Toman\.$/));
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(pushed.length, 1));
  assert.deepEqual(writes(sent)[0]!.body, {
    code: "NOWRUZ15",
    isActive: true,
    rules: [
      { type: "MIN_TOTAL", config: { cents: 50_000 } },
      { type: "PERCENTAGE", config: { percent: 10 } },
    ],
  });
});

test("a taken code is said beside the code", async () => {
  renderScreen(<CouponsScreen view="form" />, {
    ...as,
    answer: ({ method }) =>
      method === "POST"
        ? {
            ok: false,
            status: 409,
            body: {
              error: {
                code: "CONFLICT",
                message: "This code is already taken.",
                details: { fields: { code: "This code is already taken." } },
              },
            },
          }
        : null,
  });
  fireEvent.change(await screen.findByLabelText(/^Code/), { target: { value: "YALDA20" } });
  fireEvent.submit(document.querySelector("form")!);
  assert.ok(await screen.findByText("This code is already taken."));
});

test("an unfinished condition is said in plain words, and nothing is sent", async () => {
  const { sent } = renderScreen(<CouponsScreen view="form" />, as);
  fireEvent.change(await screen.findByLabelText(/^Code/), { target: { value: "NOWRUZ15" } });
  fireEvent.click(await screen.findByRole("button", { name: "Add a condition" }));
  fireEvent.change(screen.getByLabelText(/^What to check/), {
    target: { value: "SHIP_TO_DIVISION" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Add a discount" }));
  fireEvent.change(screen.getByLabelText(/^What it takes off/), {
    target: { value: "PERCENTAGE" },
  });
  fireEvent.change(await screen.findByLabelText(/^Percentage/), { target: { value: "120" } });
  fireEvent.click(screen.getByRole("button", { name: "Add a discount" }));
  fireEvent.change(screen.getAllByLabelText(/^What it takes off/)[1]!, {
    target: { value: "TIERED" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Add a condition" }));
  fireEvent.submit(document.querySelector("form")!);
  // The places, and the tiers, which are none.
  assert.equal((await screen.findAllByText("Fill this in.")).length, 2);
  assert.ok(screen.getByText("Enter a number from 0 to 100."));
  assert.ok(screen.getByText("Choose what this row does."));
  assert.equal(writes(sent).length, 0);
});

test("a code is made with no rules, and its page opens", async () => {
  const { pushed, sent } = renderScreen(<CouponsScreen view="form" />, as);
  fireEvent.change(await screen.findByLabelText(/^Code/), { target: { value: "NOWRUZ15" } });
  assert.ok(await screen.findByText("This code takes nothing off yet."));
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(pushed.length, 1));
  assert.match(pushed[0]!, /^\/commerce\/coupons\/cpn_new_/);
  assert.deepEqual((writes(sent)[0]!.body as { rules: unknown }).rules, []);
});

test("editing sends what changed, and the rules only when they did", async () => {
  const { sent } = renderScreen(editing("cpn_yalda"), as);
  const description = await screen.findByLabelText(/^Text for the buyer/);
  await screen.findByDisplayValue("A night-long offer");
  fireEvent.change(description, { target: { value: "A longer night" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { isActive: true, description: "A longer night" });
});

test("a code opens on its rules in rows, named, and a moved row is sent in its place", async () => {
  const { sent } = renderScreen(editing("cpn_yalda"), as);
  await screen.findByDisplayValue("A night-long offer");
  assert.ok((await screen.findAllByText("Wholesale")).length > 0);
  assert.ok(
    await screen.findByText(
      "20% off on orders of at least 500,000 Toman, for customers in Wholesale, and once per customer.",
    ),
  );
  // The minimum total is on the cart; the group and once per customer are about the buyer.
  fireEvent.click(screen.getByRole("button", { name: "Move condition 2 up" }));
  fireEvent.click(screen.getByRole("button", { name: "Remove cart condition 1" }));
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual((writes(sent)[0]!.body as { rules: unknown }).rules, [
    { type: "ONE_PER_CUSTOMER", config: {} },
    { type: "CUSTOMER_GROUP", config: { in: ["wholesale"] } },
    { type: "PERCENTAGE", config: { percent: 20 } },
  ]);
});

test("a legacy rule and one nobody lists are shown, kept, and sent back untouched", async () => {
  const { sent } = renderScreen(editing("cpn_points"), as);
  assert.ok(await screen.findByText(/These 2 rules are kept as they are/));
  assert.ok(screen.getByText(/Some come from an older version/));
  assert.ok(await screen.findByText("Gift with purchase"));
  assert.ok(screen.getByText("LOYALTY_POINTS"));
  // A legacy type is never offered for adding.
  const offered = screen
    .getAllByLabelText(/^What it takes off/)
    .flatMap((one) => Array.from((one as HTMLSelectElement).options).map(({ value }) => value));
  assert.ok(offered.includes("TIERED"));
  assert.ok(!offered.includes("GIFT_WITH_PURCHASE"));
  // The tiers are drawn as rows of their own.
  // A field groups from five digits.
  assert.ok(screen.getByDisplayValue("2,000,000"));
  fireEvent.change(screen.getAllByLabelText(/^Amount/)[0]!, { target: { value: "70000" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual((writes(sent)[0]!.body as { rules: unknown }).rules, [
    { type: "FIXED", config: { cents: 70_000 } },
    { type: "TIERED", config: { tiers: [{ minCents: 2_000_000, percent: 10 }] } },
    { type: "LOYALTY_POINTS", config: { multiplier: 2 } },
    { type: "GIFT_WITH_PURCHASE", config: { giftProductId: "ent_mug", minCents: 1_000_000 } },
  ]);
});

const ruleTypes = (spec: RequestSpec) => spec.path === "/admin/coupons/rule-types";

test("the rule types are waited for, and nothing is offered meanwhile", async () => {
  renderScreen(<CouponsScreen view="form" />, {
    ...as,
    // An answer that never comes.
    answer: (spec) => (ruleTypes(spec) ? (new Promise(() => {}) as never) : null),
  });
  await screen.findByLabelText(/^Code/);
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.ok(screen.queryByRole("button", { name: "Add a condition" }) === null);
  assert.ok(screen.queryByText("This code takes nothing off yet.") === null);
});

test("rule types that cannot be read are said, with a way to ask again", async () => {
  const { sent } = renderScreen(<CouponsScreen view="form" />, {
    ...as,
    answer: (spec) =>
      ruleTypes(spec) ? refusal(500, "INTERNAL", "The rule types are away.") : null,
  });
  assert.ok(await screen.findByText("The rule types are away."));
  assert.ok(screen.queryByRole("button", { name: "Add a condition" }) === null);
  const asked = () => sent.filter(ruleTypes).length;
  const before = asked();
  fireEvent.click(screen.getByRole("button", { name: /again|retry/i }));
  await waitFor(() => assert.ok(asked() > before));
});

test("no rule types offers nothing to add, and says so", async () => {
  renderScreen(<CouponsScreen view="form" />, {
    ...as,
    answer: (spec) => (ruleTypes(spec) ? { ok: true, status: 200, body: { items: [] } } : null),
  });
  assert.equal((await screen.findAllByText("There is nothing of this kind to add.")).length, 3);
  assert.ok(screen.queryByRole("button", { name: "Add a condition" }) === null);
  assert.ok(screen.queryByRole("button", { name: "Add a cart condition" }) === null);
  assert.ok(screen.queryByRole("button", { name: "Add a discount" }) === null);
});

test("a rule is drawn from its type: its help, and a control for each setting", async () => {
  renderScreen(<CouponsScreen view="form" />, as);
  fireEvent.click(await screen.findByRole("button", { name: "Add a condition" }));
  fireEvent.change(screen.getByLabelText(/^What to check/), {
    target: { value: "USAGE_LIMIT" },
  });
  assert.ok(await screen.findByText(/Limits how many times the code can be used/));
  assert.ok(screen.getByLabelText(/^In total, at most/));
  assert.ok(screen.getByLabelText(/^Per customer, at most/));
  const scope = screen.getByLabelText(/^Counted over/) as HTMLSelectElement;
  assert.deepEqual(
    Array.from(scope.options).map(({ text }) => text),
    ["None", "This code alone", "Every code of its promotion"],
  );
});

test("a code its promotion governs offers no rules to change, and sends none", async () => {
  const { sent } = renderScreen(editing("cpn_promotion"), as);
  assert.ok(await screen.findByText(/follows its promotion’s published rules/));
  assert.ok(screen.queryByRole("button", { name: "Add a condition" }) === null);
  fireEvent.change(await screen.findByLabelText(/^Text for the buyer/), {
    target: { value: "Spring" },
  });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { isActive: true, description: "Spring" });
});

const euro = (spec: RequestSpec) =>
  spec.path === "/admin/currencies/"
    ? {
        ok: true,
        status: 200,
        body: {
          currencies: [
            {
              code: "EUR",
              name: "Euro",
              symbol: "€",
              minorUnit: 2,
              symbolPosition: "BEFORE",
              isDefault: true,
            },
          ],
          total: 1,
          page: 1,
          pageSize: 100,
        },
      }
    : null;

test("an amount is typed in the shop's currency and sent in its smallest unit", async () => {
  const { sent, pushed } = renderScreen(<CouponsScreen view="form" />, { ...as, answer: euro });
  fireEvent.change(await screen.findByLabelText(/^Code/), { target: { value: "EURO5" } });
  fireEvent.click(await screen.findByRole("button", { name: "Add a cart condition" }));
  fireEvent.change(screen.getByLabelText(/^What to check/), { target: { value: "MIN_TOTAL" } });
  fireEvent.change(await screen.findByLabelText(/^At least/), { target: { value: "12.5" } });
  assert.ok(screen.getByText(/You type them here in units of the shop’s main currency \(Euro\)/));
  fireEvent.click(screen.getByRole("button", { name: "Add a discount" }));
  fireEvent.change(screen.getByLabelText(/^What it takes off/), { target: { value: "FIXED" } });
  fireEvent.change(await screen.findByLabelText(/^Amount/), { target: { value: "5" } });
  assert.ok(await screen.findByText("€5.00 off on orders of at least €12.50."));
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(pushed.length, 1));
  assert.deepEqual((writes(sent)[0]!.body as { rules: unknown }).rules, [
    { type: "MIN_TOTAL", config: { cents: 1250 } },
    { type: "FIXED", config: { cents: 500 } },
  ]);
});

test("a stored amount opens in the shop's currency", async () => {
  renderScreen(editing("cpn_yalda"), { ...as, answer: euro });
  assert.ok(await screen.findByDisplayValue("5000"));
});

test("a currency that cannot be read leaves amounts alone, and says so", async () => {
  const { sent } = renderScreen(editing("cpn_yalda"), {
    ...as,
    answer: (spec) => (spec.path === "/admin/currencies/" ? refusal(403, "FORBIDDEN") : null),
  });
  assert.ok(await screen.findByText(/main currency could not be read/));
  assert.equal(screen.getByLabelText(/^At least/).hasAttribute("disabled"), true);
  fireEvent.change(screen.getByLabelText(/^Percentage/), { target: { value: "25" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual((writes(sent)[0]!.body as { rules: unknown }).rules, [
    { type: "MIN_TOTAL", config: { cents: 500_000 } },
    { type: "CUSTOMER_GROUP", config: { in: ["wholesale"] } },
    { type: "ONE_PER_CUSTOMER", config: {} },
    { type: "PERCENTAGE", config: { percent: 25 } },
  ]);
});

test("switching a code off is done at once, and its toast undoes it", async () => {
  const { sent } = renderScreen(list, as);
  await openRowMenu("YALDA20");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Switch off" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.ok(screen.queryByRole("alertdialog") === null);
  assert.equal(writes(sent)[0]!.path, "/admin/coupons/cpn_yalda");
  assert.deepEqual(writes(sent)[0]!.body, { isActive: false });
  assert.ok(await screen.findByText("Code switched off", { exact: true }));
  fireEvent.click(await screen.findByRole("button", { name: "Undo" }));
  await waitFor(() => assert.equal(writes(sent).length, 2));
  assert.equal(writes(sent)[1]!.path, "/admin/coupons/cpn_yalda");
  assert.deepEqual(writes(sent)[1]!.body, { isActive: true });
  assert.ok(await screen.findByText("Undone", { exact: true }));
});

test("a code is switched off from its own page without a question", async () => {
  const { sent } = renderScreen(detail("cpn_yalda"), as);
  fireEvent.click(await screen.findByRole("button", { name: "Switch off" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { isActive: false });
  assert.ok(await screen.findByRole("button", { name: "Undo" }));
});

test("a code that is off is switched on at once, and cannot be switched off", async () => {
  const { sent } = renderScreen(list, as);
  await openRowMenu("OLDONE");
  assert.ok(screen.queryByRole("menuitem", { name: "Switch off" }) === null);
  fireEvent.click(await screen.findByRole("menuitem", { name: "Switch on" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { isActive: true });
});

test("deleting asks for the code before it sends anything", async () => {
  const { sent } = renderScreen(list, as);
  await openRowMenu("OLDONE");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
  const confirm = await screen.findByRole("button", { name: "Delete forever" });
  assert.equal(writes(sent).length, 0);
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "OLDONE" } });
  fireEvent.click(confirm);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(writes(sent)[0]!.method, "DELETE");
  assert.equal(writes(sent)[0]!.path, "/admin/coupons/cpn_old");
});

test("a code's page says its rules in one sentence, and what it keeps", async () => {
  renderScreen(detail("cpn_points"), as);
  fireEvent.mouseDown(await screen.findByRole("tab", { name: "Rules" }), { button: 0 });
  assert.ok(await screen.findByText(/These 2 rules are kept as they are/));
  assert.ok(await screen.findByText("Gift with purchase"));
});

test("a code's page says its rules in one sentence", async () => {
  renderScreen(detail("cpn_yalda"), as);
  assert.ok(await screen.findByRole("heading", { level: 1, name: "YALDA20" }));
  fireEvent.mouseDown(await screen.findByRole("tab", { name: "Rules" }), { button: 0 });
  assert.ok(
    await screen.findByText(
      "20% off on orders of at least 500,000 Toman, for customers in Wholesale, and once per customer.",
    ),
  );
});

test("an action is drawn only for whoever may do it", async () => {
  renderScreen(detail("cpn_yalda"), { permissions: ["coupons.view"] });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "YALDA20" }));
  assert.ok(screen.queryByRole("link", { name: "Edit" }) === null);
  assert.ok(screen.queryByRole("button", { name: "Switch off" }) === null);
});

test("the page is drawn in Persian", async () => {
  renderScreen(list, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "کدهای تخفیف" }));
});

test("the form is in the design's parts: who and when, on what, and what for", async () => {
  renderScreen(<CouponsScreen view="form" />, as);
  assert.ok(await screen.findByRole("group", { name: "Who and when" }));
  assert.ok(screen.getByRole("group", { name: "On what" }));
  assert.ok(screen.getByRole("group", { name: "What for" }));
  // A cart condition is offered on the cart, and a buyer's among the buyer's.
  fireEvent.click(screen.getByRole("button", { name: "Add a cart condition" }));
  const cart = within(screen.getByRole("group", { name: "On what" }));
  assert.ok(cart.getByRole("option", { name: "Minimum order total" }));
  assert.equal(cart.queryByRole("option", { name: "Customer group" }), null);
  fireEvent.click(screen.getByRole("button", { name: "Add a condition" }));
  const who = within(screen.getByRole("group", { name: "Who and when" }));
  assert.ok(who.getByRole("option", { name: "Customer group" }));
  assert.equal(who.queryByRole("option", { name: "Minimum order total" }), null);
});

test("a rule the server refuses is marked at its setting", async () => {
  renderScreen(editing("cpn_yalda"), {
    ...as,
    answer: ({ method }) =>
      method === "PATCH"
        ? {
            ok: false,
            status: 400,
            body: {
              error: {
                code: "BAD_REQUEST",
                key: "coupon.rules_invalid",
                message: "Rule 4 cannot be saved.",
                details: { fields: { "rules[3].config.percent": "Twenty is too much today." } },
              },
            },
          }
        : null,
  });
  fireEvent.change(await screen.findByLabelText(/^Percentage/), { target: { value: "25" } });
  fireEvent.submit(document.querySelector("form")!);
  const said = await screen.findAllByText("Twenty is too much today.");
  assert.ok(said.length > 0);
  await waitFor(() =>
    assert.equal(screen.getByLabelText(/^Percentage/).getAttribute("aria-invalid"), "true"),
  );
});

test("a code under a promotion says the promotion's rules, and leads to it", async () => {
  renderScreen(detail("cpn_promotion"), as);
  assert.ok(await screen.findByText("The promotion decides this code’s rules"));
  const link = await screen.findByRole("link", { name: "Open the promotion" });
  assert.equal(link.getAttribute("href"), "/commerce/coupons/promotions/rb_yalda");
  assert.ok(await screen.findByText("Yalda · Version 3"));
  assert.ok(await screen.findByText("20% off on orders of at least 500,000 Toman."));
});

test("rules a promotion took over meanwhile lead to it, with what was typed kept", async () => {
  renderScreen(editing("cpn_yalda"), {
    ...as,
    answer: ({ method }) =>
      method === "PATCH"
        ? {
            ok: false,
            status: 409,
            body: {
              error: {
                code: "CONFLICT",
                key: "coupon.rules_governed_by_rulebook",
                message: "This code's terms come from its promotion.",
              },
            },
          }
        : null,
  });
  fireEvent.change(await screen.findByLabelText(/^Percentage/), { target: { value: "25" } });
  fireEvent.submit(document.querySelector("form")!);
  const dialog = await screen.findByRole("dialog");
  assert.ok(within(dialog).getByText("This code's terms come from its promotion."));
  assert.equal(
    within(dialog).getByRole("link", { name: "Open the promotion" }).getAttribute("href"),
    "/commerce/coupons/promotions/rb_cpn_yalda",
  );
});

test("the list names each code's promotion, and asks for one promotion's codes", async () => {
  const { sent } = renderScreen(list, { ...as, search: "f.rulebookId=rb_yalda" });
  const row = await screen.findByRole("row", { name: /SPRING10/ });
  assert.ok(await within(row).findByText("Yalda"));
  assert.equal(screen.queryByRole("link", { name: "YALDA20" }), null);
  assert.ok(sent.some(({ query }) => query?.rulebookId === "rb_yalda"));
});
