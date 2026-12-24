/**
 * Inventory: what a movement, a count and a close send, what each refusal does,
 * and that a movement sent again is the same attempt.
 */
import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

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
  assert.ok(check.getByText("The organisation’s default stock location"));
  assert.equal(writes(sent).length, 0);

  const record = check.getByRole("button", { name: "Record stock" });
  fireEvent.click(record);
  fireEvent.click(record);
  assert.ok(await screen.findByText("Recorded. There are now 14 in stock."));
  assert.equal(writes(sent).length, 1);
  assert.equal(call(writes(sent)[0]!), "POST /admin/inventory/units/unit_s/movements");
  assert.deepEqual(writes(sent)[0]!.body, { reasonKey: "delivery", quantity: 12 });
});

test("a reason that takes stock out sends the amount below zero, and a refusal can be put right", async () => {
  const { sent } = renderScreen(stock, as);
  const check = await reviewMovement("damaged", "9");
  assert.ok(check.getByText("Take 9 out of the stock?"));
  fireEvent.click(check.getByRole("button", { name: "Record stock" }));
  assert.ok(await screen.findByText("The unit does not have that many."));
  assert.deepEqual(writes(sent)[0]!.body, { reasonKey: "damaged", quantity: -9 });

  fireEvent.click(check.getByRole("button", { name: "Cancel" }));
  const dialog = within(await screen.findByRole("dialog"));
  fill(dialog, /^How many/, "1");
  fireEvent.click(dialog.getByRole("button", { name: "Review" }));
  const again = within(await screen.findByRole("alertdialog"));
  fireEvent.click(again.getByRole("button", { name: "Record stock" }));
  await waitFor(() => assert.equal(writes(sent).length, 2));
  assert.deepEqual(writes(sent)[1]!.body, { reasonKey: "damaged", quantity: -1 });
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
  fill(dialog, /^Reason/, "reconciliation");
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
  fireEvent.click(dialog.getByRole("button", { name: "Save" }));
  await waitFor(() => assert.equal(writes(sent).length, 2));
  assert.deepEqual(writes(sent)[1]!.body, { lowStockThreshold: 5, stopSellThreshold: null });
});

/** Opens the move of one unit's stock and fills it in, once the locations are read. */
async function fillTransfer(from: string, to: string, amount: string) {
  await openRowMenu(/TS-BLK-S/);
  await choose("Move between locations");
  const dialog = within(await screen.findByRole("dialog"));
  await dialog.findByLabelText(/^From location/);
  fill(dialog, /^From location/, from);
  fill(dialog, /^To location/, to);
  fill(dialog, /^How many/, amount);
  return dialog;
}

test("stock is moved between two locations of one unit, and said so", async () => {
  const { sent } = renderScreen(stock, as);
  const dialog = await fillTransfer("loc_main", "loc_shop", "2");
  fireEvent.click(dialog.getByRole("button", { name: "Move it" }));
  assert.ok(await screen.findByText("The stock was moved.", { exact: true }));
  assert.equal(writes(sent).length, 1);
  assert.equal(call(writes(sent)[0]!), "POST /admin/inventory/transfers");
  assert.deepEqual(writes(sent)[0]!.body, {
    productUnitId: "unit_s",
    fromLocationId: "loc_main",
    toLocationId: "loc_shop",
    quantity: 2,
  });
});

test("a move to the same location is not sent", async () => {
  const { sent } = renderScreen(stock, as);
  const dialog = await fillTransfer("loc_main", "loc_main", "1");
  fireEvent.click(dialog.getByRole("button", { name: "Move it" }));
  assert.ok(
    (await screen.findAllByText("Choose a location other than the one it leaves.")).length > 0,
  );
  assert.equal(writes(sent).length, 0);
});

test("a location that does not hold enough, or is not there, is said in the panel's words", async () => {
  let posts = 0;
  const gone = {
    ok: false,
    status: 404,
    body: { error: { code: "NOT_FOUND", key: "inventory.location_not_found", message: "Gone." } },
  } as const;
  const { sent } = renderScreen(stock, {
    ...as,
    answer: ({ method }) => (method === "POST" && (posts += 1) === 2 ? gone : null),
  });
  const dialog = await fillTransfer("loc_shop", "loc_main", "5");
  fireEvent.click(dialog.getByRole("button", { name: "Move it" }));
  assert.ok(await screen.findByText("The location it leaves does not hold that many."));
  const before = sent.filter(isLocations).length;
  fill(dialog, /^How many/, "1");
  fireEvent.click(dialog.getByRole("button", { name: "Move it" }));
  assert.ok(await screen.findByText(/One of the two locations was not found for this unit/));
  await waitFor(() => assert.ok(sent.filter(isLocations).length > before, "read again"));
  assert.equal(writes(sent).length, 2);
});

const isLocations = ({ method, path }: RequestSpec) =>
  method === "GET" && path === "/admin/inventory/locations";
const noPlaces = (locations: unknown[]) => (spec: RequestSpec) =>
  isLocations(spec) ? { ok: true, status: 200, body: { locations } } : null;

test("the move offers the server's locations by name, the default first and chosen", async () => {
  renderScreen(stock, as);
  await openRowMenu(/TS-BLK-S/);
  await choose("Move between locations");
  const dialog = within(await screen.findByRole("dialog"));
  const from = await dialog.findByLabelText<HTMLSelectElement>(/^From location/);
  const to = dialog.getByLabelText<HTMLSelectElement>(/^To location/);
  assert.equal(from.value, "loc_main");
  assert.equal(to.value, "loc_shop");
  assert.deepEqual(
    [...from.options].filter(({ value }) => value).map(({ textContent }) => textContent),
    ["Main warehouse (default)", "Shop floor"],
  );
});

test("with no location, or only one, there is nowhere to move stock and nothing is sent", async () => {
  for (const [locations, said] of [
    [[], /There are no stock locations yet/],
    [
      [{ id: "loc_main", organizationId: "org_root", key: "main", name: "Main", isDefault: true }],
      /has only one stock location/,
    ],
  ] as const) {
    const { sent, unmount } = renderScreen(stock, { ...as, answer: noPlaces([...locations]) });
    await openRowMenu(/TS-BLK-S/);
    await choose("Move between locations");
    const dialog = within(await screen.findByRole("dialog"));
    assert.ok(await dialog.findByText(said));
    assert.ok(dialog.queryByLabelText(/^From location/) === null);
    assert.equal(writes(sent).length, 0);
    unmount();
  }
});

test("the default pair is two locations of one organisation, never two organisations' defaults", async () => {
  const place = (id: string, organizationId: string, isDefault: boolean) => ({
    id,
    organizationId,
    key: id,
    name: id.toUpperCase(),
    isDefault,
  });
  renderScreen(stock, {
    ...as,
    answer: noPlaces([
      place("north_main", "org_north", true),
      place("south_main", "org_south", true),
      place("south_shop", "org_south", false),
    ]),
  });
  await openRowMenu(/TS-BLK-S/);
  await choose("Move between locations");
  const dialog = within(await screen.findByRole("dialog"));
  const from = await dialog.findByLabelText<HTMLSelectElement>(/^From location/);
  assert.equal(from.value, "south_main");
  assert.equal(dialog.getByLabelText<HTMLSelectElement>(/^To location/).value, "south_shop");
});

test("locations that cannot be read are said so", async () => {
  renderScreen(stock, {
    ...as,
    answer: (spec) => (isLocations(spec) ? refusal(503, "UNAVAILABLE", "Stock is down.") : null),
  });
  await openRowMenu(/TS-BLK-S/);
  await choose("Move between locations");
  const dialog = within(await screen.findByRole("dialog"));
  assert.ok(await dialog.findByText("Stock is down."));
});

test("a location the move already named stays offered after the list no longer has it", async () => {
  let reads = 0;
  const main = { id: "loc_main", organizationId: "org_root", key: "main", isDefault: true };
  const { sent } = renderScreen(stock, {
    ...as,
    answer: (spec) => {
      if (isLocations(spec)) {
        reads += 1;
        const shop = { id: "loc_shop", organizationId: "org_root", key: "shop", isDefault: false };
        return {
          ok: true,
          status: 200,
          body: {
            locations:
              reads === 1
                ? [
                    { ...main, name: "Main" },
                    { ...shop, name: "Shop" },
                  ]
                : [
                    { ...main, name: "Main" },
                    { ...shop, id: "loc_new", name: "New" },
                  ],
          },
        };
      }
      return spec.method === "POST"
        ? {
            ok: false,
            status: 404,
            body: {
              error: { code: "NOT_FOUND", key: "inventory.location_not_found", message: "Gone." },
            },
          }
        : null;
    },
  });
  const dialog = await fillTransfer("loc_main", "loc_shop", "1");
  fireEvent.click(dialog.getByRole("button", { name: "Move it" }));
  await waitFor(() => assert.ok(reads >= 2));
  const to = await dialog.findByLabelText<HTMLSelectElement>(/^To location/);
  await waitFor(() =>
    assert.ok(
      [...to.options].some(({ textContent }) => textContent === "loc_shop (no longer listed)"),
    ),
  );
  assert.equal(to.value, "loc_shop");
  assert.equal(writes(sent).length, 1);
});

test("a move with no answer may be sent again under its key, and a new one gets its own", async () => {
  let posts = 0;
  const { sent } = renderScreen(stock, {
    ...as,
    answer: ({ method }) =>
      method === "POST" && (posts += 1) === 1 ? refusal(502, "BAD_GATEWAY", "No answer.") : null,
  });
  const dialog = await fillTransfer("loc_main", "loc_shop", "1");
  fireEvent.click(dialog.getByRole("button", { name: "Move it" }));
  assert.ok(await screen.findByText(/Send the same again: it is moved once/));
  fireEvent.click(dialog.getByRole("button", { name: "Move it" }));
  assert.ok(await screen.findByText("The stock was moved.", { exact: true }));
  const [first, second] = writes(sent);
  assert.equal(second!.idempotencyKey, first!.idempotencyKey);

  const again = await fillTransfer("loc_main", "loc_shop", "1");
  fireEvent.click(again.getByRole("button", { name: "Move it" }));
  await waitFor(() => assert.equal(writes(sent).length, 3));
  assert.notEqual(writes(sent)[2]!.idempotencyKey, first!.idempotencyKey);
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
  fireEvent.click(dialog.getByRole("button", { name: "Open the stocktake" }));
  await waitFor(() => assert.deepEqual(pushed, ["/commerce/inventory/stocktakes/stk_new_3"]));
  assert.deepEqual(writes(sent)[0]!.body, { productUnitIds: ["unit_s", "unit_m"] });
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
  assert.deepEqual(writes(sent)[0]!.body, {
    counts: [{ productUnitId: "unit_headphones", countedQuantity: 4, note: null }],
  });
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
  assert.ok(await screen.findByText(/One of these units is not in this stocktake/));
  assert.ok(screen.getByText("Cotton T-shirt • M • black"));
});

test("the reasons include the ones that are off, and a system one cannot be deleted", async () => {
  const { sent } = renderScreen(<InventoryScreen view="reasons" />, as);
  const off = await screen.findByRole("row", { name: /show_sample/ });
  assert.ok(within(off).getByText("Off"));
  assert.equal(sent[0]!.query?.includeInactive, "true");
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
