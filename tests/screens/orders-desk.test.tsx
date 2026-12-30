/**
 * The order desk: a draft is written from the version it was read with, and a
 * placed order changes only where the server still lets it.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import { createScreenFixtures } from "../../src/lib/api/fixtures/screens.ts";
import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { OrdersScreen } from "../../src/screens/orders/OrdersScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const as = {
  permissions: ["orders.*", "order_desk.*", "shipping.*", "tax.*"],
  capabilities: ["order_discounts:manage"],
};
/** Writes orders, and may not set a price of their own. */
const cataloguePrices = { ...as, capabilities: [] };
const draft = <OrdersScreen view="draft" params={{ id: "ord_draft" }} />;
const fresh = <OrdersScreen view="newDraft" />;
const edit = (id: string) => <OrdersScreen view="edit" params={{ id }} />;

const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");
const call = ({ method, path }: RequestSpec) => `${method} ${path}`;
const reads = (sent: readonly RequestSpec[], path: string) =>
  sent.filter((one) => one.method === "GET" && one.path === path).length;

const press = async (name: string) => fireEvent.click(await screen.findByRole("button", { name }));
const submit = (dialog: HTMLElement) => fireEvent.submit(dialog.querySelector("form")!);
const type = (dialog: HTMLElement, label: RegExp, value: string) =>
  fireEvent.change(within(dialog).getByLabelText(label), { target: { value } });
const tab = async (name: string) => {
  const target = await screen.findByRole("tab", { name });
  fireEvent.mouseDown(target, { button: 0 });
  fireEvent.focus(target);
};
/** One entry of the `⋯` beside a line. */
async function onLine(line: string, entry: string) {
  const menu = await screen.findByRole("button", { name: new RegExp(`^Actions.*${line}`) });
  fireEvent.keyDown(menu, { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: entry }));
}
/** Types into a search box, and takes the result with this name. */
async function find(label: RegExp, words: string, option: RegExp) {
  const box = await screen.findByRole("combobox", { name: label });
  fireEvent.focus(box);
  fireEvent.change(box, { target: { value: words } });
  fireEvent.pointerDown(await screen.findByRole("option", { name: option }));
}

test("a draft shows the server's own totals and which prices were agreed", async () => {
  renderScreen(draft, as);
  assert.ok(await screen.findByRole("heading", { level: 1, name: "Draft for Reza Akbari" }));
  assert.ok(screen.getAllByText(/DRAFT-2041/).length > 0);
  assert.ok(await screen.findByText(/1,300,000/));
  assert.ok(screen.getByText("Agreed on the phone"));
  assert.match((await screen.findByRole("row", { name: /Engraving/ })).textContent!, /Free line/);
});

test("a free line is sent with the version the draft was read with", async () => {
  const { sent } = renderScreen(draft, as);
  await press("Free line");
  const dialog = await screen.findByRole("dialog");
  type(dialog, /^Title/, "Gift box");
  type(dialog, /^Unit price/, "50000");
  type(dialog, /^Kind/, "SERVICE");
  await within(dialog).findByRole("option", { name: "Standard" });
  type(dialog, /^Tax class/, "standard");
  type(dialog, /^Reason/, "Asked for");
  submit(dialog);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const [write] = writes(sent);
  assert.equal(call(write!), "POST /admin/orders/drafts/ord_draft/free-lines");
  assert.equal(write!.ifMatch, "5");
  assert.deepEqual(write!.body, {
    title: "Gift box",
    description: null,
    kind: "SERVICE",
    taxClassKey: "standard",
    reason: "Asked for",
    unitPriceCents: 50_000,
    quantity: 1,
  });
});

test("a draft somebody else changed is read again, and the change is not sent again", async () => {
  const { sent } = renderScreen(draft, {
    ...as,
    answer: ({ method }) =>
      method === "GET"
        ? null
        : {
            ok: false,
            status: 409,
            body: {
              error: { code: "CONFLICT", key: "order_desk.version_stale", message: "Too old." },
            },
          },
  });
  await onLine("Walnut side table", "Agreed price");
  const dialog = await screen.findByRole("dialog");
  const before = reads(sent, "/admin/orders/drafts/ord_draft");
  type(dialog, /^Agreed unit price/, "1100000");
  type(dialog, /^Reason/, "Agreed");
  submit(dialog);
  assert.ok(await within(dialog).findByText(/Somebody else changed this draft/));
  await waitFor(() =>
    assert.ok(reads(sent, "/admin/orders/drafts/ord_draft") > before, "it is read again"),
  );
  assert.equal(writes(sent).length, 1);
  assert.equal(writes(sent)[0]!.ifMatch, "5");
});

test("a change made right after one's own is not told as somebody else's", async () => {
  let reading = true;
  const { sent } = renderScreen(draft, {
    ...as,
    answer: ({ method, path }) => {
      // The draft is slow to be read again: the page still holds the version before the change.
      if (method === "GET" && path === "/admin/orders/drafts/ord_draft" && !reading)
        return refusal(504, "UNAVAILABLE");
      if (method === "GET") return null;
      reading = false;
      return { ok: true, status: 200, body: { order: { id: "ord_draft", version: 6 } } };
    },
  });
  await onLine("Engraving", "Remove line");
  const first = await screen.findByRole("alertdialog");
  fireEvent.click(within(first).getByRole("button", { name: "Remove" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  await waitFor(() => assert.equal(screen.queryByRole("alertdialog"), null));
  await onLine("Engraving", "Remove line");
  const second = await screen.findByRole("alertdialog");
  fireEvent.click(within(second).getByRole("button", { name: "Remove" }));
  await waitFor(() => assert.equal(writes(sent).length, 2));
  assert.deepEqual(
    writes(sent).map(({ ifMatch }) => ifMatch),
    ["5", "6"],
  );
});

test("an empty agreed price goes back to the catalogue's", async () => {
  const { sent } = renderScreen(draft, as);
  await onLine("Walnut side table", "Agreed price");
  const dialog = await screen.findByRole("dialog");
  type(dialog, /^Reason/, "Called off");
  submit(dialog);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "PUT /admin/orders/drafts/ord_draft/lines/line_10/price");
  assert.deepEqual(writes(sent)[0]!.body, { unitPriceCents: null, reason: "Called off" });
});

test("without the right to discount, a draft offers no agreed price and no discount", async () => {
  renderScreen(draft, cataloguePrices);
  const menu = await screen.findByRole("button", { name: /^Actions.*Walnut side table/ });
  fireEvent.keyDown(menu, { key: "Enter" });
  assert.ok(await screen.findByRole("menuitem", { name: "Remove line" }));
  assert.equal(screen.queryByRole("menuitem", { name: "Agreed price" }), null);
  assert.equal(screen.queryByRole("button", { name: "Discount", hidden: true }), null);
});

test("a line that is in no catalogue has no other price to agree on", async () => {
  renderScreen(draft, as);
  const menu = await screen.findByRole("button", { name: /^Actions.*Engraving/ });
  fireEvent.keyDown(menu, { key: "Enter" });
  assert.ok(await screen.findByRole("menuitem", { name: "Remove line" }));
  assert.ok(screen.queryByRole("menuitem", { name: "Agreed price" }) === null);
});

test("a line is taken off a draft after a question", async () => {
  const { sent } = renderScreen(draft, as);
  await onLine("Engraving", "Remove line");
  const dialog = await screen.findByRole("alertdialog");
  assert.equal(writes(sent).length, 0);
  fireEvent.click(within(dialog).getByRole("button", { name: "Remove" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "DELETE /admin/orders/drafts/ord_draft/lines/line_11");
  assert.equal(writes(sent)[0]!.ifMatch, "5");
});

test("a discount is a percentage or an amount, and only the one is sent", async () => {
  const { sent } = renderScreen(draft, as);
  await press("Discount");
  const dialog = await screen.findByRole("dialog");
  fireEvent.click(within(dialog).getByRole("radio", { name: "Percent" }));
  type(dialog, /^Percent/, "5");
  type(dialog, /^Reason/, "Agreed");
  submit(dialog);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { percent: 5, reason: "Agreed" });
});

test("prices are locked, and the next question is about unlocking them", async () => {
  const { sent } = renderScreen(draft, as);
  await press("Lock");
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Lock" }));
  assert.ok(await screen.findByRole("button", { name: "Unlock" }));
  assert.deepEqual(writes(sent)[0]!.body, { priceLocked: true });
});

test("a method with slots asks for one, and offers only those with room", async () => {
  const { sent } = renderScreen(draft, as);
  await tab("Delivery and codes");
  // The address has one too, and comes first.
  fireEvent.click((await screen.findAllByRole("button", { name: "Change" })).at(-1)!);
  let dialog = await screen.findByRole("dialog");
  assert.match(
    (await within(dialog).findByRole("option", { name: /^Store courier/ })).textContent!,
    /140,000/,
  );
  type(dialog, /^Method/, "mth_courier");
  submit(dialog);
  await screen.findByLabelText(/^Delivery slot/);
  dialog = screen.getByRole("dialog");
  assert.equal(within(dialog).getAllByRole("option", { name: /Morning/ }).length, 2);
  type(dialog, /^Delivery slot/, "2026-12-23|slt_morning");
  submit(dialog);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, {
    shippingMethodId: "mth_courier",
    shippingMethodKey: "mth_courier",
    deliveryDate: "2026-12-23",
    deliverySlotId: "slt_morning",
  });
});

test("a draft is finalised with how the customer agreed, and leads to the order", async () => {
  const { sent, pushed } = renderScreen(draft, {
    ...as,
    answer: ({ path }) =>
      path.endsWith("/finalise")
        ? {
            ok: true,
            status: 200,
            body: {
              order: {
                id: "ord_draft",
                orderNumber: "QK-10483",
                status: "pending_payment",
                paymentStatus: "PENDING",
                totalCents: 1_300_000,
                lines: [],
              },
            },
          }
        : null,
  });
  await press("Finalise");
  const dialog = await screen.findByRole("dialog");
  assert.match(dialog.textContent!, /1,300,000/);
  type(dialog, /^How they agreed/, "in_person");
  type(dialog, /^Terms version/, "3");
  submit(dialog);
  await waitFor(() => assert.deepEqual(pushed, ["/commerce/orders/ord_draft"]));
  assert.deepEqual(writes(sent)[0]!.body, { consent: { channel: "in_person", docVersion: "3" } });
  assert.equal(writes(sent)[0]!.ifMatch, "5");
  assert.ok(await screen.findByText("Order QK-10483 was made"));
  // What was a draft is not asked for again as one: the server refuses that.
  const after = sent.slice(sent.indexOf(writes(sent)[0]!) + 1);
  assert.ok(
    after.every(
      ({ method, path }) => !(method === "GET" && path.startsWith("/admin/orders/drafts/")),
    ),
  );
});

test("what the server will not finalise stays a draft, and it says why", async () => {
  const { pushed } = renderScreen(draft, as);
  await press("Finalise");
  const dialog = await screen.findByRole("dialog");
  type(dialog, /^How they agreed/, "phone");
  type(dialog, /^Terms version/, "3");
  submit(dialog);
  assert.ok(await within(dialog).findByText("Choose how it is sent first."));
  assert.deepEqual(pushed, []);
});

test("a draft that is given up leads back to the list", async () => {
  const { sent, pushed } = renderScreen(draft, as);
  await press("Give up");
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Give up" }));
  await waitFor(() => assert.deepEqual(pushed, ["/commerce/orders"]));
  assert.deepEqual(writes(sent)[0]!.body, { reason: null });
});

test("a new draft has a customer, a piece and the address from the book", async () => {
  const { sent, pushed } = renderScreen(fresh, as);
  await find(/^Find a customer/, "negar", /Negar Rezaei/);
  const book = await screen.findByLabelText(/^Address from the book/);
  fireEvent.change(book, { target: { value: "adr_1" } });
  await find(/^Find a piece/, "ring", /54/);
  assert.ok(await screen.findByLabelText("Quantity of Silver ring · 54"));
  await press("Open the draft");
  await waitFor(() => assert.equal(pushed.length, 1));
  const [made, address] = writes(sent);
  assert.equal(call(made!), "POST /admin/orders/drafts");
  assert.deepEqual(made!.body, {
    userId: "usr_negar",
    lines: [{ productEntryId: "prd_ring", productUnitId: "unit_ring_54", quantity: 1 }],
  });
  assert.match(call(address!), /^PUT \/admin\/orders\/drafts\/ord_draft_\d+\/address$/);
  assert.equal(address!.ifMatch, "1");
  assert.match(pushed[0]!, /^\/commerce\/orders\/drafts\/ord_draft_\d+$/);
});

test("nothing is sent for nobody, or with nothing on it", async () => {
  const { sent } = renderScreen(fresh, as);
  await press("Open the draft");
  assert.ok(await screen.findByText("Choose a customer, or write the guest’s email."));
  fireEvent.change(screen.getByLabelText(/^Or a guest/), {
    target: { value: "guest@example.test" },
  });
  await press("Open the draft");
  assert.ok(await screen.findByText("Choose at least one piece."));
  assert.equal(writes(sent).length, 0);
});

test("a guest's email that is not one is said before anything is sent", async () => {
  const { sent } = renderScreen(fresh, as);
  fireEvent.change(await screen.findByLabelText(/^Or a guest/), {
    target: { value: "not-an-email" },
  });
  await press("Open the draft");
  assert.ok(await screen.findByText(/^That is not an email address/));
  assert.equal(writes(sent).length, 0);
});

test("a shop that takes no guests says so to the operator, not to a shopper", async () => {
  renderScreen(fresh, {
    ...as,
    answer: ({ method, path }) =>
      method === "POST" && path === "/admin/orders/drafts"
        ? {
            ok: false,
            status: 403,
            body: {
              error: {
                code: "FORBIDDEN",
                key: "checkout.signin_required",
                message: "Please sign in to complete your order.",
              },
            },
          }
        : null,
  });
  fireEvent.change(await screen.findByLabelText(/^Or a guest/), {
    target: { value: "guest@example.test" },
  });
  await find(/^Find a piece/, "lamp", /Brass desk lamp/);
  await screen.findByLabelText("Quantity of Brass desk lamp");
  await press("Open the draft");
  assert.ok(await screen.findByText(/^This shop takes no guest orders/));
  assert.ok(screen.queryByText("Please sign in to complete your order.") === null);
});

test("a draft that got no answer may be opened again, under the same key", async () => {
  let posts = 0;
  const { sent, pushed } = renderScreen(fresh, {
    ...as,
    answer: ({ method, path }) =>
      method === "POST" && path === "/admin/orders/drafts" && (posts += 1) === 1
        ? refusal(504, "UNAVAILABLE")
        : null,
  });
  fireEvent.change(await screen.findByLabelText(/^Or a guest/), {
    target: { value: "guest@example.test" },
  });
  await find(/^Find a piece/, "lamp", /Brass desk lamp/);
  await screen.findByLabelText("Quantity of Brass desk lamp");
  await press("Open the draft");
  assert.ok(await screen.findByText(/it is opened once, however often it is sent/));
  assert.equal(
    screen.getByRole("link", { name: "See the drafts" }).getAttribute("href"),
    "/commerce/orders?f.status=draft",
  );
  assert.equal(writes(sent).length, 1);
  assert.deepEqual(pushed, []);
  await press("Open the draft");
  await waitFor(() => assert.equal(writes(sent).length, 2));
  assert.equal(writes(sent)[1]!.idempotencyKey, writes(sent)[0]!.idempotencyKey);
});

test("somebody who may not write a draft is refused the page", async () => {
  renderScreen(fresh, { ...as, permissions: ["orders.*", "order_desk.view"] });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "New order" }));
  assert.ok(screen.queryByRole("button", { name: "Open the draft" }) === null);
});

test("an order with an invoice keeps its lines, and its address may still be corrected", async () => {
  renderScreen(edit("ord_1"), as);
  assert.ok(await screen.findByText(/The invoice has been issued/));
  assert.ok(screen.queryByRole("button", { name: "Add a line" }) === null);
  assert.ok(screen.queryByRole("button", { name: /^Remove/ }) === null);
  assert.ok(screen.getByRole("button", { name: "Correct the address" }));
});

test("a corrected address is sent whole, with nothing the contract has not", async () => {
  const { sent } = renderScreen(edit("ord_1"), as);
  await press("Correct the address");
  const dialog = await screen.findByRole("dialog");
  type(dialog, /^Postcode/, "1111111111");
  submit(dialog);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "PUT /admin/orders/ord_1/address");
  assert.deepEqual(writes(sent)[0]!.body, {
    address: {
      firstName: "Negar",
      lastName: "Rezaei",
      phone: "+989120000000",
      company: null,
      address1: "12 Example Street",
      address2: null,
      city: "Tehran",
      province: "Tehran",
      zip: "1111111111",
      countryCode: "IR",
      divisionId: "div_1",
      secondPhone: "+982100000023",
      latitude: 35.7,
      longitude: 51.4,
    },
  });
});

test("another town drops the place it was matched to, and a point is typed in either digits", async () => {
  const { sent } = renderScreen(edit("ord_1"), as);
  await press("Correct the address");
  const dialog = await screen.findByRole("dialog");
  type(dialog, /^City/, "Karaj");
  type(dialog, /^Latitude/, "۳۵٫۸۴");
  type(dialog, /^Longitude/, "50.93");
  submit(dialog);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const { address } = writes(sent)[0]!.body as { address: Record<string, unknown> };
  assert.deepEqual(
    [address.city, address.divisionId, address.latitude, address.longitude, address.secondPhone],
    ["Karaj", null, 35.84, 50.93, "+982100000023"],
  );
});

test("a line is removed from a placed order by its own id", async () => {
  const { sent } = renderScreen(edit("ord_2"), as);
  await press("Remove Assembly at home");
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Remove" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "DELETE /admin/orders/ord_2/lines/line_4");
});

test("a piece fills the line it is added as, and the refusal of one that is gone is shown", async () => {
  const { sent } = renderScreen(edit("ord_2"), {
    ...as,
    answer: ({ method }) =>
      method === "POST" ? refusal(409, "CONFLICT", "Somebody else has this piece.") : null,
  });
  await press("Add a line");
  const dialog = await screen.findByRole("dialog");
  await find(/^Find a piece/, "lamp", /Brass desk lamp/);
  await waitFor(() =>
    assert.equal(
      within(dialog).getByLabelText<HTMLInputElement>(/^Title/).value,
      "Brass desk lamp",
    ),
  );
  submit(dialog);
  assert.ok(await within(dialog).findByText("Somebody else has this piece."));
  assert.deepEqual(writes(sent)[0]!.body, {
    productEntryId: "prd_lamp",
    reference: "REF-0912",
    title: "Brass desk lamp",
    kind: "PHYSICAL",
    unitPriceCents: 890_000,
    quantity: 1,
  });
});

test("without the right to discount, a line is added at the catalogue's price", async () => {
  renderScreen(edit("ord_2"), cataloguePrices);
  await press("Add a line");
  const dialog = await screen.findByRole("dialog");
  await find(/^Find a piece/, "lamp", /Brass desk lamp/);
  assert.ok(await within(dialog).findByText(/^The catalogue’s price\./));
});

test("a line that got no answer is sent again under the same key, and added once", async () => {
  let posts = 0;
  const { sent } = renderScreen(edit("ord_2"), {
    ...as,
    answer: ({ method }) =>
      method === "POST" && (posts += 1) === 1 ? refusal(504, "UNAVAILABLE") : null,
  });
  await press("Add a line");
  const dialog = await screen.findByRole("dialog");
  await find(/^Find a piece/, "lamp", /Brass desk lamp/);
  await waitFor(() =>
    assert.equal(
      within(dialog).getByLabelText<HTMLInputElement>(/^Title/).value,
      "Brass desk lamp",
    ),
  );
  submit(dialog);
  assert.ok(await within(dialog).findByText(/it is added once/));
  assert.ok(dialog.querySelector("form"), "the form stays, to be sent again");
  submit(dialog);
  await waitFor(() => assert.equal(writes(sent).length, 2));
  const [first, second] = writes(sent);
  assert.ok(first!.idempotencyKey && first!.idempotencyKey.length >= 16);
  assert.equal(second!.idempotencyKey, first!.idempotencyKey);
  assert.deepEqual(second!.body, first!.body);
});

test("a piece that is sold is shown and cannot be taken", async () => {
  renderScreen(fresh, as);
  const box = await screen.findByRole("combobox", { name: /^Find a piece/ });
  fireEvent.focus(box);
  fireEvent.change(box, { target: { value: "clock" } });
  const option = await screen.findByRole("option", { name: /Brass wall clock/ });
  assert.match(option.textContent!, /Sold/);
  assert.equal(option.getAttribute("aria-disabled"), "true");
});

test("a line leads to the product it was sold from, and a free one to nothing", async () => {
  renderScreen(draft, as);
  const link = await screen.findByRole("link", { name: /Walnut side table/ });
  assert.match(link.getAttribute("href")!, /^\/commerce\/inventory\/products\/./);
  assert.ok(screen.queryByRole("link", { name: /Engraving/ }) === null);
});

test("a closed order says it has to be reopened first", async () => {
  renderScreen(edit("ord_4"), as);
  assert.ok((await screen.findAllByText(/It has to be reopened/)).length > 0);
  assert.ok(screen.queryByRole("button", { name: "Correct the address" }) === null);
});

test("the draft is in Persian where the panel is", async () => {
  renderScreen(draft, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "پیش‌نویس برای Reza Akbari" }));
  assert.ok(await screen.findByRole("button", { name: "نهایی کردن" }));
});

test("what is wrong with a draft is said in the server's words, and it is not offered to finalise", async () => {
  const real = createScreenFixtures();
  renderScreen(draft, {
    ...as,
    answer: (spec) => {
      if (spec.method !== "GET" || spec.path !== "/admin/orders/drafts/ord_draft") return null;
      const answer = real(spec, "en")!;
      return {
        ...answer,
        body: {
          ...(answer.body as object),
          problems: [
            { key: "order_desk.piece_taken", fields: [], message: "REF-1048 is no longer free." },
          ],
          couponsDropped: [{ code: "SUMMER", reason: "This code has expired." }],
        },
      };
    },
  });
  assert.ok(await screen.findByText("REF-1048 is no longer free."));
  assert.ok(screen.getByText(/Code SUMMER was dropped: This code has expired\./));
  assert.equal(screen.queryByRole("button", { name: "Finalise" }), null);
});
