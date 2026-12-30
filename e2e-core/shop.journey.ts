import type { Locator, Page } from "@playwright/test";

import { act, confirm, expect, read, rowAct, test, write } from "./support";

let orderId = "";

/** Types into a search box and takes the first answer, once the answers stand still. */
async function choose(page: Page, box: Locator, words: string) {
  const options = page.getByRole("listbox").getByRole("option");
  // What is typed before the page's scripts run is not heard, so it is typed again.
  await expect(async () => {
    await box.fill("");
    await box.fill(words);
    await expect(options.first()).toContainText(new RegExp(words.slice(0, 6), "i"), {
      timeout: 5_000,
    });
  }).toPass({ timeout: 40_000 });
  await box.press("ArrowDown");
  await box.press("Enter");
}

/** The names of the pieces the demo shop can sell and nobody holds: each is one of a kind. */
async function sellable(page: Page): Promise<string[]> {
  const names = new Set<string>();
  for (const q of ["ta", "de", "an", "er", "ro", "in", "ch", "sa", "mp"]) {
    const { pieces } = await read<{
      pieces: { title: string; sellable: boolean; heldUntil: string | null }[];
    }>(page, `/admin/orders/drafts/lookup/pieces?q=${q}`);
    for (const one of pieces) if (one.sellable && !one.heldUntil) names.add(one.title);
  }
  return [...names];
}

/** Moves an order by the button its workflow gives, until it stands where it is wanted. */
async function move(page: Page, wanted: RegExp) {
  for (let step = 0; step < 8; step += 1) {
    const { order } = await read<{ order: { status: string } }>(page, `/admin/orders/${orderId}`);
    if (wanted.test(order.status)) return;
    await page.goto(`/commerce/orders/${orderId}`);
    await act(page, "Move to…");
    const dialog = page.getByRole("dialog");
    const choices = dialog.getByRole("radio");
    await expect(choices.first()).toBeVisible();
    const names = await choices.evaluateAll((all) =>
      all.map((one) => one.getAttribute("aria-label") ?? one.closest("label")?.textContent ?? ""),
    );
    const onward = names.findIndex((name) => !/cancel|refund|return/i.test(name));
    await choices.nth(Math.max(0, onward)).click();
    await dialog.getByRole("button", { name: "Move", exact: true }).click();
    await expect(dialog).toHaveCount(0);
  }
  throw new Error("the order never came to where it was wanted");
}

const standing = async (page: Page) =>
  (await read<{ order: { paymentStatus: string } }>(page, `/admin/orders/${orderId}`)).order;

/** Writes down money that came in by hand: this much, or all that is owed. */
async function pay(page: Page, amount?: string) {
  await act(page, "Record a payment");
  const payment = page.getByRole("dialog");
  if (amount) await payment.getByLabel(/^Amount/).fill(amount);
  await payment.getByLabel(/^Bank reference/).fill(`TRF-${amount ?? "rest"}`);
  await payment.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("alertdialog").getByRole("button").last().click();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
}

/** The demo shop sends nothing anywhere: a courier, and a price to take a parcel to Iran. */
async function shipSomewhere(page: Page) {
  const { zone } = await write<{ zone: { id: string } }>(page, "/admin/shipping/zones", {
    name: "Iran",
    countryCodes: ["IR"],
  });
  const { method } = await write<{ method: { id: string } }>(page, "/admin/shipping/methods", {
    key: "courier",
    title: "Courier",
    deliveryType: "HOME_DELIVERY",
    enabled: true,
  });
  await write(page, "/admin/shipping/rates", {
    methodId: method.id,
    zoneId: zone.id,
    amountMinor: 500,
  });
}

test("an order is taken at the desk, finalised, paid by hand and edited", async ({ page }) => {
  await page.goto("/commerce/orders/new");
  await shipSomewhere(page);
  await choose(page, page.getByRole("combobox", { name: /^Find a customer/ }), "customer.one");
  const [piece, another] = await sellable(page);
  if (!piece || !another) throw new Error("the demo shop has fewer than two pieces to sell");
  await choose(page, page.getByRole("combobox", { name: /^Find a piece/ }), piece);
  await page.getByRole("button", { name: "Open the draft" }).click();
  await expect(page).toHaveURL(/\/commerce\/orders\/drafts\/[^/?]+/);
  orderId = /drafts\/([^/?]+)/.exec(page.url())![1]!;

  await page.getByRole("tab", { name: "Delivery and codes" }).click();
  await page.getByRole("button", { name: "Change", exact: true }).first().click();
  const address = page.getByRole("dialog");
  for (const [label, value] of [
    ["First name", "Casey"],
    ["Last name", "Customer"],
    ["Phone", "+989120000000"],
    ["Street address", "12 Example Street"],
    ["City", "Tehran"],
    ["Province", "Tehran"],
    ["Postcode", "1234567890"],
    ["Country code", "IR"],
  ] as const)
    await address.getByRole("textbox", { name: label, exact: true }).fill(value);
  await address.getByRole("button", { name: "Save" }).click();
  await expect(address).toHaveCount(0);

  await page.getByRole("button", { name: "Change", exact: true }).last().click();
  const courier = page.getByRole("dialog");
  await courier.getByLabel(/^Method/).selectOption({ index: 1 });
  await courier.getByRole("button", { name: "Save" }).click();
  await expect(courier).toHaveCount(0);

  await act(page, "Finalise");
  const finalise = page.getByRole("dialog");
  await finalise.getByLabel(/^How they agreed/).selectOption({ label: "Phone" });
  await finalise.getByLabel(/^Terms version/).fill("1");
  await finalise.getByRole("button", { name: "Finalise" }).click();
  await expect(page).toHaveURL(new RegExp(`/commerce/orders/${orderId}(\\?|$)`));

  // Part of the money first: an order paid in full has its invoice, and its lines are frozen.
  await pay(page, "20");
  await expect.poll(async () => (await standing(page)).paymentStatus).toBe("PARTIALLY_PAID");

  await page.goto(`/commerce/orders/${orderId}/edit`);
  await page.getByRole("button", { name: "Add a line" }).click();
  const line = page.getByRole("dialog");
  await choose(page, line.getByRole("combobox").first(), another);
  await line.getByRole("button").last().click();
  await expect(line).toHaveCount(0);

  await page.goto(`/commerce/orders/${orderId}`);
  await act(page, "Payment link");
  const made = page.waitForResponse(
    (one) => one.request().method() === "POST" && /payment-link/.test(one.url()),
  );
  await page.getByRole("dialog").getByRole("button").last().click();
  expect((await made).ok(), "the link for what is owed").toBe(true);

  await page.goto(`/commerce/orders/${orderId}`);
  await pay(page);
  await expect.poll(async () => (await standing(page)).paymentStatus).toBe("PAID");
});

test("a paid order is delivered, sent back and refunded", async ({ page }) => {
  expect(orderId, "the order of the journey before").not.toBe("");
  await move(page, /deliver/i);
  await page.goto("/commerce/claims");
  await act(page, "Open a return for a customer");
  const { order } = await read<{ order: { orderNumber: string } }>(
    page,
    `/admin/orders/${orderId}`,
  );
  const dialog = page.getByRole("dialog");
  await choose(page, dialog.getByRole("combobox"), order.orderNumber);
  await dialog.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/return/i);
  await page.getByLabel(/^Reason/).selectOption({ index: 1 });
  await page.getByRole("button", { name: "Open the return" }).click();
  await expect(page).toHaveURL(/\/commerce\/claims\/[^/?]+(\?|$)/);
  const claim = /claims\/([^/?]+)/.exec(page.url())![1]!;
  const stands = async () =>
    (await read<{ claim: { stateKey: string } }>(page, `/admin/claims/${claim}`)).claim.stateKey;

  await page.goto("/commerce/claims");
  await rowAct(page, order.orderNumber, "Mark received");
  await confirm(page, "Mark received");
  await expect.poll(stands).toBe("received");

  await page.goto(`/commerce/claims/${claim}`);
  const items = page
    .getByRole("row")
    .filter({ has: page.getByRole("button", { name: /^Actions/ }) });
  await expect(items.first()).toBeVisible();
  const count = await items.count();
  for (let at = 0; at < count; at += 1) {
    const press = async (name: string) => {
      await items
        .nth(at)
        .getByRole("button", { name: /^Actions/ })
        .click();
      await page.getByRole("menuitem", { name, exact: true }).click();
    };
    await press("Record inspection");
    await confirm(page, "Save inspection");
    await press("Decide");
    const decision = page.getByRole("dialog");
    await decision.getByRole("radio", { name: /^Accept/ }).click();
    await decision.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: "Save decision" }).click();
    await expect(page.getByRole("button", { name: "Save decision" })).toHaveCount(0);
  }

  await page.goto("/commerce/claims");
  await rowAct(page, order.orderNumber, "Inspection complete");
  await confirm(page, "Mark inspected");
  await expect.poll(stands).toBe("inspected");
  await page.goto(`/commerce/claims/${claim}`);
  await act(page, "Finalise and refund");
  await confirm(page, "Finalise");
  await expect.poll(stands).toBe("finalised");
});

test("money taken by hand is given back by hand, and written down", async ({ page }) => {
  expect(orderId, "the order of the journeys before").not.toBe("");
  const money = async () =>
    (
      await read<{ order: { moneyByHand: { heldCents: number; dueCents: number } | null } }>(
        page,
        `/admin/orders/${orderId}`,
      )
    ).order.moneyByHand;
  const before = await money();
  expect(before?.dueCents ?? 0, "what the return left to give back").toBeGreaterThan(0);
  await page.goto(`/commerce/orders/${orderId}`);
  await act(page, "Record money given back");
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel(/^Reason/).fill("Goods came back");
  await dialog.getByRole("button", { name: "Record", exact: true }).click();
  await expect.poll(async () => (await money())?.dueCents ?? 0).toBe(0);
});
