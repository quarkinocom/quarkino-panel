/**
 * Shipping: a fee is sent in its currency's smallest unit, only what changed is
 * sent, a secret is never shown, and what cannot be undone asks for a word.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import { refuse } from "../../src/lib/api/fixtures/screen-answers.ts";
import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { ShippingScreen } from "../../src/screens/shipping/ShippingScreen.tsx";
// The screen loads its dialogs and its views' parts when drawn. Loaded here
// first, so a test waits on the server's answer and not on the module being
// compiled.
import "../../src/screens/shipping/WindowDialog.tsx";
import "../../src/screens/shipping/NewRateDialog.tsx";
import "../../src/screens/shipping/SlotDialog.tsx";
import "../../src/screens/shipping/SecretsDialog.tsx";
import "../../src/screens/shipping/delete-dialogs.tsx";
import "../../src/screens/shipping/Hub.tsx";
import "../../src/screens/shipping/MethodRates.tsx";
import "../../src/screens/shipping/MethodRules.tsx";
import "../../src/screens/shipping/SeatsLeft.tsx";
import "../../src/screens/shipping/carrier-parts.tsx";
import { changedOnly } from "../../src/screens/shipping/shipping.ts";
import { refusal, renderScreen } from "../support/screen.tsx";

const as = {
  permissions: [
    "shipping.*",
    "currencies.list",
    "tax.list",
    "forms.list",
    "media.list",
    "customer_groups.list",
  ],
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
  assert.equal(row.getByRole("switch", { name: /: On$/ }).getAttribute("aria-checked"), "false");
  const post = within(screen.getByRole("row", { name: /Standard post/ }));
  assert.ok(post.getByText("Depends on the basket"));
  assert.equal(post.getByRole("link").getAttribute("href"), "/commerce/shipping/methods/mth_post");
});

test("a method's lowest fees stand side by side, and why nobody is offered it is said", async () => {
  const plain = {
    id: "mth_bike",
    key: "bike",
    title: "Bike",
    deliveryType: "HOME_DELIVERY",
    enabled: true,
    sortOrder: 0,
    chargesRate: true,
    pricedBy: "rates",
    zoneCount: 2,
    priceFrom: [
      { amountMinor: 900, currencyCode: "EUR" },
      { amountMinor: 45_000, currencyCode: "IRT" },
    ],
    notOfferedReason: "not_allowed",
  };
  renderScreen(hub, {
    ...as,
    answer: ({ method, path }) =>
      method === "GET" && path === "/admin/shipping/methods"
        ? {
            ok: true,
            status: 200,
            body: {
              methods: [plain, { ...plain, id: "b", title: "Van", notOfferedReason: "a_new_one" }],
              total: 2,
              page: 1,
              pageSize: 20,
            },
          }
        : undefined,
  });
  const row = within(await screen.findByRole("row", { name: /Bike/ }));
  assert.ok(row.getByText(/^from .*9.*from .*45,000/));
  assert.ok(row.getByText("in 2 zones"));
  assert.ok(row.getByText("Not among the allowed methods"));
  // A reason the panel does not know is still a reason.
  assert.ok(within(screen.getByRole("row", { name: /Van/ })).getByText("Not offered"));
});

test("a method is switched off from its row at once, and its toast switches it back", async () => {
  const { sent } = renderScreen(hub, as);
  const row = within(await screen.findByRole("row", { name: /Standard post/ }));
  fireEvent.click(row.getByRole("switch", { name: /: On$/ }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.ok(screen.queryByRole("alertdialog") === null);
  assert.equal(call(writes(sent)[0]!), "PATCH /admin/shipping/methods/mth_post");
  assert.deepEqual(writes(sent)[0]!.body, { enabled: false });
  assert.ok(await screen.findByText("Method switched off", { exact: true }));
  fireEvent.click(await screen.findByRole("button", { name: "Undo" }));
  await waitFor(() => assert.equal(writes(sent).length, 2));
  assert.deepEqual(writes(sent)[1]!.body, { enabled: true });
});

test("a method that is off is switched on from its row", async () => {
  const { sent } = renderScreen(hub, as);
  const row = within(await screen.findByRole("row", { name: /Digital gift card/ }));
  fireEvent.click(row.getByRole("switch", { name: /: On$/ }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "PATCH /admin/shipping/methods/mth_digital");
  assert.deepEqual(writes(sent)[0]!.body, { enabled: true });
  assert.ok(await screen.findByText("Method switched on", { exact: true }));
});

test("a method that is off is switched on from its own page, at once", async () => {
  const { sent } = renderScreen(
    <ShippingScreen view="method" params={{ id: "mth_digital" }} />,
    as,
  );
  await screen.findByRole("heading", { level: 1, name: "Digital gift card" });
  const menu = screen
    .getAllByRole("button", { name: /^Actions/ })
    .find((one) => one.getAttribute("aria-haspopup"))!;
  fireEvent.keyDown(menu, { key: "Enter" });
  assert.equal(screen.queryByRole("menuitem", { name: "Switch off" }), null);
  fireEvent.click(await screen.findByRole("menuitem", { name: "Switch on" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "PATCH /admin/shipping/methods/mth_digital");
  assert.deepEqual(writes(sent)[0]!.body, { enabled: true });
  assert.ok(await screen.findByRole("button", { name: "Undo" }));
});

test("a new method is added from the foot of the list", async () => {
  renderScreen(hub, as);
  await screen.findByRole("row", { name: /Standard post/ });
  const added = screen.getAllByRole("link", { name: "New method" });
  assert.ok(added.every((one) => one.getAttribute("href") === "/commerce/shipping/methods/new"));
  // After the table, not beside its heading.
  const table = screen.getByRole("table");
  const foot = added.at(-1)!;
  assert.ok(table.compareDocumentPosition(foot) & table.DOCUMENT_POSITION_FOLLOWING);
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

test("a rate's currency is named in the reader's language, with its code", async () => {
  renderScreen(hub, as);
  await tab("Rates");
  fireEvent.click(await screen.findByRole("button", { name: "New rate" }));
  const dialog = await screen.findByRole("dialog");
  const select = (await within(dialog).findByLabelText(/^Currency/)) as HTMLSelectElement;
  // The server calls it "US dollar"; the reader's runtime names it.
  await waitFor(() =>
    assert.ok(
      [...select.options].some(({ value, text }) => value === "USD" && text === "US Dollar (USD)"),
    ),
  );
});

test("a tax class the server shipped is named in the reader's words, one renamed by its own name", async () => {
  renderScreen(<ShippingScreen view="methodForm" editing params={{ id: "mth_post" }} />, {
    ...as,
    locale: "fa",
    answer: ({ method, path }) =>
      method === "GET" && path === "/admin/tax/classes"
        ? {
            ok: true,
            status: 200,
            body: {
              classes: [
                {
                  id: "cls_zero",
                  key: "zero",
                  name: "Zero-rated",
                  kind: "ZERO",
                  isDefault: false,
                  isActive: true,
                  sortOrder: 0,
                },
                {
                  id: "cls_std",
                  key: "standard",
                  name: "Our own rate",
                  kind: "STANDARD",
                  isDefault: true,
                  isActive: true,
                  sortOrder: 1,
                },
              ],
              total: 2,
              page: 1,
              pageSize: 100,
            },
          }
        : null,
  });
  const select = (await screen.findByLabelText(/^کلاس مالیاتی هزینه/)) as HTMLSelectElement;
  await waitFor(() => {
    const named = Object.fromEntries([...select.options].map(({ value, text }) => [value, text]));
    assert.equal(named.zero, "نرخ صفر");
    assert.equal(named.standard, "Our own rate");
  });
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
  fireEvent.click(dialog.getByRole("button", { name: "Delete slot" }));
  const refused = within(await screen.findByRole("dialog"));
  assert.ok(await refused.findByText("A delivery is still booked in this slot."));
  fireEvent.click(refused.getByRole("button", { name: "Switch off" }));
  await waitFor(() => assert.equal(writes(sent).length, 2));
  assert.deepEqual(writes(sent).map(call), [
    "DELETE /admin/shipping/slots/slt_afternoon",
    "PATCH /admin/shipping/slots/slt_afternoon",
  ]);
  assert.deepEqual(writes(sent)[1]!.body, { enabled: false });
});

test("a rule is named by what it does and says it in a line, and the form explains each type", async () => {
  const { unmount } = renderScreen(post, as);
  assert.ok(await screen.findByText("Tiers by weight"));
  assert.ok(screen.getByText("Price"));
  assert.ok(await screen.findByText(/^By weight: up to 2 kg: .+; above that: .+/));
  unmount();
  renderScreen(<ShippingScreen view="methodForm" />, as);
  assert.ok((await screen.findAllByText("Free from an amount up")).length > 0);
  assert.ok(screen.getByText("From this order value up, the fee of the rules above becomes zero."));
  assert.ok(screen.queryByText("thresholdMinor") === null);
});

test("a rule is added from a list, filled in its own words and sent in the server's units", async () => {
  const { sent } = renderScreen(
    <ShippingScreen view="methodForm" editing params={{ id: "mth_post" }} />,
    as,
  );
  const which = await screen.findByLabelText(/^New rule/);
  fireEvent.change(which, { target: { value: "free_over_threshold" } });
  fireEvent.click(screen.getByRole("button", { name: "Add rule" }));
  const threshold = await screen.findByLabelText(/^Free from/);
  fireEvent.change(threshold, { target: { value: "3000000" } });
  assert.ok(await screen.findByText(/^Free for orders of .+ or more$/));
  // The fee is zeroed only for what comes above it, so it goes first.
  fireEvent.click(screen.getByRole("button", { name: "Move rule 2 up" }));
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "PATCH /admin/shipping/methods/mth_post");
  assert.deepEqual(writes(sent)[0]!.body, {
    rules: [
      { type: "free_over_threshold", config: { thresholdMinor: 3_000_000, currency: "IRT" } },
      {
        type: "tiered_by_weight",
        config: { tiers: [{ upToGrams: 2000, amountMinor: 70_000 }, { amountMinor: 120_000 }] },
      },
    ],
  });
});

test("a destination is read by the names of its places", async () => {
  renderScreen(courier, as);
  assert.ok(await screen.findByText("Only for delivery to Iran or Tehran"));
});

test("a destination names its countries in the reader's language, not the server's", async () => {
  // The server names every country in English; a Persian page says «ایران».
  renderScreen(courier, { ...as, locale: "fa" });
  assert.ok(await screen.findByText(/ایران/));
  assert.equal(screen.queryByText(/\bIran\b/), null);
});

test("a zone's countries are named in the reader's language, not the server's", async () => {
  renderScreen(<ShippingScreen view="zoneForm" editing params={{ id: "zon_country" }} />, {
    ...as,
    locale: "fa",
  });
  assert.ok(await screen.findByText("ایران", { selector: "span" }));
  assert.equal(screen.queryByText("Iran", { selector: "span" }), null);
});

test("an amount is typed in its currency's main unit, and a rule's own currency is kept", async () => {
  const { sent } = renderScreen(
    <ShippingScreen view="methodForm" editing params={{ id: "mth_courier" }} />,
    as,
  );
  const fee = (await screen.findByLabelText(/^Fee/)) as HTMLInputElement;
  assert.equal(fee.value.replace(/[^0-9.]/g, ""), "12.5");
  assert.ok((await screen.findAllByText("Tehran")).length > 0);
  fireEvent.change(fee, { target: { value: "13" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, {
    rules: [
      { type: "destination", config: { countries: ["IR"], regions: ["IR-23"] } },
      { type: "flat", config: { amountMinor: 1300, currency: "EUR" } },
    ],
  });
});

test("a new amount is written in the shop's currency, and says so", async () => {
  const { sent } = renderScreen(
    <ShippingScreen view="methodForm" editing params={{ id: "mth_post" }} />,
    as,
  );
  fireEvent.change(await screen.findByLabelText(/^New rule/), { target: { value: "flat" } });
  fireEvent.click(screen.getByRole("button", { name: "Add rule" }));
  fireEvent.change(await screen.findByLabelText(/^Fee(?!,)/), { target: { value: "85000" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const { rules } = writes(sent)[0]!.body as { rules: unknown[] };
  assert.deepEqual(rules[1], { type: "flat", config: { amountMinor: 85_000, currency: "IRT" } });
});

test("without the shop's currency no amount can be typed, and the form says why", async () => {
  renderScreen(<ShippingScreen view="methodForm" editing params={{ id: "mth_post" }} />, {
    ...as,
    answer: ({ method, path }) =>
      method === "GET" && path.startsWith("/admin/currencies")
        ? refusal(403, "FORBIDDEN", "You may not read currencies.")
        : null,
  });
  fireEvent.change(await screen.findByLabelText(/^New rule/), { target: { value: "flat" } });
  fireEvent.click(screen.getByRole("button", { name: "Add rule" }));
  // Every amount says it, the bands' fees too.
  assert.ok((await screen.findAllByText(/^The shop’s main currency could not be read/)).length > 1);
});

test("a zone's countries are shown by their names", async () => {
  renderScreen(<ShippingScreen view="zoneForm" editing params={{ id: "zon_country" }} />, as);
  assert.ok(await screen.findByText("Iran", { selector: "span" }));
});

test("a rule left unfinished says what it needs, and nothing is sent", async () => {
  const { sent } = renderScreen(
    <ShippingScreen view="methodForm" editing params={{ id: "mth_post" }} />,
    as,
  );
  fireEvent.change(await screen.findByLabelText(/^New rule/), { target: { value: "flat" } });
  fireEvent.click(screen.getByRole("button", { name: "Add rule" }));
  assert.ok(await screen.findByText("Not finished yet."));
  fireEvent.submit(document.querySelector("form")!);
  assert.ok(await screen.findByText("Fill in “Fee”."));
  assert.equal(writes(sent).length, 0);
});

test("a weight band is typed in kilograms and kept in grams", async () => {
  const { sent } = renderScreen(
    <ShippingScreen view="methodForm" editing params={{ id: "mth_post" }} />,
    as,
  );
  const top = (await screen.findByRole("textbox", {
    name: "Weight up to, row 1",
  })) as HTMLInputElement;
  // Enabled once the shop's currency is read, which the fees are written in.
  await waitFor(() => assert.equal(top.disabled, false));
  assert.equal(top.value.replace(/[^0-9.]/g, ""), "2");
  fireEvent.change(top, { target: { value: "2.5" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, {
    rules: [
      {
        type: "tiered_by_weight",
        config: { tiers: [{ upToGrams: 2500, amountMinor: 70_000 }, { amountMinor: 120_000 }] },
      },
    ],
  });
});

test("a carrier's settings keep their kind, and a yes is sent as a yes", async () => {
  const { sent } = renderScreen(
    <ShippingScreen view="carrierForm" editing params={{ id: "car_sample" }} />,
    as,
  );
  const sandbox = await screen.findByRole("switch", { name: "Value, row 2" });
  assert.equal(sandbox.getAttribute("aria-checked"), "true");
  fireEvent.click(sandbox);
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { settings: { region: "north", sandbox: false } });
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
  // A saved edit goes back to the record it changed.
  await waitFor(() => assert.deepEqual(pushed, ["/commerce/shipping/methods/mth_post"]));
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
  // Its provider says which secrets it takes, so none is named by hand.
  assert.ok(within(dialog).queryByLabelText(/^Name of a new secret/) === null);
  fireEvent.change(first!, { target: { value: "abc" } });
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "PATCH /admin/shipping/carriers/car_sample");
  assert.deepEqual(writes(sent)[0]!.body, { credentials: { apiKey: "abc" } });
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

test("a slot says the days it is offered on, and one with none is offered every day", async () => {
  renderScreen(courier, as);
  await tab("Calendar and slots");
  const morning = within(await screen.findByRole("row", { name: /Morning/ }));
  assert.ok(morning.getByText("Sat, Sun, Mon, Tue, and Wed"));
  assert.ok(within(screen.getByRole("row", { name: /Afternoon/ })).getByText("Every day"));
});

test("a slot's days are ticked as it has them and sent as ISO weekdays, all of them", async () => {
  const { sent } = renderScreen(courier, as);
  await tab("Calendar and slots");
  await openRowMenu(/Morning/);
  await choose("Edit");
  const dialog = within(await screen.findByRole("dialog"));
  // Seven days are more than a row of boxes holds: they are chosen as chips.
  assert.ok(await dialog.findByRole("button", { name: "Remove Monday" }));
  assert.ok(dialog.queryByRole("button", { name: "Remove Friday" }) === null);
  fireEvent.click(dialog.getByRole("button", { name: "Remove Saturday" }));
  const days = dialog.getByLabelText(/^Days/);
  fireEvent.focus(days);
  fireEvent.change(days, { target: { value: "Fri" } });
  fireEvent.pointerDown(await screen.findByRole("option", { name: "Friday" }));
  fireEvent.submit(document.querySelector("[role=dialog] form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "PATCH /admin/shipping/slots/slt_morning");
  assert.deepEqual((writes(sent)[0]!.body as { weekdays: number[] }).weekdays, [1, 2, 3, 5, 7]);
});

test("the time zone is chosen from the server's list", async () => {
  renderScreen(courier, as);
  await tab("Calendar and slots");
  fireEvent.click(await screen.findByRole("button", { name: "Edit days" }));
  const dialog = within(await screen.findByRole("dialog"));
  const zone = (await dialog.findByLabelText(/time zone/)) as HTMLSelectElement;
  assert.equal(zone.tagName, "SELECT");
  assert.equal(zone.value, "Asia/Tehran");
  assert.ok([...zone.options].some(({ value }) => value === "Europe/Berlin"));
});

test("without the server's lists, a zone is typed and the rules are kept as they are", async () => {
  const unread = {
    ...as,
    answer: ({ path }: RequestSpec) =>
      path === "/admin/shipping/descriptors" ? refusal(503, "UNAVAILABLE", "Not now.") : null,
  };
  const { unmount } = renderScreen(courier, unread);
  await tab("Calendar and slots");
  fireEvent.click(await screen.findByRole("button", { name: "Edit days" }));
  const dialog = within(await screen.findByRole("dialog"));
  const zone = (await dialog.findByLabelText(/time zone/)) as HTMLInputElement;
  assert.equal(zone.tagName, "INPUT");
  unmount();
  const { sent } = renderScreen(
    <ShippingScreen view="methodForm" editing params={{ id: "mth_post" }} />,
    unread,
  );
  assert.ok((await screen.findAllByText(/^The kinds of rule could not be read/)).length > 0);
  assert.ok(screen.queryByLabelText(/^New rule/) === null);
  // A core rule whose description is not read is not taken for an add-on's.
  assert.ok(screen.getAllByText("Its details could not be read; it is kept as it is.").length > 0);
  assert.ok(screen.queryByText(/^Set by an add-on/) === null);
  fireEvent.change(screen.getByLabelText(/^Title/), { target: { value: "Post" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { title: "Post" });
});

test("a rule a module adds is drawn from what it declares, and said in a line", async () => {
  const { sent } = renderScreen(
    <ShippingScreen view="methodForm" editing params={{ id: "mth_post" }} />,
    as,
  );
  fireEvent.change(await screen.findByLabelText(/^New rule/), {
    target: { value: "pallet_surcharge" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Add rule" }));
  assert.ok((await screen.findAllByText("Pallet surcharge")).length > 0);
  assert.ok(screen.getByText("Add-on"));
  fireEvent.change(await screen.findByLabelText(/^Fee per pallet/), { target: { value: "900" } });
  fireEvent.change(screen.getByLabelText(/^Pallets/), { target: { value: "2" } });
  fireEvent.click(screen.getByRole("switch", { name: /^Tail lift/ }));
  assert.ok(
    await screen.findByText(/^Pallet surcharge: Fee per pallet .+, Pallets 2, and Tail lift Yes$/),
  );
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const { rules } = writes(sent)[0]!.body as { rules: unknown[] };
  assert.deepEqual(rules[1], {
    type: "pallet_surcharge",
    config: { amountMinor: 900, pallets: 2, lift: true },
  });
});

test("a fee the rule names its currency for does not say it is read in the order's", async () => {
  renderScreen(<ShippingScreen view="methodForm" editing params={{ id: "mth_post" }} />, as);
  fireEvent.change(await screen.findByLabelText(/^New rule/), { target: { value: "flat" } });
  fireEvent.click(screen.getByRole("button", { name: "Add rule" }));
  await screen.findByLabelText(/^Fee(?!,)/);
  assert.ok(screen.queryByText(/^In the currency of the order being priced/) === null);
});

test("a product kind a module adds is offered by the server's name for it", async () => {
  renderScreen(<ShippingScreen view="methodForm" editing params={{ id: "mth_post" }} />, as);
  fireEvent.change(await screen.findByLabelText(/^New rule/), {
    target: { value: "product_kind" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Add rule" }));
  assert.ok(await screen.findByRole("checkbox", { name: "Event ticket" }));
  assert.ok(screen.getByRole("checkbox", { name: "Digital download" }));
});

test("an amount the server reads in the order's currency says so", async () => {
  renderScreen(<ShippingScreen view="methodForm" editing params={{ id: "mth_post" }} />, as);
  fireEvent.change(await screen.findByLabelText(/^New rule/), {
    target: { value: "pallet_surcharge" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Add rule" }));
  assert.ok(await screen.findByText(/^In the currency of the order being priced/));
});

test("a carrier's declared settings are drawn as their own controls, and held to them", async () => {
  const { sent } = renderScreen(
    <ShippingScreen view="carrierForm" editing params={{ id: "car_parcel" }} />,
    as,
  );
  const level = (await screen.findByLabelText(/^Service level/)) as HTMLSelectElement;
  assert.equal(level.value, "express");
  assert.ok(screen.queryByRole("button", { name: /Add a setting/ }) === null);
  const prefix = screen.getByLabelText(/^Locker prefix/);
  fireEvent.change(prefix, { target: { value: "th" } });
  fireEvent.blur(prefix);
  await waitFor(() => assert.equal(prefix.getAttribute("aria-invalid"), "true"));
  fireEvent.change(prefix, { target: { value: "TH" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "PATCH /admin/shipping/carriers/car_parcel");
  assert.deepEqual(writes(sent)[0]!.body, {
    settings: { serviceLevel: "express", maxParcels: 3, lockerPrefix: "TH" },
  });
});

test("a new carrier is given its provider's settings as soon as the provider is chosen", async () => {
  const { sent } = renderScreen(<ShippingScreen view="carrierForm" />, as);
  const page = within(document.body);
  await screen.findByLabelText(/^Name/);
  fill(page, /^Name/, "Lockers");
  fill(page, /^Key/, "lockers");
  // Before a provider is chosen, a setting is a name and a value.
  assert.ok(await screen.findByRole("button", { name: /Add a setting/ }));
  fireEvent.click(screen.getByRole("button", { name: /Add a setting/ }));
  fill(page, /^Setting, row 1/, "colour");
  const provider = await screen.findByRole("option", { name: "Parcel lockers" });
  // Each is named by the server, a module's too.
  assert.ok(screen.getByRole("option", { name: "Manual" }));
  fireEvent.change(provider.closest("select")!, { target: { value: "parcel_example" } });
  const level = (await screen.findByLabelText(/^Service level/)) as HTMLSelectElement;
  assert.ok(screen.queryByRole("button", { name: /Add a setting/ }) === null);
  fireEvent.change(level, { target: { value: "express" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "POST /admin/shipping/carriers");
  // The row typed before the provider was chosen is not one it takes.
  assert.deepEqual((writes(sent)[0]!.body as { settings: unknown }).settings, {
    serviceLevel: "express",
  });
});

test("a setting a carrier held before its provider declared any is kept, and saving still works", async () => {
  const { sent } = renderScreen(
    <ShippingScreen view="carrierForm" editing params={{ id: "car_lockers_old" }} />,
    as,
  );
  const level = (await screen.findByLabelText(/^Service level/)) as HTMLSelectElement;
  assert.equal(level.value, "standard");
  fireEvent.change(level, { target: { value: "express" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, {
    settings: { serviceLevel: "express", region: "north" },
  });
  assert.ok(document.querySelector('[aria-invalid="true"]') === null);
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

test("a method's page says what hangs on it and the fee after each rule", async () => {
  renderScreen(<ShippingScreen view="method" params={{ id: "mth_post" }} />, as);
  await screen.findByRole("heading", { level: 1, name: "Standard post" });
  assert.ok(await screen.findByText("What hangs on this method"));
  assert.ok(await screen.findByText("0 deliveries"));
  assert.ok(await screen.findByText(/^Fee after this rule: .*70,000/));
  assert.ok(screen.getByText(/^The fees are for a sample parcel: 1 piece, 1 kg/));
});

test("a method with a delivery to come is not deleted, and is switched off instead", async () => {
  const { sent, pushed } = renderScreen(courier, as);
  await screen.findByRole("heading", { level: 1, name: "Store courier" });
  const more = screen
    .getAllByRole("button")
    .find((one) => one.getAttribute("aria-haspopup") === "menu")!;
  fireEvent.keyDown(more, { key: "Enter" });
  await choose("Delete method");
  const dialog = within(await screen.findByRole("alertdialog"));
  fireEvent.change(dialog.getByRole("textbox"), { target: { value: "courier" } });
  fireEvent.click(dialog.getByRole("button", { name: "Delete forever" }));
  const refused = within(await screen.findByRole("dialog"));
  assert.ok(await refused.findByText("A delivery is still booked on this method."));
  fireEvent.click(refused.getByRole("button", { name: "Switch off" }));
  await waitFor(() => assert.equal(writes(sent).length, 2));
  assert.equal(call(writes(sent)[1]!), "PATCH /admin/shipping/methods/mth_courier");
  assert.deepEqual(writes(sent)[1]!.body, { enabled: false });
  assert.deepEqual(pushed, []);
});

test("a seat that is taken opens the orders waiting on it", async () => {
  const { sent } = renderScreen(courier, {
    permissions: [...as.permissions, "orders.list", "orders.view"],
  });
  await tab("Next days");
  fireEvent.click(
    (await screen.findAllByRole("button", { name: /See the bookings on .*Morning/ }))[0]!,
  );
  const list = within(await screen.findByRole("region", { name: /^Bookings on .*Morning/ }));
  const [order] = await list.findAllByRole("link");
  assert.match(order!.getAttribute("href")!, /^\/commerce\/orders\/.+/);
  const asked = sent.find(({ path }) => path === "/admin/orders/deliveries")!;
  assert.equal(asked.query!.methodId, "mth_courier");
  assert.equal(asked.query!.from, "2026-12-23");
  assert.equal(asked.query!.to, "2026-12-23");
});

test("the seats are only read by one who may not see the orders", async () => {
  renderScreen(courier, as);
  await tab("Next days");
  assert.ok((await screen.findAllByText("8 of 8")).length > 0);
  assert.equal(screen.queryAllByRole("button", { name: /See the bookings/ }).length, 0);
});

test("the server's word on one rule stands in that rule", async () => {
  renderScreen(<ShippingScreen view="methodForm" editing params={{ id: "mth_courier" }} />, {
    ...as,
    answer: ({ method }) =>
      method === "PATCH"
        ? refuse(
            422,
            "VALIDATION_ERROR",
            "shipping.rules_invalid",
            "One or more shipping rules are invalid.",
            {
              fields: { rules: "Rule 2 (“flat”): amountMinor is required." },
              fieldParams: { rules: { index: 1, type: "flat", field: "amountMinor" } },
            },
          )
        : undefined,
  });
  const title = await screen.findByLabelText(/^Title/);
  await screen.findByRole("button", { name: "Move rule 2 up" });
  fireEvent.change(title, { target: { value: "Courier" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() =>
    assert.ok(
      within(document.querySelector<HTMLElement>('[data-rule="1"]')!).getByText(
        /^Rule 2 .*is required/,
      ),
    ),
  );
  assert.ok(
    within(document.querySelector<HTMLElement>('[data-rule="0"]')!).queryByText(/is required/) ===
      null,
  );
});

test("a rule's amounts are moved to another currency as they read", async () => {
  const { sent } = renderScreen(
    <ShippingScreen view="methodForm" editing params={{ id: "mth_courier" }} />,
    as,
  );
  const currency = (await screen.findByLabelText(
    /^Currency of this rule’s amounts/,
  )) as HTMLSelectElement;
  await waitFor(() => assert.equal(currency.value, "EUR"));
  await waitFor(() => assert.ok([...currency.options].some(({ value }) => value === "IRT")));
  fireEvent.change(currency, { target: { value: "IRT" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual((writes(sent)[0]!.body as { rules: unknown[] }).rules[1], {
    type: "flat",
    config: { amountMinor: 13, currency: "IRT" },
  });
});

test("a rule that declares no fields takes its settings as JSON", async () => {
  const { sent } = renderScreen(
    <ShippingScreen view="methodForm" editing params={{ id: "mth_post" }} />,
    as,
  );
  fireEvent.change(await screen.findByLabelText(/^New rule/), { target: { value: "lottery" } });
  fireEvent.click(screen.getByRole("button", { name: "Add rule" }));
  const box = await screen.findByLabelText(/^Settings \(config\)/);
  fireEvent.change(box, { target: { value: '{ "odds": ' } });
  assert.ok(await screen.findByText("This is not a valid JSON object."));
  fireEvent.submit(document.querySelector("form")!);
  assert.equal(writes(sent).length, 0);
  fireEvent.change(box, { target: { value: '{ "odds": 7 }' } });
  assert.equal((box as HTMLTextAreaElement).value, '{ "odds": 7 }');
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual((writes(sent)[0]!.body as { rules: unknown[] }).rules[1], {
    type: "lottery",
    config: { odds: 7 },
  });
});

test("the rates are narrowed to one method by the server", async () => {
  const { sent } = renderScreen(hub, as);
  await tab("Rates");
  await screen.findByRole("row", { name: /Store courier.*Tehran/ });
  const filter = await screen.findByRole("combobox", { name: "Method" });
  await within(filter).findByRole("option", { name: "Standard post" });
  fireEvent.change(filter, { target: { value: "mth_post" } });
  await waitFor(() =>
    assert.ok(
      sent.some(
        ({ path, query }) => path === "/admin/shipping/rates" && query?.methodId === "mth_post",
      ),
    ),
  );
});

test("a wrapping says what it costs in each currency and where it is not offered", async () => {
  const { sent } = renderScreen(hub, as);
  await tab("Gift packaging");
  const row = within(await screen.findByRole("row", { name: /Yalda box/ }));
  assert.ok(row.getByText(/85,000.*2\.50/));
  assert.ok(row.getByText("No USD"));
  await openRowMenu(/Plain paper/);
  await choose("Switch on");
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "PATCH /admin/gift-packaging/gft_plain");
  assert.deepEqual(writes(sent)[0]!.body, { isActive: true });
});

test("a wrapping is priced once in each currency, in its smallest unit", async () => {
  const { sent } = renderScreen(<ShippingScreen view="giftForm" />, as);
  fireEvent.change(await screen.findByLabelText(/^Name/), { target: { value: "Silk" } });
  fireEvent.change(screen.getByLabelText(/^Key/), { target: { value: "silk" } });
  const add = await screen.findByRole("button", { name: "Add a currency" });
  fireEvent.click(add);
  const first = (await screen.findByLabelText("Currency, row 1")) as HTMLSelectElement;
  await waitFor(() => assert.ok([...first.options].some(({ value }) => value === "EUR")));
  fireEvent.change(first, { target: { value: "EUR" } });
  // A row with no price is not a free one.
  fireEvent.submit(document.querySelector("form")!);
  assert.ok(await screen.findByText(/^A row is incomplete/));
  assert.equal(writes(sent).length, 0);
  fireEvent.change(screen.getByLabelText("Price, row 1"), { target: { value: "2.5" } });
  fireEvent.click(add);
  const second = (await screen.findByLabelText("Currency, row 2")) as HTMLSelectElement;
  assert.ok([...second.options].every(({ value }) => value !== "EUR"));
  fireEvent.change(second, { target: { value: "IRT" } });
  fireEvent.change(screen.getByLabelText("Price, row 2"), { target: { value: "0" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "POST /admin/gift-packaging/");
  assert.deepEqual(writes(sent)[0]!.body, {
    name: "Silk",
    key: "silk",
    nameKey: null,
    imageAssetId: null,
    isActive: true,
    prices: [
      { currencyCode: "EUR", amountMinor: 250 },
      { currencyCode: "IRT", amountMinor: 0 },
    ],
  });
});

test("a new zone may be given its key, and one the shop came with is named here", async () => {
  const { sent } = renderScreen(hub, {
    ...as,
    locale: "fa",
    answer: ({ method, path }) =>
      method === "GET" && path === "/admin/shipping/zones"
        ? {
            ok: true,
            status: 200,
            body: {
              zones: [
                {
                  id: "z1",
                  key: "home_country",
                  name: "Home country",
                  countryCodes: ["IR"],
                  matchesUnion: false,
                  matchable: true,
                  sortOrder: 0,
                },
                {
                  id: "z2",
                  key: "european_union",
                  name: "Our Europe",
                  countryCodes: [],
                  matchesUnion: true,
                  matchable: true,
                  sortOrder: 1,
                },
              ],
              total: 2,
              page: 1,
              pageSize: 20,
            },
          }
        : undefined,
  });
  await tab("منطقه‌ها");
  assert.ok(await screen.findByRole("row", { name: /داخل کشور/ }));
  // Renamed by the shop, so called what the shop calls it.
  assert.ok(screen.getByRole("row", { name: /Our Europe/ }));
  assert.equal(writes(sent).length, 0);
});
