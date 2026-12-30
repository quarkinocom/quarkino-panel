/**
 * Inventory: what a movement, a count and a close send, what each refusal does,
 * and that a movement sent again is the same attempt.
 */
import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import { refuse } from "../../src/lib/api/fixtures/screen-answers.ts";
import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { InventoryScreen } from "../../src/screens/inventory/InventoryScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

beforeEach(() => window.localStorage.clear());

const as = { permissions: ["inventory.*", "stocktake.*", "content.*.*", "media.*"] };
const stock = <InventoryScreen view="stock" />;
const shirt = <InventoryScreen view="units" params={{ entryId: "ent_shirt" }} />;
const backRoom = <InventoryScreen view="stocktake" params={{ id: "stk_back" }} />;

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

/** Fills the movement form in and reads it back. */
async function reviewMovement(reason: string, amount: string) {
  await openRowMenu(/TS-BLK-S/);
  await choose("Record stock");
  const dialog = within(await screen.findByRole("dialog"));
  await dialog.findByLabelText(/^Reason/);
  fill(dialog, /^Reason/, reason);
  fill(dialog, /^How many/, amount);
  fireEvent.click(dialog.getByRole("button", { name: "Review" }));
  return within(await screen.findByRole("alertdialog"));
}

test("the list draws each unit with its product, the emptiest as the server sorts them", async () => {
  renderScreen(stock, as);
  const row = await screen.findByRole("row", { name: /TS-BLK-M/ });
  assert.ok(within(row).getByText("Sold out"));
  assert.equal(
    within(row).getByRole("link").getAttribute("href"),
    "/commerce/inventory/products/ent_shirt",
  );
  assert.ok(screen.getByText("Product not available"));
  assert.ok(screen.queryByText("TS-BLK-XL") === null);
});

test("a delivery is read back with its amount, unit and place, and sent once", async () => {
  const { sent } = renderScreen(stock, as);
  const check = await reviewMovement("delivery", "12");
  assert.ok(check.getByText("Add 12 to the stock?"));
  assert.ok(check.getByText("Cotton T-shirt • S • black"));
  assert.ok(check.getByText("Main warehouse (default)"));
  assert.equal(writes(sent).length, 0);

  const record = check.getByRole("button", { name: "Record stock" });
  fireEvent.click(record);
  fireEvent.click(record);
  assert.ok(await screen.findByText("Recorded. There are now 14 in stock."));
  assert.equal(writes(sent).length, 1);
  assert.equal(call(writes(sent)[0]!), "POST /admin/inventory/units/unit_s/movements");
  assert.deepEqual(writes(sent)[0]!.body, {
    reasonKey: "delivery",
    quantity: 12,
    stockLocationId: "loc_main",
  });
});

test("a reason that takes stock out sends the amount below zero, and a refusal can be put right", async () => {
  const { sent } = renderScreen(stock, as);
  const check = await reviewMovement("damaged", "9");
  assert.ok(check.getByText("Take 9 out of the stock?"));
  fireEvent.click(check.getByRole("button", { name: "Record stock" }));
  assert.ok(await screen.findByText("The unit does not have that many."));
  assert.deepEqual(writes(sent)[0]!.body, {
    reasonKey: "damaged",
    quantity: -9,
    stockLocationId: "loc_main",
  });

  fireEvent.click(check.getByRole("button", { name: "Cancel" }));
  const dialog = within(await screen.findByRole("dialog"));
  fill(dialog, /^How many/, "1");
  fireEvent.click(dialog.getByRole("button", { name: "Review" }));
  const again = within(await screen.findByRole("alertdialog"));
  fireEvent.click(again.getByRole("button", { name: "Record stock" }));
  await waitFor(() => assert.equal(writes(sent).length, 2));
  assert.deepEqual(writes(sent)[1]!.body, {
    reasonKey: "damaged",
    quantity: -1,
    stockLocationId: "loc_main",
  });
});

test("a movement with no answer may be sent again, under the same key", async () => {
  let posts = 0;
  const { sent } = renderScreen(stock, {
    ...as,
    answer: ({ method }) =>
      method === "POST" && (posts += 1) === 1 ? refusal(502, "BAD_GATEWAY", "No answer.") : null,
  });
  const check = await reviewMovement("delivery", "12");
  fireEvent.click(check.getByRole("button", { name: "Record stock" }));
  assert.ok(await screen.findByText(/it is recorded once, however often it is sent/));
  const record = check.getByRole("button", { name: "Record stock" }) as HTMLButtonElement;
  assert.equal(record.disabled, false);
  fireEvent.click(record);
  assert.ok(await screen.findByText("Recorded. There are now 14 in stock."));
  const [first, second] = writes(sent);
  assert.equal(writes(sent).length, 2);
  assert.ok(first!.idempotencyKey && first!.idempotencyKey.length >= 16);
  assert.equal(second!.idempotencyKey, first!.idempotencyKey);
});

test("a new movement is another attempt, with a key of its own", async () => {
  const { sent } = renderScreen(stock, as);
  const check = await reviewMovement("delivery", "12");
  fireEvent.click(check.getByRole("button", { name: "Record stock" }));
  assert.ok(await screen.findByText("Recorded. There are now 14 in stock."));
  const again = await reviewMovement("delivery", "12");
  fireEvent.click(again.getByRole("button", { name: "Record stock" }));
  await waitFor(() => assert.equal(writes(sent).length, 2));
  assert.notEqual(writes(sent)[1]!.idempotencyKey, writes(sent)[0]!.idempotencyKey);
});

test("a correction asks which way it goes, and the server's own reasons are not offered", async () => {
  const { sent } = renderScreen(stock, as);
  await openRowMenu(/TS-BLK-S/);
  await choose("Record stock");
  const dialog = within(await screen.findByRole("dialog"));
  const reason = await dialog.findByLabelText(/^Reason/);
  assert.ok(within(reason).queryByRole("option", { name: /^Sale/ }) === null);
  assert.ok(dialog.queryByLabelText(/^Way/) === null);
  // Nor are the ones a document writes: a transfer, a count, the first balance.
  assert.ok(within(reason).queryByRole("option", { name: /^(Transfer|Opening|Reconc)/ }) === null);
  fill(dialog, /^Reason/, "correction");
  fill(dialog, /^How many/, "1");
  fireEvent.click(dialog.getByRole("button", { name: "Review" }));
  assert.ok(await dialog.findByText("Fill this in."));
  fill(dialog, /^Way/, "out");
  fireEvent.click(dialog.getByRole("button", { name: "Review" }));
  assert.ok(await screen.findByText("Take 1 out of the stock?"));
  assert.equal(writes(sent).length, 0);
});

test("a stop above the warning is refused in the dialog, and an empty one is cleared", async () => {
  const { sent } = renderScreen(stock, as);
  await openRowMenu(/TS-BLK-S/);
  await choose("Thresholds");
  const dialog = within(await screen.findByRole("dialog"));
  fill(dialog, /^Stop selling/, "6");
  fireEvent.click(dialog.getByRole("button", { name: "Save" }));
  assert.ok(await screen.findByText("The stop cannot be above the warning."));
  fill(dialog, /^Stop selling/, "");
  fill(dialog, /^At most per order/, "3");
  fireEvent.click(dialog.getByRole("button", { name: "Save" }));
  await waitFor(() => assert.equal(writes(sent).length, 2));
  assert.deepEqual(writes(sent)[1]!.body, {
    lowStockThreshold: 5,
    stopSellThreshold: null,
    maxPerOrder: 3,
  });
});

/** Opens the move of one unit's stock and fills it in, once what each location holds is read. */
async function fillTransfer(to: string, amount: string) {
  await openRowMenu(/TS-BLK-S/);
  await choose("Move between locations");
  const dialog = within(await screen.findByRole("dialog"));
  await dialog.findByLabelText(/^From/);
  fill(dialog, /^To/, to);
  fill(dialog, /^How many/, amount);
  return dialog;
}
const optionsIn = (select: HTMLElement) =>
  [...(select as HTMLSelectElement).options].map(({ textContent }) => textContent);
const isPlaces = ({ method, path }: RequestSpec) =>
  method === "GET" && path === "/admin/inventory/units/unit_s/locations";
const placesAre = (locations: unknown[]) => (spec: RequestSpec) =>
  isPlaces(spec) ? { ok: true, status: 200, body: { productUnitId: "unit_s", locations } } : null;

test("stock is moved between two locations of one unit, and the total is said to stay", async () => {
  const { sent } = renderScreen(stock, as);
  const dialog = await fillTransfer("loc_shop", "2");
  // Only one that holds some can give, and it is not among the ones that take.
  assert.deepEqual(optionsIn(dialog.getByLabelText(/^From/)), ["Main warehouse (default) · 2"]);
  assert.deepEqual(optionsIn(dialog.getByLabelText(/^To/)), ["Shop floor · 0"]);
  assert.ok(dialog.getByText("2 at most"));
  fireEvent.click(dialog.getByRole("button", { name: "Move it" }));
  assert.ok(await screen.findByText("2 moved; the total is still 2"));
  assert.equal(writes(sent).length, 1);
  assert.equal(call(writes(sent)[0]!), "POST /admin/inventory/transfers");
  assert.deepEqual(writes(sent)[0]!.body, {
    productUnitId: "unit_s",
    fromLocationId: "loc_main",
    toLocationId: "loc_shop",
    quantity: 2,
  });
});

test("more than the location holds is said on the box, and nothing is sent", async () => {
  const { sent } = renderScreen(stock, as);
  const dialog = await fillTransfer("loc_shop", "5");
  fireEvent.click(dialog.getByRole("button", { name: "Move it" }));
  assert.ok(await screen.findByText("There are only 2 here."));
  assert.equal(writes(sent).length, 0);
});

test("a location retired meanwhile is refused under its field, and they are read again", async () => {
  const { sent } = renderScreen(stock, {
    ...as,
    answer: ({ method }) =>
      method === "POST"
        ? refuse(
            409,
            "CONFLICT",
            "inventory.location_retired",
            "That location is no longer used. Choose another.",
          )
        : null,
  });
  const dialog = await fillTransfer("loc_shop", "1");
  const before = sent.filter(isPlaces).length;
  fireEvent.click(dialog.getByRole("button", { name: "Move it" }));
  assert.ok(await screen.findByText("That location is no longer used. Choose another."));
  assert.equal((dialog.getByLabelText(/^To/) as HTMLSelectElement).value, "");
  await waitFor(() => assert.ok(sent.filter(isPlaces).length > before, "read again"));
});

test("with no location, or only one, there is nowhere to move stock and nothing is sent", async () => {
  const main = { id: "loc_main", key: "main", name: "Main", isDefault: true, retiredAt: null };
  for (const [locations, said] of [
    [[], /There are no stock locations yet/],
    [[{ ...main, quantity: 2 }], /There is only one stock location/],
  ] as const) {
    const { sent, unmount } = renderScreen(stock, { ...as, answer: placesAre([...locations]) });
    await openRowMenu(/TS-BLK-S/);
    await choose("Move between locations");
    const dialog = within(await screen.findByRole("dialog"));
    assert.ok(await dialog.findByText(said));
    assert.ok(dialog.queryByLabelText(/^From/) === null);
    assert.equal(
      dialog.queryByRole("button", { name: "Add a location" }) !== null,
      locations.length === 1,
    );
    assert.equal(writes(sent).length, 0);
    unmount();
  }
});

test("locations that cannot be read are said so", async () => {
  renderScreen(stock, {
    ...as,
    answer: (spec) => (isPlaces(spec) ? refusal(503, "UNAVAILABLE", "Stock is down.") : null),
  });
  await openRowMenu(/TS-BLK-S/);
  await choose("Move between locations");
  const dialog = within(await screen.findByRole("dialog"));
  assert.ok(await dialog.findByText("Stock is down."));
});

test("a move with no answer may be sent again under its key, and a new one gets its own", async () => {
  let posts = 0;
  const { sent } = renderScreen(stock, {
    ...as,
    answer: ({ method }) =>
      method === "POST" && (posts += 1) === 1 ? refusal(502, "BAD_GATEWAY", "No answer.") : null,
  });
  const dialog = await fillTransfer("loc_shop", "1");
  fireEvent.click(dialog.getByRole("button", { name: "Move it" }));
  assert.ok(await screen.findByText(/Send the same again: it is moved once/));
  fireEvent.click(dialog.getByRole("button", { name: "Move it" }));
  assert.ok(await screen.findByText("1 moved; the total is still 2"));
  const [first, second] = writes(sent);
  assert.equal(second!.idempotencyKey, first!.idempotencyKey);

  const again = await fillTransfer("loc_shop", "1");
  fireEvent.click(again.getByRole("button", { name: "Move it" }));
  await waitFor(() => assert.equal(writes(sent).length, 3));
  assert.notEqual(writes(sent)[2]!.idempotencyKey, first!.idempotencyKey);
});

test("stock is recorded where it is, and a location that holds less says so on its field", async () => {
  const { sent } = renderScreen(stock, as);
  await openRowMenu(/TS-BLK-S/);
  await choose("Record stock");
  const dialog = within(await screen.findByRole("dialog"));
  fill(dialog, /^Reason/, (await dialog.findByRole("option", { name: /^Damaged/ }), "damaged"));
  // The kind's own meaning, from the server.
  assert.ok(dialog.getByText("It is lost or broken."));
  fill(dialog, /^How many/, "1");
  assert.ok(dialog.getByText("Stock: 2 → 1"));
  fill(dialog, /^From which location/, "loc_shop");
  fireEvent.click(dialog.getByRole("button", { name: "Review" }));
  const check = within(await screen.findByRole("alertdialog"));
  assert.ok(check.getByText("Shop floor"));
  fireEvent.click(check.getByRole("button", { name: "Record stock" }));
  const back = within(await screen.findByRole("dialog"));
  assert.ok(await back.findByText(/^That location holds less than that/));
  assert.equal((back.getByLabelText(/^From which/) as HTMLSelectElement).value, "loc_shop");
  assert.equal(writes(sent).length, 1);
});

test("nobody who may not change stock is offered to move it", async () => {
  renderScreen(stock, { permissions: ["inventory.view"] });
  await openRowMenu(/TS-BLK-S/);
  await screen.findAllByRole("menuitem");
  assert.ok(screen.queryByRole("menuitem", { name: "Move between locations" }) === null);
});

test("retiring a variant needs a reason and its code, and a product's own unit cannot be", async () => {
  const { sent } = renderScreen(stock, as);
  await openRowMenu(/MUG-01/);
  assert.ok(await screen.findByRole("menuitem", { name: "Record stock" }));
  assert.ok(screen.queryByRole("menuitem", { name: "Retire variant" }) === null);
  fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });

  await openRowMenu(/TS-BLK-S/);
  await choose("Retire variant");
  const dialog = within(await screen.findByRole("alertdialog"));
  const retire = dialog.getByRole("button", { name: "Retire" }) as HTMLButtonElement;
  const [why, code] = dialog.getAllByRole("textbox");
  fireEvent.change(why!, { target: { value: "No longer made" } });
  assert.equal(retire.disabled, true);
  fireEvent.change(code!, { target: { value: "TS-BLK-S" } });
  fireEvent.click(retire);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "POST /admin/inventory/units/unit_s/retire");
  assert.deepEqual(writes(sent)[0]!.body, { reason: "No longer made" });
});

test("whoever may only look is offered nothing that changes stock", async () => {
  renderScreen(stock, { permissions: ["inventory.view"] });
  await openRowMenu(/TS-BLK-S/);
  assert.ok(await screen.findByRole("menuitem", { name: "This product’s units" }));
  assert.ok(screen.queryByRole("menuitem", { name: "Record stock" }) === null);
  assert.ok(screen.queryByRole("menuitem", { name: "Retire variant" }) === null);
  assert.ok(screen.queryByRole("link", { name: "Stocktakes" }) === null);
  assert.ok(screen.queryByRole("button", { name: "New stocktake" }) === null);
});

test("a product's page has its live variants, the retired one apart, and its name", async () => {
  renderScreen(shirt, as);
  assert.ok(await screen.findByRole("row", { name: /TS-BLK-M/ }));
  assert.ok(screen.queryByRole("row", { name: /TS-BLK-XL/ }) === null);
  assert.ok(screen.getByText(/^Retired on .+ with 2 in stock$/));
  assert.ok(await screen.findByText("These units belong to “Cotton T-shirt”."));
});

test("counting one product names its live units, and opens the stocktake", async () => {
  const { sent, pushed } = renderScreen(shirt, as);
  fireEvent.click(await screen.findByRole("button", { name: "Count this product" }));
  const dialog = within(await screen.findByRole("dialog"));
  assert.ok(dialog.getByText("Only this product’s live units go into this stocktake."));
  const where = (await dialog.findByLabelText(/^Which location/)) as HTMLSelectElement;
  assert.equal(where.value, "loc_main");
  fireEvent.change(where, { target: { value: "loc_shop" } });
  fireEvent.click(dialog.getByRole("button", { name: "Open the stocktake" }));
  await waitFor(() => assert.deepEqual(pushed, ["/commerce/inventory/stocktakes/stk_new_3"]));
  assert.deepEqual(writes(sent)[0]!.body, {
    stockLocationId: "loc_shop",
    productUnitIds: ["unit_s", "unit_m"],
  });
});

test("the pictures of a value are replaced by what is left, in order", async () => {
  const { sent } = renderScreen(shirt, as);
  await tab("Pictures by option");
  fireEvent.click(await screen.findByRole("button", { name: "Edit pictures of colour: black" }));
  const dialog = within(await screen.findByRole("dialog"));
  fireEvent.click(dialog.getByRole("button", { name: "Remove tshirt-black-front.jpg" }));
  fireEvent.click(dialog.getByRole("button", { name: "Save pictures" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "PUT /admin/inventory/products/ent_shirt/option-images");
  assert.deepEqual(writes(sent)[0]!.body, {
    option: "colour",
    value: "black",
    assetIds: ["med_back"],
  });
});

test("editing a unit sends only what was changed", async () => {
  const { sent, pushed } = renderScreen(
    <InventoryScreen view="unitForm" editing params={{ entryId: "ent_shirt", id: "unit_m" }} />,
    as,
  );
  const weight = await screen.findByLabelText(/^Weight/);
  fireEvent.change(weight, { target: { value: "250" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.deepEqual(pushed, ["/commerce/inventory/products/ent_shirt"]));
  assert.equal(call(writes(sent)[0]!), "PATCH /admin/inventory/units/unit_m");
  assert.deepEqual(writes(sent)[0]!.body, { weightGrams: 250 });
});

test("closing a stocktake asks for the number of lines counted, and says what was corrected", async () => {
  const { sent } = renderScreen(backRoom, as);
  await screen.findByRole("heading", { level: 1, name: "Back room" });
  fireEvent.click(screen.getByRole("button", { name: "Close and correct" }));
  const dialog = within(await screen.findByRole("alertdialog"));
  const close = dialog.getByRole("button", { name: "Close and correct" }) as HTMLButtonElement;
  assert.equal(close.disabled, true);
  fireEvent.change(dialog.getByRole("textbox"), { target: { value: "2" } });
  fireEvent.click(close);
  assert.ok(await screen.findByText("Stocktake closed. 1 figure was corrected."));
  assert.deepEqual(writes(sent).map(call), ["POST /admin/inventory/stocktakes/stk_back/complete"]);
  // Closed, there is nothing left to count.
  await waitFor(() =>
    assert.ok(screen.queryByRole("link", { name: "Continue counting" }) === null),
  );
});

test("a stocktake leads back to the list only for somebody who may read it", async () => {
  const reviewer = { permissions: ["stocktake.view"] };
  const { unmount } = renderScreen(backRoom, as);
  assert.ok(await screen.findByRole("link", { name: "Stocktakes" }));
  unmount();
  renderScreen(backRoom, reviewer);
  await screen.findByRole("heading", { level: 1 });
  assert.equal(screen.queryByRole("link", { name: "Stocktakes" }), null);
});

test("a closed stocktake shows its corrections and offers no more counting", async () => {
  renderScreen(<InventoryScreen view="stocktake" params={{ id: "stk_november" }} />, as);
  const row = await screen.findByRole("row", { name: /MUG-01/ });
  assert.ok(within(row).getByText(/^\W*2$/));
  assert.ok(within(row).queryByRole("button") === null);
  assert.ok(screen.queryByRole("button", { name: "Close and correct" }) === null);
});

test("counts are found by their code, wait, and are sent together", async () => {
  const { sent } = renderScreen(<InventoryScreen view="count" params={{ id: "stk_back" }} />, as);
  const page = within(document.body);
  await screen.findByLabelText(/^Code or scan/);
  const add = async (code: string, quantity: string) => {
    fill(page, /^Code or scan/, code);
    fill(page, /^On the shelf/, quantity);
    fireEvent.click(screen.getByRole("button", { name: "Add to the queue" }));
  };
  await add("nothing", "1");
  assert.ok(await screen.findByText("No unit has this code."));
  await add("hp-wht", "4");
  assert.ok(await screen.findByText("Wireless headphones • white"));
  assert.equal(writes(sent).length, 0);
  fireEvent.click(screen.getByRole("button", { name: "Send 1 count" }));
  assert.ok(await screen.findByText("1 count recorded"));
  assert.equal(call(writes(sent)[0]!), "PUT /admin/inventory/stocktakes/stk_back/counts");
  const [count] = (writes(sent)[0]!.body as { counts: Record<string, unknown>[] }).counts;
  const { countedAt, ...rest } = count!;
  assert.deepEqual(rest, { productUnitId: "unit_headphones", countedQuantity: 4, note: null });
  // The moment it was counted, which may be long before it is sent.
  assert.ok(Math.abs(Date.parse(String(countedAt)) - Date.now()) < 60_000);
  assert.ok(screen.getByText("Nothing is waiting."));
});

test("counts not sent yet are there after a reload, for their own stocktake, until they are sent", async () => {
  const page = within(document.body);
  const another = JSON.stringify([{ id: "u", name: "Mug", code: "M", quantity: 1, note: "" }]);
  window.localStorage.setItem("unsent:stk_another", another);
  const first = renderScreen(<InventoryScreen view="count" params={{ id: "stk_back" }} />, as);
  await screen.findByLabelText(/^Code or scan/);
  assert.ok(screen.getByText("Nothing is waiting."));
  fill(page, /^Code or scan/, "HP-WHT");
  fill(page, /^On the shelf/, "4");
  fireEvent.click(screen.getByRole("button", { name: "Add to the queue" }));
  await screen.findByText("Wireless headphones • white");
  first.unmount();

  renderScreen(<InventoryScreen view="count" params={{ id: "stk_back" }} />, as);
  fireEvent.click(await screen.findByRole("button", { name: "Send 1 count" }));
  assert.ok(await screen.findByText("1 count recorded"));
  assert.equal(window.localStorage.getItem("unsent:stk_back"), null);
  assert.equal(window.localStorage.getItem("unsent:stk_another"), another);
});

test("counts the server refuses stay in the queue", async () => {
  renderScreen(<InventoryScreen view="count" params={{ id: "stk_back" }} />, as);
  await screen.findByLabelText(/^Code or scan/);
  const page = within(document.body);
  fill(page, /^Code or scan/, "TS-BLK-M");
  fill(page, /^On the shelf/, "0");
  fireEvent.click(screen.getByRole("button", { name: "Add to the queue" }));
  fireEvent.click(await screen.findByRole("button", { name: "Send 1 count" }));
  assert.ok(await screen.findByText(/That is not part of this stocktake/));
  assert.ok(screen.getByText("Cotton T-shirt • M • black"));
  // It is the one that kept the rest out.
  assert.ok(screen.getByText("Not in this count"));
});

test("the reasons include the ones that are off, and a system one cannot be deleted", async () => {
  const { sent } = renderScreen(<InventoryScreen view="reasons" />, as);
  const off = await screen.findByRole("row", { name: /show_sample/ });
  assert.ok(within(off).getByText("Off"));
  const asked = sent.find(({ path }) => path === "/admin/inventory/reasons")!;
  assert.equal(asked.query?.includeInactive, "true");
  await openRowMenu(/damaged/);
  assert.ok(await screen.findByRole("menuitem", { name: "Edit" }));
  assert.ok(screen.queryByRole("menuitem", { name: "Delete" }) === null);
  fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });

  await openRowMenu(/show_sample/);
  await choose("Delete");
  const dialog = within(await screen.findByRole("alertdialog"));
  fireEvent.click(dialog.getByRole("button", { name: "Delete" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "DELETE /admin/inventory/reasons/rsn_show_sample");
});

test("a serial nobody has is said on the serial box, and nothing opens", async () => {
  const { pushed } = renderScreen(stock, as);
  fireEvent.click(await screen.findByRole("button", { name: "Find by serial" }));
  const dialog = within(await screen.findByRole("dialog"));
  fill(dialog, /^Serial/, "SN-0000");
  fireEvent.click(dialog.getByRole("button", { name: "Find" }));
  const box = await dialog.findByLabelText(/^Serial/);
  await waitFor(() => assert.equal(box.getAttribute("aria-invalid"), "true"));
  assert.ok(dialog.getAllByText("There is no such piece.").length > 0);
  assert.deepEqual(pushed, []);
});

test("a piece is found by its serial, and one with no warranty says so", async () => {
  const { pushed, unmount } = renderScreen(stock, as);
  fireEvent.click(await screen.findByRole("button", { name: "Find by serial" }));
  const dialog = within(await screen.findByRole("dialog"));
  fill(dialog, /^Serial/, "SN-4821-7730");
  fireEvent.click(dialog.getByRole("button", { name: "Find" }));
  await waitFor(() => assert.deepEqual(pushed, ["/commerce/inventory/items/SN-4821-7730"]));
  unmount();

  renderScreen(<InventoryScreen view="item" params={{ serial: "SN-4821-7730" }} />, {
    ...as,
    answer: ({ path }) =>
      path.endsWith("/warranty") ? refusal(404, "NOT_FOUND", "Not found.") : null,
  });
  assert.ok(await screen.findByText("QK-10377"));
  await tab("Warranty");
  assert.ok(await screen.findByText("No warranty is registered on this piece."));
});

test("the screen is Persian for a Persian reader", async () => {
  renderScreen(stock, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "موجودی انبار" }));
});

test("a shipped reason is in Persian, and one the shop named keeps its name", async () => {
  renderScreen(<InventoryScreen view="reasons" />, { ...as, locale: "fa" });
  const damaged = await screen.findByRole("row", { name: /damaged/ });
  assert.ok(within(damaged).getByText("آسیب‌دیده"));
  // Renamed from "Supplier delivery", and added by the shop: both are theirs.
  assert.ok(within(screen.getByRole("row", { name: /delivery/ })).getByText("Delivery"));
  assert.ok(within(screen.getByRole("row", { name: /water_damage/ })).getByText("Water damage"));
});

test("a unit whose product cannot be opened leads nowhere, and offers nothing that needs it", async () => {
  renderScreen(stock, as);
  const note = await screen.findByText("Product not available");
  const row = note.closest("tr, li") as HTMLElement;
  assert.equal(within(row).queryByRole("link"), null);
  assert.ok(
    [...document.querySelectorAll("a[href]")].every(
      (link) => !link.getAttribute("href")!.includes("/products/-"),
    ),
  );
});

const unitPage = <InventoryScreen view="unit" params={{ id: "unit_s" }} />;
const places = <InventoryScreen view="locations" />;

test("a unit's ledger says why, where and who, with a total of every line", async () => {
  const { sent } = renderScreen(unitPage, as);
  await screen.findByRole("heading", { level: 1, name: "Cotton T-shirt • S • black" });
  assert.ok(screen.getByText(/warn at 5/));
  const sale = within(await screen.findByRole("row", { name: /^Sale/ }));
  assert.ok(sale.getByText("Main warehouse"));
  assert.ok(sale.getByText("System"));
  // What wrote it is said in words, since the server's id is no order number.
  assert.ok(sale.getAllByText("Sale").length > 1);
  assert.ok(await screen.findByText("All lines add up to"));
  const why = await screen.findByRole("combobox", { name: "Reason" });
  await within(why).findByRole("option", { name: "Opening balance" });
  fireEvent.change(why, { target: { value: "opening_balance" } });
  await waitFor(() =>
    assert.ok(
      sent.some(
        ({ path, query }) =>
          path.endsWith("/unit_s/movements") && query?.reasonKey === "opening_balance",
      ),
    ),
  );
});

test("a unit with one location is told to add a second", async () => {
  renderScreen(unitPage, {
    ...as,
    answer: placesAre([
      { id: "loc_main", key: "main", name: "Main", isDefault: true, retiredAt: null, quantity: 2 },
    ]),
  });
  await tab("Locations");
  assert.ok(await screen.findByText("You have only one location"));
  assert.ok(screen.queryByText(/^Only the locations of this unit/) === null);
});

test("a location is made with a key chosen once, and one taken is said under it", async () => {
  const { sent } = renderScreen(places, as);
  await screen.findByRole("row", { name: /Fair stand/ });
  fireEvent.click(screen.getByRole("button", { name: "Add a location" }));
  const dialog = within(await screen.findByRole("dialog"));
  fill(dialog, /^Name/, "Store room");
  fill(dialog, /^Key/, "shop");
  fireEvent.click(dialog.getByRole("button", { name: "Add location" }));
  assert.ok(await dialog.findByText('Another location already uses the key "shop".'));
  fill(dialog, /^Key/, "store-room");
  fireEvent.click(dialog.getByRole("button", { name: "Add location" }));
  assert.ok(await screen.findByRole("row", { name: /Store room/ }));
  assert.deepEqual(writes(sent)[1]!.body, { key: "store-room", name: "Store room" });
});

test("a location is retired and brought back, and the default one is not offered to be", async () => {
  const { sent } = renderScreen(places, as);
  await openRowMenu(/Main warehouse/);
  await screen.findByRole("menuitem", { name: "Rename" });
  assert.ok(screen.queryByRole("menuitem", { name: "Retire" }) === null);
  fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
  await openRowMenu(/Fair stand/);
  await choose("Bring back");
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { retired: false });
});

test("a location that still holds stock leads to what it holds", async () => {
  renderScreen(places, {
    ...as,
    answer: ({ method }) =>
      method === "PATCH"
        ? refuse(
            409,
            "CONFLICT",
            "inventory.location_holds_stock",
            "This location still holds stock of 3 item(s).",
            { units: 3 },
          )
        : null,
  });
  await openRowMenu(/Shop floor/);
  await choose("Retire");
  const ask = within(await screen.findByRole("alertdialog"));
  fireEvent.click(ask.getByRole("button", { name: "Retire" }));
  const refused = within(await screen.findByRole("dialog"));
  assert.ok(await refused.findByText("This location still holds stock of 3 item(s)."));
  assert.equal(
    refused.getByRole("link", { name: "See what it holds" }).getAttribute("href"),
    "/commerce/inventory/locations/loc_shop",
  );
});

test("what a location holds is listed with the total beside it, and moved out of it", async () => {
  const { sent } = renderScreen(<InventoryScreen view="stockAt" params={{ id: "loc_main" }} />, as);
  // A retired unit that still has stock is among them.
  assert.ok(await screen.findByRole("row", { name: /TS-BLK-XL/ }));
  const asked = sent.find(({ path }) => path === "/admin/inventory/units")!;
  assert.equal(asked.query?.locationId, "loc_main");
  assert.equal(asked.query?.includeRetired, "true");
  await openRowMenu(/TS-BLK-S/);
  await choose("Move out of here");
  const dialog = within(await screen.findByRole("dialog"));
  assert.ok(await dialog.findByText("This location holds 2."));
  fill(dialog, /^How many/, "1");
  fireEvent.click(dialog.getByRole("button", { name: "Move it" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, {
    productUnitId: "unit_s",
    fromLocationId: "loc_main",
    toLocationId: "loc_shop",
    quantity: 1,
  });
});

test("units on another open count lead to that very count", async () => {
  renderScreen(stock, {
    ...as,
    answer: ({ method, path }) =>
      method === "POST" && path === "/admin/inventory/stocktakes"
        ? refuse(
            409,
            "CONFLICT",
            "inventory.stocktake_unit_already_counted",
            "Some of these units are already on an open count.",
            {
              stocktake: {
                id: "stk_back",
                note: "Back room",
                openedBy: { id: "usr_sara", name: "Sara Mohammadi" },
                location: null,
              },
            },
          )
        : null,
  });
  fireEvent.click(await screen.findByRole("button", { name: "New stocktake" }));
  const dialog = within(await screen.findByRole("dialog"));
  await dialog.findByLabelText(/^Which location/);
  fireEvent.click(dialog.getByRole("button", { name: "Open the stocktake" }));
  const refused = within(
    await screen.findByRole("dialog", { name: "The stocktake was not opened" }),
  );
  assert.ok(refused.getByText("Sara Mohammadi"));
  assert.ok(refused.getByText("Every location"));
  assert.equal(
    refused.getByRole("link", { name: "Open that count" }).getAttribute("href"),
    "/commerce/inventory/stocktakes/stk_back",
  );
});

test("units that cannot be counted are named", async () => {
  renderScreen(shirt, {
    ...as,
    answer: ({ method, path }) =>
      method === "POST" && path === "/admin/inventory/stocktakes"
        ? refuse(
            422,
            "VALIDATION_FAILED",
            "inventory.stocktake_units_not_countable",
            "Some of these units cannot be counted.",
            { fields: { productUnitIds: "They cannot be counted." }, productUnitIds: ["unit_m"] },
          )
        : null,
  });
  fireEvent.click(await screen.findByRole("button", { name: "Count this product" }));
  const dialog = within(await screen.findByRole("dialog"));
  await dialog.findByLabelText(/^Which location/);
  fireEvent.click(dialog.getByRole("button", { name: "Open the stocktake" }));
  assert.ok(await dialog.findByText("Cotton T-shirt • M • black"));
});

test("a close that would go below zero names the lines", async () => {
  renderScreen(backRoom, {
    ...as,
    answer: ({ method }) =>
      method === "POST"
        ? refuse(
            422,
            "VALIDATION_FAILED",
            "inventory.stock_below_zero",
            "The count would take stock below nought.",
            { lines: [{ lineId: "l1", productUnitId: "unit_mug", quantity: -2 }] },
          )
        : null,
  });
  await screen.findByRole("heading", { level: 1, name: "Back room" });
  fireEvent.click(screen.getByRole("button", { name: "Close and correct" }));
  const dialog = within(await screen.findByRole("alertdialog"));
  assert.ok(dialog.getByText(/The corrections are written at “Main warehouse” only/));
  fireEvent.change(dialog.getByRole("textbox"), { target: { value: "2" } });
  fireEvent.click(dialog.getByRole("button", { name: "Close and correct" }));
  assert.ok(await dialog.findByText(/^Ceramic mug: .2$/));
});

test("times a wrong clock gave are let go, so the counts can still be sent", async () => {
  let puts = 0;
  const { sent } = renderScreen(<InventoryScreen view="count" params={{ id: "stk_back" }} />, {
    ...as,
    answer: ({ method }) =>
      method === "PUT" && (puts += 1) === 1
        ? refuse(
            422,
            "VALIDATION_FAILED",
            "inventory.stocktake_counted_at_out_of_range",
            "A count cannot be dated in the future.",
          )
        : null,
  });
  await screen.findByLabelText(/^Code or scan/);
  const page = within(document.body);
  fill(page, /^Code or scan/, "HP-WHT");
  fill(page, /^On the shelf/, "4");
  fireEvent.click(screen.getByRole("button", { name: "Add to the queue" }));
  fireEvent.click(await screen.findByRole("button", { name: "Send 1 count" }));
  assert.ok(await screen.findByText(/This device’s clock does not agree/));
  fireEvent.click(screen.getByRole("button", { name: "Send 1 count" }));
  await waitFor(() => assert.equal(writes(sent).length, 2));
  assert.ok(!("countedAt" in (writes(sent)[1]!.body as { counts: object[] }).counts[0]!));
});

test("the first variant takes the product's own unit, and is told what comes with it", async () => {
  const { sent } = renderScreen(stock, as);
  await openRowMenu(/MUG-01/);
  await choose("Make the first variant");
  const dialog = within(await screen.findByRole("dialog"));
  assert.ok(dialog.getByText(/Its 3 in stock, its holds and its orders/));
  const [name, value] = dialog.getAllByRole("textbox");
  fireEvent.change(name!, { target: { value: "colour" } });
  fireEvent.change(value!, { target: { value: "white" } });
  fireEvent.click(dialog.getByRole("button", { name: "Create variant" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "POST /admin/inventory/products/ent_mug/units");
  assert.deepEqual(writes(sent)[0]!.body, { optionValues: { colour: "white" }, code: "MUG-01" });
});

test("a reason is edited by its stored name, and a system one cannot be switched off", async () => {
  const { sent } = renderScreen(<InventoryScreen view="reasons" />, {
    ...as,
    answer: ({ method, path }) =>
      method === "GET" && path === "/admin/inventory/reasons"
        ? {
            ok: true,
            status: 200,
            body: {
              reasons: [
                {
                  id: "rsn_damaged",
                  key: "damaged",
                  kind: "written_off",
                  name: "Damaged",
                  label: "Broken goods",
                  labelKey: "inventory.reason_label.damaged",
                  sortOrder: 0,
                  isSystem: true,
                  isActive: true,
                },
              ],
            },
          }
        : null,
  });
  await openRowMenu(/Broken goods/);
  await choose("Edit");
  const dialog = within(await screen.findByRole("dialog"));
  const name = (await dialog.findByLabelText(/^Stored name/)) as HTMLInputElement;
  assert.equal(name.value, "Damaged");
  assert.equal((dialog.getByLabelText(/^Kind/) as HTMLInputElement).value, "Written off");
  assert.ok(dialog.getByText("A system reason cannot be switched off; only renamed."));
  fireEvent.change(name, { target: { value: "Breakage" } });
  fireEvent.click(dialog.getByRole("button", { name: "Save" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { name: "Breakage", sortOrder: 0 });
});

test("a piece says what it cost only where the server says it, and leads to its order", async () => {
  const piece = <InventoryScreen view="item" params={{ serial: "SN-4821-7730" }} />;
  const { unmount } = renderScreen(piece, {
    permissions: [...as.permissions, "orders.view"],
  });
  assert.ok(await screen.findByText(/62/));
  assert.equal(
    screen.getByRole("link", { name: "Open order QK-10377" }).getAttribute("href"),
    "/commerce/orders/ord_1",
  );
  unmount();
  renderScreen(piece, {
    ...as,
    answer: ({ path }) =>
      path === "/admin/inventory/items/SN-4821-7730"
        ? {
            ok: true,
            status: 200,
            body: {
              item: {
                id: "itm_1",
                serial: "SN-4821-7730",
                state: "SOLD",
                productUnitId: "unit_headphones",
              },
            },
          }
        : null,
  });
  assert.ok(await screen.findByText("No order recorded"));
  assert.ok(screen.queryByText("Cost") === null);
});

test("the stock page leads to the locations, and counts only the units that were chosen", async () => {
  const { sent } = renderScreen(<InventoryScreen view="stock" />, as);
  await screen.findByText("TS-BLK-M");
  const header = document.querySelector("header")!;
  fireEvent.keyDown(within(header).getByRole("button", { name: /^Actions for / }), {
    key: "Enter",
  });
  assert.ok(await screen.findByRole("menuitem", { name: "Stock locations" }));
  fireEvent.keyDown(document.activeElement!, { key: "Escape" });

  const boxes = screen.getAllByRole("checkbox").filter((box) => box.closest("td"));
  fireEvent.click(boxes[0]!);
  fireEvent.click(boxes[1]!);
  fireEvent.click(screen.getByRole("button", { name: "Count these in a stocktake" }));
  const dialog = within(await screen.findByRole("dialog"));
  assert.ok(await dialog.findByText(/2 units you chose/));
  fireEvent.submit(document.querySelector("[role=dialog] form")!);
  await waitFor(() =>
    assert.ok(sent.some(({ method, path }) => method === "POST" && /stocktakes\/?$/.test(path))),
  );
  const { body } = sent.find(({ method }) => method === "POST")!;
  assert.equal((body as { productUnitIds: string[] }).productUnitIds.length, 2);
});
