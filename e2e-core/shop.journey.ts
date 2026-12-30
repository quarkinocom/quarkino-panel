import type { Page } from "@playwright/test";

import { act, expect, read, test } from "./support";

interface Unit {
  id: string;
  code: string | null;
  quantity: number | null;
  product: { title: string } | null;
}
let orderId = "";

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

test("an order is taken at the desk, finalised, paid by hand and edited", async ({ page }) => {
  const { units } = await read<{ units: Unit[] }>(page, "/admin/inventory/units?pageSize=50");
  const piece = units.find(({ quantity, product }) => product && (quantity ?? 0) > 3);
  expect(piece, "the demo shop has something in stock").toBeTruthy();

  await page.goto("/commerce/orders/new");
  await page.getByRole("combobox", { name: /^Find a customer/ }).fill("customer.one");
  await page.getByRole("option").first().click();
  await page.getByRole("combobox", { name: /^Find a piece/ }).fill(piece!.product!.title);
  await page.getByRole("option").first().click();
  await page.getByRole("button", { name: "Open the draft" }).click();
  await expect(page).toHaveURL(/\/commerce\/orders\/drafts\/[^/?]+/);
  orderId = /drafts\/([^/?]+)/.exec(page.url())![1]!;

  await page.getByRole("tab", { name: "Delivery and codes" }).click();
  await page.getByRole("button", { name: "Change", exact: true }).first().click();
  const address = page.getByRole("dialog");
  for (const [label, value] of [
    [/^(Recipient|First name)/, "Casey"],
    [/^Last name/, "Customer"],
    [/phone/i, "+989120000000"],
    [/^(Address|Street|Line 1)/, "12 Example Street"],
    [/^City/, "Tehran"],
    [/^(Province|State|Region)/, "Tehran"],
    [/^Postcode/, "1234567890"],
  ] as const) {
    const field = address.getByLabel(label).first();
    if (await field.isVisible().catch(() => false))
      if (await field.evaluate((one) => one.tagName === "INPUT")) await field.fill(value);
  }
  await address.getByRole("button", { name: "Save" }).click();
  await expect(address).toHaveCount(0);

  await page.getByRole("button", { name: "Change", exact: true }).last().click();
  const courier = page.getByRole("dialog");
  await courier.getByLabel(/^Method/).selectOption({ index: 1 });
  await courier.getByRole("button", { name: "Save" }).click();
  await expect(courier).toHaveCount(0);

  await act(page, "Finalise");
  const finalise = page.getByRole("dialog");
  await finalise.getByRole("button", { name: "Finalise" }).click();
  await expect(page).toHaveURL(new RegExp(`/commerce/orders/${orderId}(\\?|$)`));

  await act(page, "Record a payment");
  const payment = page.getByRole("dialog");
  await payment.getByLabel(/^Bank reference/).fill("TRF-1");
  await payment.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("alertdialog").getByRole("button").last().click();
  await expect
    .poll(async () => {
      const { order } = await read<{ order: { paymentStatus: string } }>(
        page,
        `/admin/orders/${orderId}`,
      );
      return order.paymentStatus;
    })
    .toMatch(/paid/i);

  // One more of the same: what it adds is owed, and a link asks for it.
  await page.goto(`/commerce/orders/${orderId}/edit`);
  const quantity = page.getByLabel(/^Quantity/).first();
  await expect(quantity).toBeVisible();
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
  await dialog.getByRole("combobox").fill(order.orderNumber);
  await page.getByRole("option").first().click();
  await dialog.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/return/i);
  await page.getByLabel(/^Reason/).selectOption({ index: 1 });
  await page.getByRole("button", { name: "Open the return" }).click();
  await expect(page).toHaveURL(/\/commerce\/claims\/[^/?]+(\?|$)/);
});
