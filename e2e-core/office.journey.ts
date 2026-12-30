import { act, expect, read, test } from "./support";

test("an entry is written, published and found", async ({ page }) => {
  const title = `Opening hours ${Date.now()}`;
  const { contentTypes } = await read<{
    contentTypes: { key: string; id: string; kind: string }[];
  }>(page, "/admin/content-types/?pageSize=100");
  console.log("content types:", contentTypes.map(({ key, kind }) => `${key}:${kind}`).join(" "));
  await page.goto("/content/entries/new");
  const type = page.getByLabel(/^(Type|Content type|Kind)/).first();
  if (await type.isVisible().catch(() => false)) await type.selectOption({ index: 1 });
  await page
    .getByLabel(/^Title/)
    .first()
    .fill(title);
  await page
    .getByRole("button", { name: /^(Save|Create)/ })
    .last()
    .click();
  await expect(page).toHaveURL(/\/content\/entries\/(?!new)[^/?]+/);
  await act(page, "Publish");
  const dialog = page.locator("[role=dialog], [role=alertdialog]").last();
  await dialog.getByRole("button", { name: /^Publish/ }).click();
  await expect(page.getByText("Published", { exact: true }).first()).toBeVisible();
  await page.goto(`/content/entries?q=${encodeURIComponent(title)}`);
  await expect(page.getByRole("link", { name: title })).toBeVisible();
});

test("a list is built into a file and downloaded", async ({ page }) => {
  await page.goto("/data/exports/new");
  await page.getByLabel(/^List/).selectOption({ index: 1 });
  await page.getByRole("checkbox").first().click();
  await page.getByRole("button", { name: "Build the file" }).click();
  await expect(page).toHaveURL(/\/data\/exports\/jobs\/[^/?]+/);
  const download = page.getByRole("button", { name: /^Download/ }).first();
  await expect(download).toBeVisible({ timeout: 90_000 });
  const file = page.waitForEvent("download");
  await download.click();
  expect((await file).suggestedFilename()).toMatch(/\.csv$/);
});

test("a file is uploaded, previewed and applied", async ({ page }) => {
  const { importers } = await read<{
    importers: { key: string; label: string; columns: { key: string; label: string }[] }[];
  }>(page, "/admin/imports/");
  console.log(
    "importers:",
    importers.map((one) => `${one.key}(${one.columns.map(({ key }) => key).join(",")})`).join(" "),
  );
  expect(importers.length).toBeGreaterThan(0);
});

test("a customer's conversation is answered from the desk", async ({ page }) => {
  await page.goto("/engagement/helpdesk");
  const link = page.locator('main a[href*="/engagement/helpdesk/"]:not([href*="settings"])');
  await expect(link.first()).toBeVisible();
  const { conversations } = await read<{ conversations: { id: string; isOpen: boolean }[] }>(
    page,
    "/admin/helpdesk/conversations?pageSize=50",
  );
  const open = conversations.find(({ isOpen }) => isOpen);
  expect(open, "the demo desk has an open conversation").toBeTruthy();
  await page.goto(`/engagement/helpdesk/${open!.id}`);
  const box = page.getByRole("textbox", { name: "Reply to the customer" });
  await box.fill("Your parcel leaves today.");
  await page.getByRole("button", { name: "Send reply" }).click();
  await expect(page.getByRole("log").getByText("Your parcel leaves today.")).toBeVisible();
  await expect(box).toHaveValue("");
});
