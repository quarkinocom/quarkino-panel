import { act, expect, read, test } from "./support";

test("an entry is written, published and found", async ({ page }) => {
  const title = `Opening hours ${Date.now()}`;
  await page.goto("/content/entries/new");
  await page.getByLabel(/^Content type/).selectOption({ label: "Blog post" });
  await page.getByRole("textbox", { name: /^Title/ }).fill(title);
  await page.getByRole("textbox", { name: /^Slug/ }).fill(`opening-hours-${Date.now()}`);
  await page
    .getByRole("button", { name: /^(Save|Create)/ })
    .last()
    .click();
  await expect(page).toHaveURL(/\/content\/entries\/(?!new)[^/?]+/);
  await act(page, "Publish");
  const dialog = page.locator("[role=dialog], [role=alertdialog]").last();
  await dialog.getByRole("button", { name: /^Publish/ }).click();
  await expect(page.getByText("Published", { exact: true }).first()).toBeVisible();
  // The server searches one language at a time: the entry's own is the one asked for.
  const id = /entries\/([^/?]+)/.exec(page.url())![1]!;
  const { entry } = await read<{ entry: { locale: string } }>(page, `/admin/entries/${id}`);
  await page.goto(`/content/entries?q=${encodeURIComponent(title)}&f.locale=${entry.locale}`);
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
  const from = `/old-page-${Date.now()}`;
  await page.goto("/data/imports/seo.redirects");
  await page.locator("input[type=file]").setInputFiles({
    name: "redirects.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      `sourcePath,target,statusCode,matchKind,enabled,sortOrder,note\n${from},/new-page,301,exact,true,0,Moved\n`,
    ),
  });
  await page.getByRole("button", { name: "Upload and check" }).click();
  await expect(page).toHaveURL(/\/data\/imports\/seo\.redirects\/jobs\/[^/?]+/);
  await page.getByRole("button", { name: "Apply", exact: true }).click();
  const dialog = page.getByRole("alertdialog");
  await dialog.getByRole("textbox").fill("Apply");
  await dialog.getByRole("button", { name: "Apply" }).click();
  await expect(dialog).toHaveCount(0);
  await expect
    .poll(
      async () => {
        const { redirects } = await read<{ redirects: { sourcePath: string }[] }>(
          page,
          "/admin/links/redirects?pageSize=100",
        );
        return redirects.some(({ sourcePath }) => sourcePath === from);
      },
      { timeout: 60_000 },
    )
    .toBe(true);
});

test("a customer's conversation is answered from the desk", async ({ page }) => {
  await page.goto("/engagement/helpdesk");
  const link = page.locator('main a[href*="/engagement/helpdesk/"]:not([href*="settings"])');
  await expect(link.first()).toBeVisible();
  const { conversations } = await read<{
    conversations: { id: string; isOpen: boolean; ticket: { status: string } | null }[];
  }>(page, "/admin/helpdesk/conversations?pageSize=50");
  const open = conversations.find(({ ticket }) => ticket?.status === "OPEN");
  expect(open, "the demo desk has an open ticket").toBeTruthy();
  await page.goto(`/engagement/helpdesk/${open!.id}`);
  const box = page.getByRole("textbox", { name: "Reply to the customer" });
  await box.fill("Your parcel leaves today.");
  await page.getByRole("button", { name: "Send reply" }).click();
  await expect(page.getByRole("log").getByText("Your parcel leaves today.")).toBeVisible();
  await expect(box).toHaveValue("");
});
