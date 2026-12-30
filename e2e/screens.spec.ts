import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";

import { addTestStyle, expect, settle, STILL_CSS, test } from "./fixtures";

/**
 * The converted screens in a real browser, on the fixture backend.
 *
 * The states and the requests are held in `tests/screens/`. What is here is
 * what jsdom cannot show: that the menu leads to a page, the page to a record,
 * and that the addresses the accessibility sweep cannot guess pass its rules.
 */
async function passesAxe(page: Page) {
  // A control that has just been enabled is still fading in, and axe would
  // read a contrast nobody sees.
  await addTestStyle(page, STILL_CSS);
  await settle(page);
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
    .analyze();
  expect(violations.map(({ id, nodes }) => [id, nodes.map((node) => node.target)])).toEqual([]);
}

test("a currency is found, opened and edited", async ({ page, consoleErrors }) => {
  await page.goto("/system/currencies");
  await page.getByRole("link", { name: /^Euro\b/ }).click();
  await expect(page).toHaveURL(/\/system\/currencies\/EUR/);
  await expect(page.getByRole("heading", { level: 1, name: "Euro" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "66480.00" })).toBeVisible();
  await passesAxe(page);

  await page.getByRole("link", { name: "Edit", exact: true }).click();
  await expect(page).toHaveURL(/\/system\/currencies\/EUR\/edit/);
  await expect(page.getByLabel("Name")).toHaveValue("Euro");
  await passesAxe(page);

  // What is sent, not what comes back: the panel's server remembers no write.
  const saved = page.waitForRequest((request) => request.method() === "PATCH");
  await page.getByLabel("Name").fill("The euro");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  expect((await saved).postDataJSON()).toMatchObject({ name: "The euro" });
  await expect(page.getByText("Currency saved", { exact: true })).toBeVisible();
  expect(consoleErrors).toEqual([]);
});

test("a place is found in the tree, opened and edited", async ({ page, consoleErrors }) => {
  await page.goto("/system/divisions");
  await page.getByRole("treeitem", { name: "Asia", exact: true }).click();
  await page.getByRole("link", { name: "Open", exact: true }).click();
  await expect(page).toHaveURL(/\/system\/divisions\/div_1(\?|$)/);
  await expect(page.getByRole("heading", { level: 1, name: "Asia" })).toBeVisible();
  await expect(page.getByText("Iran")).toBeVisible();
  await passesAxe(page);

  await page.getByRole("link", { name: "Edit", exact: true }).click();
  await expect(page.getByLabel("Base name")).toHaveValue("Asia");
  await passesAxe(page);

  await page.goto("/system/divisions?tab=packs");
  await page
    .getByRole("button", { name: "See the conflicts: Iran: Tehran neighbourhoods" })
    .click();
  await expect(page.getByText("2 places are already there")).toBeVisible();
  await passesAxe(page);
  expect(consoleErrors).toEqual([]);
});

test("a setting is saved, and its group stays open", async ({ page, consoleErrors }) => {
  await page.goto("/system/settings");
  await page.getByRole("link", { name: "Contact", exact: true }).click();
  await expect(page).toHaveURL(/group=contact/);
  await page.getByLabel("Contact email").fill("shop@example.test");
  await page.getByRole("button", { name: "Save the changes" }).click();
  await expect(page.getByText("Settings saved", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Contact email")).toHaveValue("shop@example.test");
  expect(consoleErrors).toEqual([]);
});

test("a queue's failed job is opened and tried again", async ({ page, consoleErrors }) => {
  await page.goto("/system/instance");
  for (const [tab, seen] of [
    ["Extension points", "kernel.navItems"],
    ["Queues", "media-renditions"],
  ] as const) {
    await page.getByRole("tab", { name: tab }).click();
    await expect(page.getByText(seen).filter({ visible: true }).first()).toBeVisible();
    await passesAxe(page);
  }
  await page.goto("/system/instance/queues/exports");
  await page.getByRole("button", { name: /export\.orders/ }).click();
  await expect(page.getByRole("dialog")).toContainText("ENOSPC");
  await page.getByRole("dialog").getByRole("button", { name: "Retry once" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Retry" }).click();
  await expect(page.getByText("Job back on its queue", { exact: true })).toBeVisible();
  await passesAxe(page);
  expect(consoleErrors).toEqual([]);
});

test("the account page opens every tab", async ({ page, consoleErrors }) => {
  await page.goto("/account");
  for (const [tab, seen] of [
    ["Security", "Work laptop"],
    ["Sessions", "Chrome on Linux"],
    ["Activity", "Signed in"],
    ["Notifications", "Case progress"],
  ] as const) {
    await page.getByRole("tab", { name: tab }).click();
    await expect(page.getByText(seen).filter({ visible: true }).first()).toBeVisible();
    await passesAxe(page);
  }
  expect(consoleErrors).toEqual([]);
});

test("a file is tried against an upload policy", async ({ page, consoleErrors }) => {
  await page.goto("/system/upload-policies/upl_1");
  await expect(page.getByRole("heading", { level: 1, name: "Product gallery" })).toBeVisible();
  await passesAxe(page);
  await page.getByRole("button", { name: "Try a file" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox").nth(0).fill("logo.svg");
  await dialog.getByRole("textbox").nth(1).fill("image/svg+xml");
  await dialog.locator("input").nth(2).fill("900");
  await dialog.locator("form button[type=submit]").click();
  await expect(dialog.getByText("“logo.svg” would not be accepted")).toBeVisible();
  await passesAxe(page);

  await page.goto("/system/upload-policies/upl_1/edit");
  await expect(page.getByRole("textbox", { name: /^Name/ })).toHaveValue("Product gallery");
  await passesAxe(page);
  expect(consoleErrors).toEqual([]);
});

test("a draft of a document is opened from its versions", async ({ page, consoleErrors }) => {
  await page.goto("/system/documents/terms");
  await expect(page.getByText(/^Version 4 takes effect on/)).toBeVisible();
  await passesAxe(page);
  await page.goto("/system/documents/terms/versions/new");
  await expect(page.getByText("Version text")).toBeVisible();
  await passesAxe(page);
  await page.goto("/system/documents/terms/versions/5");
  await expect(page.getByRole("heading", { level: 1, name: "Version 5 · draft" })).toBeVisible();
  await passesAxe(page);
  expect(consoleErrors).toEqual([]);
});

test("a role is opened, and its capabilities changed", async ({ page, consoleErrors }) => {
  await page.goto("/people/roles");
  await page.getByRole("link", { name: /^Content editor/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Content editor" })).toBeVisible();
  await page.goto("/people/roles/role_content_editor/edit");
  await expect(page.getByRole("textbox", { name: /^Name/ })).toHaveValue("Content editor");
  await page.goto("/people/roles/role_content_editor/capabilities");
  const media = page.getByRole("radiogroup", { name: /Manage media/ });
  await media.getByRole("radio", { name: "This organisation" }).click();
  const saved = page.waitForRequest((request) => request.method() === "PUT");
  await page.getByRole("button", { name: "Save capabilities" }).click();
  expect((await saved).postDataJSON()).toEqual({
    capabilities: ["content:manage@own", "menus:manage", "media:manage"],
    // What was read, so a colleague's save in between is refused rather than lost.
    version: "2026-12-01T09:00:00.000Z",
  });
  expect(consoleErrors).toEqual([]);
});

test("a person is opened tab by tab, and edited", async ({ page, consoleErrors }) => {
  await page.goto("/people/users");
  await page.getByRole("link", { name: "Negar Rezaei", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Negar Rezaei" })).toBeVisible();
  await expect(page.getByText("Stock trainee")).toBeVisible();
  await passesAxe(page);
  for (const [tab, seen] of [
    ["Sessions", "Chrome on Android"],
    ["Activity", "Signed in with a password"],
    ["Addresses", "Work"],
    ["History", "Changed: Phone"],
  ] as const) {
    await page.getByRole("tab", { name: tab }).click();
    await expect(page.getByText(seen, { exact: true }).first()).toBeVisible();
    await passesAxe(page);
  }

  await page.goto("/people/users/usr_negar/edit");
  await expect(page.getByLabel("First name")).toHaveValue("Negar");
  await passesAxe(page);
  const saved = page.waitForRequest((request) => request.method() === "PATCH");
  await page.getByLabel("First name").fill("Negin");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  // The email is on the form and never in what it sends.
  expect((await saved).postDataJSON()).toEqual({
    firstName: "Negin",
    lastName: "Rezaei",
    phone: "+989120000000",
    marketingConsent: true,
  });
  expect(consoleErrors).toEqual([]);
});

test("a block is opened from the overview, and lifted", async ({ page, consoleErrors }) => {
  await page.goto("/system/security");
  await expect(page.getByText("More blocks than usual today")).toBeVisible();
  await passesAxe(page);
  await page.getByRole("link", { name: "203.0.113.0/24", exact: true }).click();
  await expect(page.getByText("Repeated panel sign-in tries from one network")).toBeVisible();
  await passesAxe(page);
  await page.getByRole("button", { name: "Lift the block" }).click();
  const lifted = page.waitForRequest((request) => request.method() === "POST");
  await page.getByRole("dialog").getByRole("button", { name: "Lift", exact: true }).click();
  expect((await lifted).url()).toContain("/admin/security/ip-blocks/blk_1/lift");
  await expect(page.getByText("Block lifted", { exact: true })).toBeVisible();
  expect(consoleErrors).toEqual([]);
});

test("a taxonomy is opened, a term is edited, and the form pages open", async ({
  page,
  consoleErrors,
}) => {
  await page.goto("/content/taxonomy");
  await page.getByRole("link", { name: "Store categories" }).click();
  await expect(page.getByRole("tree")).toBeVisible();
  await passesAxe(page);
  await page.goto("/content/taxonomy/tax_cat/edit");
  await expect(page.getByLabel("Name")).toHaveValue("Store categories");
  await passesAxe(page);
  await page.goto("/content/taxonomy/tax_cat/terms/new");
  await passesAxe(page);
  await page.goto("/content/taxonomy/tax_cat/terms/term_pans");
  await expect(page.getByLabel("Name")).toHaveValue("Pans");
  const saved = page.waitForRequest((request) => request.method() === "PATCH");
  await page.getByLabel("Name").fill("Frying pans");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  expect((await saved).postDataJSON()).toMatchObject({ name: "Frying pans" });
  expect(consoleErrors).toEqual([]);
});

test("a menu is opened as a tree and its settings page opens", async ({ page, consoleErrors }) => {
  await page.goto("/content/menus");
  await page.getByRole("link", { name: "Main menu" }).click();
  await expect(page.getByRole("tree")).toBeVisible();
  await passesAxe(page);
  await page.goto("/content/menus/menu_main/edit");
  await expect(page.getByLabel("Name")).toHaveValue("Main menu");
  await passesAxe(page);
  expect(consoleErrors).toEqual([]);
});

test("a lead is opened and its page reads without errors", async ({ page, consoleErrors }) => {
  await page.goto("/engagement/submissions");
  await page.getByRole("link", { name: /^Sample Sender/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await passesAxe(page);
  expect(consoleErrors).toEqual([]);
});

test("a form is opened with its questions and a question's page opens", async ({
  page,
  consoleErrors,
}) => {
  await page.goto("/engagement/forms");
  await page.getByRole("link", { name: "Request a quote" }).click();
  await expect(page.getByLabel(/^Title/)).toHaveValue("Request a quote");
  await passesAxe(page);
  await page.goto("/engagement/forms/fields/ff_kind");
  await expect(page.getByLabel(/^Label/).first()).toHaveValue("Kind of request");
  await passesAxe(page);
  expect(consoleErrors).toEqual([]);
});

test("a layout template is opened and drawn row by row", async ({ page, consoleErrors }) => {
  await page.goto("/content/layout-templates");
  await page.getByRole("link", { name: /^Product story/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText(/Row 1/)).toBeVisible();
  await passesAxe(page);
  expect(consoleErrors).toEqual([]);
});

test("a file of the library is opened, described and looked for among the unused", async ({
  page,
  consoleErrors,
}) => {
  await page.goto("/content/media");
  await page.getByRole("link", { name: "banner-home.jpg", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "banner-home.jpg" })).toBeVisible();
  await expect(page.getByText("A shop window in autumn")).toBeVisible();
  await passesAxe(page);
  for (const [tab, seen] of [
    ["Sizes", "200×200"],
    ["Usages", "ent_7Q2K"],
  ] as const) {
    await page.getByRole("tab", { name: tab }).click();
    await expect(page.getByText(seen, { exact: true }).first()).toBeVisible();
    await passesAxe(page);
  }
  await page.goto("/content/media/med_1/edit");
  await expect(
    page.getByText("Describe banner-home.jpg").filter({ visible: true }).first(),
  ).toBeVisible();
  await passesAxe(page);
  await page.goto("/content/media/unused");
  await expect(page.getByText("The text search was not complete")).toBeVisible();
  await passesAxe(page);
  expect(consoleErrors).toEqual([]);
});

test("one of the organisation's own people is found, and leads to their orders", async ({
  page,
  consoleErrors,
}) => {
  await page.goto("/people/people");
  await page.getByRole("link", { name: /^Negar Rezaei/ }).click();
  await expect(page).toHaveURL(/\/people\/people\/usr_negar/);
  await expect(page.getByRole("heading", { level: 1, name: "Negar Rezaei" })).toBeVisible();
  await passesAxe(page);
  await page.getByRole("link", { name: "Open: Orders" }).click();
  await expect(page.getByText("Only one person’s records are shown.")).toBeVisible();
  await passesAxe(page);
  expect(consoleErrors).toEqual([]);
});

test("the pages of redirects, broken addresses, checks and short links open", async ({
  page,
  consoleErrors,
}) => {
  await page.goto("/content/links");
  await page.getByRole("link", { name: "/winter-sale", exact: true }).click();
  await expect(page.getByText("This rule is paused")).toBeVisible();
  await passesAxe(page);
  for (const [address, seen] of [
    ["redirects/red_2/edit", "Edit /blog/*"],
    ["checks/lcr_1", "What was read"],
    ["short/shl_1", "Clicks per day · last 30 days"],
    ["short/shl_1/edit", "Edit /s/spring"],
  ] as const) {
    await page.goto(`/content/links/${address}`);
    await expect(page.getByText(seen).filter({ visible: true }).first()).toBeVisible();
    await passesAxe(page);
  }
  await page.goto("/content/links/not-found");
  await page.getByRole("button", { name: "/products/old-item", exact: true }).click();
  await expect(page.getByRole("dialog").getByLabel(/^To/)).toBeVisible();
  await passesAxe(page);
  expect(consoleErrors).toEqual([]);
});

test("the pages of a content type, its fields and its sale rules open", async ({
  page,
  consoleErrors,
}) => {
  await page.goto("/content/types");
  await // The name's link carries the type's description too.
  await page.getByRole("link", { name: /^Product What the shop sells/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Product" })).toBeVisible();
  await expect(page.getByRole("rowheader", { name: /^Shipping weight/ })).toBeVisible();
  await passesAxe(page);
  for (const [address, seen] of [
    ["cty_1/settings", "Product settings"],
    ["cty_1/sale-rules", "Purchase limits"],
    ["fields/cfd_3/edit", "Edit field “Colour”"],
    ["field-sets/fst_1", "One change, everywhere"],
    ["field-sets/fst_1/edit", "Edit set “Address”"],
  ] as const) {
    await page.goto(`/content/types/${address}`);
    await expect(page.getByText(seen).filter({ visible: true }).first()).toBeVisible();
    await passesAxe(page);
  }
  expect(consoleErrors).toEqual([]);
});

test("a missing translation is written, and the pages of the machine's text open", async ({
  page,
  consoleErrors,
}) => {
  await page.goto("/content/translation?language=en&kind=coupon");
  await expect(page.getByRole("cell", { name: "1 of 3 · 33%" })).toBeVisible();
  await passesAxe(page);
  await page.getByRole("link", { name: "Translate: cpn_81A" }).click();
  await expect(page).toHaveURL(/records\/coupon\/cpn_81A\?language=en/);
  await passesAxe(page);
  const saved = page.waitForRequest((request) => request.method() === "PUT");
  await page.getByLabel("Description in English").fill("Ten per cent off");
  await page.getByRole("button", { name: "Save translation" }).click();
  expect((await saved).postDataJSON()).toEqual({
    locale: "en",
    values: { description: "Ten per cent off" },
  });
  for (const [address, seen] of [
    ["records/specKey/spk_1?language=en", "Option labels in English"],
    ["review/ent_21", "Source next to machine text"],
    ["glossary", "Always unchanged"],
    ["memory", "Free delivery"],
    ["runs/blk_1", "Quoted at start"],
  ] as const) {
    await page.goto(`/content/translation/${address}`);
    await expect(page.getByText(seen).filter({ visible: true }).first()).toBeVisible();
    await passesAxe(page);
  }
  expect(consoleErrors).toEqual([]);
});

test("an entry is found, read, edited, laid out and compared", async ({ page, consoleErrors }) => {
  await page.goto("/content/entries");
  await page.getByRole("link", { name: /^Spring collection/ }).click();
  await expect(page).toHaveURL(/\/content\/entries\/ent_1(\?|$)/);
  await expect(page.getByRole("heading", { level: 1, name: "Spring collection" })).toBeVisible();
  await expect(page.getByText("What is new this spring, and how it was made.")).toBeVisible();
  await passesAxe(page);
  for (const [tab, seen] of [
    ["Specs", "180 g/m²"],
    ["Prices", "Wholesale, toman"],
    ["Translations", "Persian"],
    ["References", "Summer plans"],
  ] as const) {
    await page.getByRole("tab", { name: tab, exact: true }).click();
    await expect(page.getByText(seen).filter({ visible: true }).first()).toBeVisible();
    await passesAxe(page);
  }
  for (const [address, seen] of [
    ["ent_1/layout", "Layout of “Spring collection”"],
    ["ent_1/versions", "Versions of “Spring collection”"],
    ["trash", "Winter sale"],
  ] as const) {
    await page.goto(`/content/entries/${address}`);
    await expect(page.getByText(seen).filter({ visible: true }).first()).toBeVisible();
    await passesAxe(page);
  }

  await page.goto("/content/entries/ent_1/edit");
  const title = page.getByRole("textbox", { name: /^Title/ });
  await expect(title).toHaveValue("Spring collection");
  await passesAxe(page);
  const saved = page.waitForRequest((request) => request.method() === "PATCH");
  await title.fill("Spring, at last");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  // Only what was changed, and which version it was changed from.
  expect((await saved).postDataJSON()).toEqual({
    title: "Spring, at last",
    version: "2026-06-10T09:00:00.000Z",
  });
  await expect(page.getByText("Entry saved", { exact: true })).toBeVisible();
  expect(consoleErrors).toEqual([]);
});

test("an entry's body is written with a heading, a list and a picture from the library", async ({
  page,
  consoleErrors,
}) => {
  await page.goto("/content/entries/ent_1/edit");
  const body = page.getByRole("textbox", { name: /^Body/ });
  await expect(body).toContainText("Light cotton in five colours.");
  const toolbar = page.getByRole("toolbar", { name: "Formatting" });
  await passesAxe(page);

  // A heading: typed, then given its style from the menu.
  await body.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("Spring notes");
  await toolbar.getByRole("button", { name: /Paragraph style$/ }).click();
  await page.getByRole("menuitem", { name: "Heading 2" }).click();
  await body.locator("h2").click();
  await page.keyboard.press("End");

  // A list, by the toolbar, and out of it again.
  await page.keyboard.press("Enter");
  await page.keyboard.type("Cotton");
  await toolbar.getByRole("button", { name: "Bulleted list" }).click();
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Linen");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");

  // A picture the library already has, with the description it already holds.
  await toolbar.getByRole("button", { name: "Insert image" }).click();
  const dialog = page.getByRole("dialog", { name: "Insert a picture" });
  await dialog.getByRole("button", { name: "banner-home.jpg" }).click();
  await expect(dialog.getByRole("textbox", { name: /^Description/ })).toHaveValue(
    "A shop window in autumn",
  );
  await passesAxe(page);
  await dialog.getByRole("button", { name: "Insert", exact: true }).click();
  await expect(body.getByRole("img", { name: "A shop window in autumn" })).toBeVisible();

  // The panel's server remembers no write, so the entry it is asked for next is
  // answered with what was sent — which is what a backend that kept it says.
  let sent: { data?: Record<string, unknown> } | null = null;
  await page.route(/\/api\/backend\/admin\/entries\/ent_1(\?|$)/, async (route) => {
    // Kept before it goes on, so no read that follows the write can be ahead of it.
    if (route.request().method() === "PATCH") sent = route.request().postDataJSON();
    if (route.request().method() !== "GET" || !sent) return route.fallback();
    const response = await route.fetch();
    const json = (await response.json()) as { entry: { data: Record<string, unknown> } };
    json.entry.data = { ...json.entry.data, ...sent.data };
    await route.fulfill({ response, json });
  });
  const saved = page.waitForRequest((request) => request.method() === "PATCH");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  const written = (await saved).postDataJSON() as { data?: Record<string, unknown> };
  const html = String(written.data?.body);
  expect(html).toContain("<h2>Spring notes</h2>");
  expect(html).toContain("<ul><li><p>Cotton</p></li><li><p>Linen</p></li></ul>");
  expect(html).toMatch(/<img src="\/images\/cards\/card-01\.png" alt="A shop window in autumn"/);
  await expect(page.getByText("Entry saved", { exact: true })).toBeVisible();

  // And the entry's page reads it as it was written.
  await expect(page).toHaveURL(/\/content\/entries\/ent_1(\?|$)/);
  await expect(page.getByRole("heading", { name: "Spring notes" })).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "Linen" })).toBeVisible();
  await expect(page.getByRole("img", { name: "A shop window in autumn" })).toBeVisible();
  await passesAxe(page);
  expect(consoleErrors).toEqual([]);
});

test("a campaign is opened from the list, and edited", async ({ page, consoleErrors }) => {
  await page.goto("/commerce/campaigns");
  await page.getByRole("link", { name: /^Winter night sale/ }).click();
  await expect(page).toHaveURL(/\/commerce\/campaigns\/cmp_yalda\/edit/);
  await expect(page.getByLabel("Name")).toHaveValue("Winter night sale");
  await passesAxe(page);
  const saved = page.waitForRequest((request) => request.method() === "PATCH");
  await page.getByLabel("Name").fill("Winter sale");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  expect((await saved).postDataJSON()).toMatchObject({ name: "Winter sale", value: 1250 });
  expect(consoleErrors).toEqual([]);
});

test("stock is recorded, and a stocktake opened and counted", async ({ page, consoleErrors }) => {
  await page.goto("/commerce/inventory");
  await page
    .getByRole("link", { name: /^Cotton T-shirt/ })
    .first()
    .click();
  await expect(page.getByRole("heading", { level: 1, name: "Product units" })).toBeVisible();
  await expect(page.getByText("TS-BLK-M")).toBeVisible();
  await passesAxe(page);

  await page.goto("/commerce/inventory/products/ent_shirt/units/unit_m/edit");
  await expect(page.getByLabel("Code", { exact: true })).toHaveValue("TS-BLK-M");
  await passesAxe(page);

  await page.goto("/commerce/inventory/stocktakes/stk_back");
  await expect(page.getByRole("heading", { level: 1, name: "Back room" })).toBeVisible();
  await expect(page.getByText("MUG-01")).toBeVisible();
  await passesAxe(page);

  await page.goto("/commerce/inventory/stocktakes/stk_back/count");
  await page.getByLabel("Code or scan").fill("HP-WHT");
  await page.getByLabel("On the shelf").fill("5");
  await page.getByRole("button", { name: "Add to the queue" }).click();
  await expect(page.getByRole("button", { name: "Send 1 count" })).toBeVisible();
  await page.reload();
  const counted = page.waitForRequest((request) => request.method() === "PUT");
  await page.getByRole("button", { name: "Send 1 count" }).click();
  expect((await counted).postDataJSON()).toEqual({
    counts: [
      {
        productUnitId: "unit_headphones",
        countedQuantity: 5,
        note: null,
        countedAt: expect.any(String),
      },
    ],
  });
  await passesAxe(page);

  await page.goto("/commerce/inventory/items/SN-4821-7730");
  await expect(page.getByText("QK-10377")).toBeVisible();
  await passesAxe(page);
  expect(consoleErrors).toEqual([]);
});

test("a method, a zone and a carrier are opened, and a fee is changed", async ({
  page,
  consoleErrors,
}) => {
  await page.goto("/commerce/shipping");
  await page.getByRole("link", { name: /^Store courier/ }).click();
  await expect(page).toHaveURL(/\/commerce\/shipping\/methods\/mth_courier/);
  await expect(page.getByRole("heading", { level: 1, name: "Store courier" })).toBeVisible();
  for (const [tab, seen] of [
    ["Rates", "Whole country"],
    ["Calendar and slots", "Asia/Tehran"],
    ["Next days", "3 of 8"],
  ] as const) {
    await page.getByRole("tab", { name: tab, exact: true }).click();
    await expect(page.getByText(seen).filter({ visible: true }).first()).toBeVisible();
    await passesAxe(page);
  }

  await page.goto("/commerce/shipping/methods/mth_courier/edit");
  await expect(page.getByRole("textbox", { name: /^Title/ })).toHaveValue("Store courier");
  await passesAxe(page);
  await page.goto("/commerce/shipping/zones/zon_country/edit");
  await expect(page.getByRole("textbox", { name: /^Name/ })).toHaveValue("Whole country");
  await passesAxe(page);
  await page.goto("/commerce/shipping/carriers/car_sample");
  await expect(page.getByRole("heading", { level: 1, name: "Sample carrier" })).toBeVisible();
  await passesAxe(page);
  await page.goto("/commerce/shipping/carriers/car_sample/edit");
  await expect(page.getByRole("textbox", { name: /^Name/ })).toHaveValue("Sample carrier");
  await passesAxe(page);

  await page.goto("/commerce/shipping");
  await page.getByRole("tab", { name: "Rates", exact: true }).click();
  const row = page.getByRole("row", { name: /Store courier.*Tehran/ });
  await expect(row).toBeVisible();
  await passesAxe(page);
  await row.getByRole("button").click();
  await page.getByRole("menuitem", { name: "Change fee" }).click();
  await page.getByRole("dialog").getByRole("textbox", { name: /^Fee/ }).fill("50000");
  const saved = page.waitForRequest((request) => request.method() === "PATCH");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  expect((await saved).postDataJSON()).toEqual({ amountMinor: 50000, currencyCode: "IRT" });
  expect(consoleErrors).toEqual([]);
});

test("a spec form is opened, and a key of it changed", async ({ page, consoleErrors }) => {
  await page.goto("/content/spec-forms");
  await page.getByRole("link", { name: "Kitchenware", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Kitchenware" })).toBeVisible();
  await expect(page.getByText("Body material")).toBeVisible();
  await passesAxe(page);

  await page.goto("/content/spec-forms/spf_kitchen/keys/new?group=spg_material");
  await expect(page.getByLabel("Group", { exact: true })).toHaveValue("spg_material");
  await passesAxe(page);

  await page.goto("/content/spec-forms/spf_kitchen/groups/spg_size/keys/spk_diameter");
  await expect(page.getByRole("textbox", { name: /^Label/ })).toHaveValue("Diameter");
  await passesAxe(page);
  const saved = page.waitForRequest((request) => request.method() === "PATCH");
  await page.getByRole("textbox", { name: /^Unit/ }).fill("mm");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  // Only what changed goes with the name and the switch.
  expect((await saved).postDataJSON()).toEqual({ label: "Diameter", isActive: true, unit: "mm" });
  expect(consoleErrors).toEqual([]);
});

test("a channel is tried once, and an event’s route and text are opened", async ({
  page,
  consoleErrors,
}) => {
  await page.goto("/system/notifications");
  await page.getByRole("link", { name: /^Pattern SMS/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Pattern SMS" })).toBeVisible();
  await passesAxe(page);
  await page.getByRole("button", { name: "Send a test" }).click();
  const dialog = page.getByRole("dialog");
  // Who gets it is said before anything goes out.
  await expect(dialog.getByText(/to your own verified address: the account \S+@/)).toBeVisible();
  await dialog.getByRole("button", { name: "Send to me" }).click();
  await expect(dialog.getByText("Test sent")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Send to me" })).toHaveCount(0);

  // What was sent, and each try at it.
  await page.goto("/system/notifications/deliveries");
  await page
    .getByRole("row", { name: /Failed/ })
    .getByRole("button", { name: "order.placed", exact: true })
    .click();
  await expect(dialog.getByText("The gateway did not answer.")).toBeVisible();
  await passesAxe(page);

  await page.goto("/system/notifications/channels/ntc_mail/edit");
  await expect(page.getByLabel("Password", { exact: true })).toHaveValue("");
  await passesAxe(page);

  await page.goto("/system/notifications/events/order.placed");
  await expect(page.getByRole("heading", { name: "SMS · User" })).toBeVisible();
  await passesAxe(page);

  await page.goto(
    "/system/notifications/events/order.placed/templates/email?audience=USER&locale=en",
  );
  await expect(page.getByRole("textbox", { name: /^Subject/ })).toHaveValue(
    "Order {{orderNumber}}",
  );
  await passesAxe(page);

  await page.goto("/system/notifications/reminders/order.unpaid");
  await expect(page.getByRole("heading", { level: 1, name: "Unpaid order" })).toBeVisible();
  await passesAxe(page);
  expect(consoleErrors).toEqual([]);
});

test("an order is opened tab by tab", async ({ page, consoleErrors }) => {
  await page.goto("/commerce/orders");
  await page.getByRole("link", { name: /^Hossein Moradi/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Order QK-10481" })).toBeVisible();
  await expect(page.getByText("Oak bookshelf")).toBeVisible();
  await passesAxe(page);
  for (const [tab, seen] of [
    ["Payments", "link_live"],
    ["Invoices", "No invoice has been issued"],
    ["Timeline", "Nothing has happened yet"],
    ["Closing", "It has never been reopened"],
  ] as const) {
    await page.getByRole("tab", { name: tab }).click();
    await expect(page.getByText(seen, { exact: true }).first()).toBeVisible();
    await passesAxe(page);
  }

  await page.goto("/commerce/orders/ord_1");
  await page.getByRole("button", { name: "Move to…" }).click();
  await page.getByRole("radio", { name: "Hand to the courier" }).click();
  await passesAxe(page);
  const moved = page.waitForRequest((request) => request.method() === "PATCH");
  await page.getByRole("dialog").getByRole("button", { name: "Move", exact: true }).click();
  expect((await moved).postDataJSON()).toEqual({
    status: "handed_to_courier",
    // The state the order was read in, so a move made meanwhile is refused.
    expectedState: "paid",
  });
  await expect(page.getByText("The order was moved", { exact: true })).toBeVisible();
  expect(consoleErrors).toEqual([]);
});

test("a draft is started, and written on from the version it was read with", async ({
  page,
  consoleErrors,
}) => {
  await page.goto("/commerce/orders/new");
  await page.getByRole("combobox", { name: /^Find a customer/ }).fill("negar");
  await page.getByRole("option", { name: /Negar Rezaei/ }).click();
  await page.getByRole("combobox", { name: /^Find a piece/ }).fill("lamp");
  await page.getByRole("option", { name: /Brass desk lamp/ }).click();
  await expect(page.getByLabel("Quantity of Brass desk lamp")).toBeVisible();
  await passesAxe(page);

  // Not sent: the panel's server would not remember the draft it leads to.
  await page.goto("/commerce/orders/drafts/ord_draft");
  await expect(page.getByText("Engraving")).toBeVisible();
  await passesAxe(page);
  await page.getByRole("tab", { name: "Delivery and codes" }).click();
  await passesAxe(page);
  // The address has one too, above the courier's.
  await page.getByRole("button", { name: "Change", exact: true }).last().click();
  await page.getByLabel(/^Method/).selectOption("mth_post");
  await passesAxe(page);
  const sent = page.waitForRequest((request) => request.method() === "PUT");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  expect((await sent).headers()["if-match"]).toBe("5");
  await expect(page.getByText("Courier saved", { exact: true })).toBeVisible();
  await page.getByRole("tab", { name: "Origin and emails" }).click();
  await passesAxe(page);

  await page.goto("/commerce/orders/ord_2/edit");
  await expect(page.getByRole("button", { name: "Remove Assembly at home" })).toBeVisible();
  await passesAxe(page);
  expect(consoleErrors).toEqual([]);
});

test("an invoice is read and saved as a file", async ({ page, consoleErrors }) => {
  await page.goto("/commerce/orders/invoices");
  await passesAxe(page);
  await page
    .getByRole("row", { name: /INV-2026-000790/ })
    .getByRole("link")
    .click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Invoice INV-2026-000790" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "CN-2026-000031" })).toBeVisible();
  await passesAxe(page);
  await page.goto("/commerce/orders/invoices/doc_1");
  const saved = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF" }).click();
  expect((await saved).suggestedFilename()).toBe("INV-2026-000812.pdf");
  await page.getByRole("tab", { name: "Files" }).click();
  await expect(page.getByText("Failed", { exact: true })).toBeVisible();
  await passesAxe(page);
  expect(consoleErrors).toEqual([]);
});

test("the order workflow is read state by state, and a move is edited", async ({
  page,
  consoleErrors,
}) => {
  await page.goto("/commerce/order-workflow");
  // The graph: the states in order, then every move from one to another.
  await expect(page.getByRole("list", { name: "The states, in order" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Cancel the order/ })).toHaveAttribute(
    "href",
    "/commerce/order-workflow/move?key=cancel_unpaid",
  );
  await passesAxe(page);
  for (const tab of ["States", "Moves", "Effects"]) {
    await page.getByRole("tab", { name: tab }).click();
    await passesAxe(page);
  }
  await page.goto("/commerce/order-workflow/move?key=hand_to_courier");
  await expect(page.getByRole("textbox", { name: /^Button label/ })).toHaveValue(
    "Hand to the courier",
  );
  await passesAxe(page);
  const saved = page.waitForRequest((request) => request.method() === "PUT");
  await page.getByRole("textbox", { name: /^Button label/ }).fill("Give to the courier");
  await page.getByRole("button", { name: "Save move" }).click();
  expect((await saved).postDataJSON()).toMatchObject({
    key: "hand_to_courier",
    label: "Give to the courier",
    effectKeys: ["effect.snapshot_tracking"],
  });
  await expect(page.getByText("Move saved", { exact: true })).toBeVisible();
  await page.goto("/commerce/order-workflow/state?key=at_workshop");
  await expect(page.getByRole("textbox", { name: /^Name/ })).toHaveValue("At the workshop");
  await passesAxe(page);
  expect(consoleErrors).toEqual([]);
});

test("a case is opened from the list", async ({ page, consoleErrors }) => {
  await page.goto("/engagement/cases");
  await passesAxe(page);
  await page.getByRole("link", { name: /Scholarship programme/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "CASE-9HB4ZQ2N" })).toBeVisible();
  await expect(page.getByText("The second page is missing")).toBeVisible();
  await passesAxe(page);
  expect(consoleErrors).toEqual([]);
});

test("a case's document is reviewed from the queue", async ({ page, consoleErrors }) => {
  await page.goto("/engagement/cases/documents");
  await passesAxe(page);
  await page.getByRole("button", { name: "Identity", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("Identity · CASE-9HB4ZQ2N");
  await passesAxe(page);
  expect(consoleErrors).toEqual([]);
});

test("a webhook is opened from the list", async ({ page, consoleErrors }) => {
  await page.goto("/system/webhooks");
  await passesAxe(page);
  await page.getByRole("link", { name: /^https:\/\/receiver-wh_1/ }).click();
  await expect(page).toHaveURL(/\/system\/webhooks\/wh_1/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await passesAxe(page);
  expect(consoleErrors).toEqual([]);
});

test("a return is opened from the queue", async ({ page, consoleErrors }) => {
  await page.goto("/commerce/claims");
  await passesAxe(page);
  await page
    .getByRole("row", { name: /RT-2041/ })
    .getByRole("link")
    .click();
  await expect(page).toHaveURL(/\/commerce\/claims\/clm_2041/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await passesAxe(page);
  expect(consoleErrors).toEqual([]);
});

test("a payment method is found, opened and edited", async ({ page, consoleErrors }) => {
  await page.goto("/commerce/payment-methods");
  await page.getByRole("link", { name: /^Bank transfer/ }).click();
  await expect(page).toHaveURL(/\/commerce\/payment-methods\/pm_transfer(\?.*)?$/);
  await expect(page.getByRole("heading", { level: 1, name: "Bank transfer" })).toBeVisible();
  await passesAxe(page);

  await page.getByRole("link", { name: "Edit", exact: true }).click();
  await expect(page).toHaveURL(/\/commerce\/payment-methods\/pm_transfer\/edit(\?.*)?$/);
  await expect(page.getByLabel(/^Title/)).toHaveValue("Bank transfer");
  await passesAxe(page);
  expect(consoleErrors).toEqual([]);
});

test("a collection is opened, its members read and its details edited", async ({
  page,
  consoleErrors,
}) => {
  await page.goto("/content/collections");
  await page.getByRole("link", { name: /^Start here/ }).click();
  await expect(page).toHaveURL(/\/content\/collections\/col_start(\?.*)?$/);
  await expect(page.getByRole("heading", { level: 1, name: "Start here" })).toBeVisible();
  await expect(page.getByText("Spring collection").first()).toBeVisible();
  await passesAxe(page);

  await page.goto("/content/collections/col_start/edit");
  await expect(page.getByLabel(/^Title/)).toHaveValue("Start here");
  await passesAxe(page);
  expect(consoleErrors).toEqual([]);
});

test("a membership plan is opened and edited, and the categories are listed", async ({
  page,
  consoleErrors,
}) => {
  await page.goto("/commerce/membership-plans");
  await page.getByRole("link", { name: /^Gold, monthly/ }).click();
  await expect(page).toHaveURL(/\/commerce\/membership-plans\/plan_gold(\?.*)?$/);
  await expect(page.getByRole("heading", { level: 1, name: "Gold, monthly" })).toBeVisible();
  await passesAxe(page);

  await page.goto("/commerce/membership-plans/plan_gold/edit");
  await expect(page.getByRole("textbox", { name: /^Name/ })).toHaveValue("Gold, monthly");
  await passesAxe(page);

  await page.goto("/commerce/membership-plans/categories");
  await expect(page.getByText("customer-club")).toBeVisible();
  expect(consoleErrors).toEqual([]);
});

test("a customer group is opened and edited, and a price list is opened", async ({
  page,
  consoleErrors,
}) => {
  await page.goto("/commerce/customer-groups");
  await page
    .getByRole("link", { name: /^Wholesale/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/commerce\/customer-groups\/grp_wholesale(\?.*)?$/);
  await expect(page.getByRole("heading", { level: 1, name: "Wholesale" })).toBeVisible();
  await passesAxe(page);

  await page.goto("/commerce/customer-groups/grp_wholesale/edit");
  await expect(page.getByRole("textbox", { name: /^Name/ })).toHaveValue("Wholesale");
  await passesAxe(page);

  await page.goto("/commerce/customer-groups/price-lists");
  await page.getByRole("link", { name: /^Wholesale, toman/ }).click();
  await expect(page).toHaveURL(/\/commerce\/customer-groups\/price-lists\/pl_wholesale(\?.*)?$/);
  await expect(page.getByRole("textbox", { name: /^Name/ })).toHaveValue("Wholesale, toman");
  await passesAxe(page);
  expect(consoleErrors).toEqual([]);
});

test("a coupon code is opened and edited", async ({ page, consoleErrors }) => {
  await page.goto("/commerce/coupons");
  await page.getByRole("link", { name: "YALDA20", exact: true }).click();
  await expect(page).toHaveURL(/\/commerce\/coupons\/cpn_yalda(\?.*)?$/);
  await expect(page.getByRole("heading", { level: 1, name: "YALDA20" })).toBeVisible();
  await passesAxe(page);

  await page.goto("/commerce/coupons/cpn_yalda/edit");
  await expect(page.getByRole("textbox", { name: "Code", exact: true })).toHaveValue("YALDA20");
  await passesAxe(page);
  expect(consoleErrors).toEqual([]);
});

test("the tax hub opens a rate and a zone to edit", async ({ page, consoleErrors }) => {
  await page.goto("/commerce/tax");
  await expect(page.getByRole("heading", { level: 1, name: "Tax" })).toBeVisible();
  await expect(page.getByText("VAT 2026").first()).toBeVisible();
  await passesAxe(page);

  await page.goto("/commerce/tax/rates/rat_2026");
  await expect(page.getByRole("heading", { level: 1, name: "VAT 2026" })).toBeVisible();
  await passesAxe(page);

  await page.goto("/commerce/tax/zones/zon_home");
  await expect(page.getByRole("textbox", { name: "Name", exact: true })).toHaveValue("Home");
  await passesAxe(page);
  expect(consoleErrors).toEqual([]);
});

test("the dashboard is arranged, and saved as it was arranged", async ({ page, consoleErrors }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Revenue", exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "Needs action" })).toBeVisible();
  await passesAxe(page);

  await page.getByRole("button", { name: "Customize", exact: true }).click();
  await page.getByRole("button", { name: "Add New signups", exact: true }).click();
  await expect(page.getByRole("heading", { name: "New signups", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Take Orders by status off", exact: true }).click();
  await passesAxe(page);

  const saved = page.waitForRequest((request) => request.method() === "PUT");
  await page.getByRole("button", { name: "Save layout", exact: true }).click();
  const { widgets } = (await saved).postDataJSON() as { widgets: { widgetKey: string }[] };
  const keys = widgets.map(({ widgetKey }) => widgetKey);
  expect(keys).toContain("users.signups");
  expect(keys).not.toContain("orders.by_status");
  await expect(page.getByText("Layout saved", { exact: true })).toBeVisible();
  expect(consoleErrors).toEqual([]);
});

test("a report is run, opened and sent regularly", async ({ page, consoleErrors }) => {
  await page.goto("/data/reports");
  await page.getByRole("link", { name: /^Best sellers/ }).click();
  await expect(page.getByRole("heading", { name: "Best sellers", exact: true })).toBeVisible();
  await expect(page.getByRole("table", { name: "Best sellers" })).toBeVisible();
  await passesAxe(page);
  await page.getByRole("button", { name: "Records behind Orders: 41" }).click();
  await expect(page.getByRole("dialog").getByText("Q-1000", { exact: true })).toBeVisible();
  await passesAxe(page);
  await page.keyboard.press("Escape");

  await page.goto("/data/reports/schedules/rsc_weekly");
  await expect(page.getByRole("heading", { level: 1, name: "Weekly revenue" })).toBeVisible();
  await passesAxe(page);
  await page.goto("/data/reports/schedules/rsc_weekly/edit");
  await expect(page.getByLabel(/^Name/)).toHaveValue("Weekly revenue");
  await passesAxe(page);
  const saved = page.waitForRequest((request) => request.method() === "PUT");
  await page.getByLabel(/^Name/).fill("Monday revenue");
  await page.getByRole("button", { name: "Save the whole schedule", exact: true }).click();
  expect((await saved).postDataJSON()).toMatchObject({
    name: "Monday revenue",
    cadence: "WEEKLY",
    recipientIds: ["usr_amir"],
  });
  expect(consoleErrors).toEqual([]);
});

test("a label is made, and a record's notes and changes are read", async ({
  page,
  consoleErrors,
}) => {
  await page.goto("/system/labels");
  await page.getByRole("button", { name: "New label", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel(/^Name/).fill("Disputed");
  await dialog.getByLabel(/^Key/).fill("disputed");
  await passesAxe(page);
  // What is sent, not what comes back: the panel's server remembers no write.
  const made = page.waitForRequest((request) => request.method() === "POST");
  await dialog.getByRole("button", { name: "Create label", exact: true }).click();
  expect((await made).postDataJSON()).toMatchObject({ name: "Disputed", key: "disputed" });
  await expect(page.getByText("Label created", { exact: true })).toBeVisible();

  await page.goto("/system/records/order/ord_1");
  await expect(page.getByText("Handed to the courier", { exact: true })).toBeVisible();
  await passesAxe(page);
  await page.getByRole("tab", { name: "Internal remarks" }).click();
  await expect(page.getByText("I will hold the parcel.", { exact: true })).toBeVisible();
  await passesAxe(page);

  await page.goto("/system/history");
  await page.getByLabel(/^Record type/).selectOption("setting");
  await page.getByLabel(/^Field/).fill("value");
  await page.getByLabel(/^Value/).fill("45");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page.getByRole("link", { name: "cart_hold_minutes" }).click();
  await expect(page).toHaveURL(/\/system\/records\/setting\/cart_hold_minutes(\?|$)/);
  await expect(page.getByRole("table", { name: "Field history" })).toBeVisible();
  await passesAxe(page);
  expect(consoleErrors).toEqual([]);
});

test("a deposit is opened from the list, and its money is in the currency it came with", async ({
  page,
  consoleErrors,
}) => {
  await page.goto("/commerce/wallet-deposits");
  await passesAxe(page);
  await page
    .getByRole("link", { name: /^Ali Nouri/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/commerce\/wallet-deposits\/dep_2(\?.*)?$/);
  await expect(page.getByRole("heading", { level: 1, name: /€12\.50/ })).toBeVisible();
  await passesAxe(page);
  expect(consoleErrors).toEqual([]);
});

test("a top-up product is opened, and what it sells is in its own currencies", async ({
  page,
  consoleErrors,
}) => {
  await page.goto("/commerce/wallet-top-up-products");
  await passesAxe(page);
  await page.getByRole("link", { name: /^10 euro credit/ }).click();
  await expect(page).toHaveURL(/\/commerce\/wallet-top-up-products\/eur-10(\?.*)?$/);
  await expect(page.getByText("€10.00")).toBeVisible();
  await expect(page.getByText("$11.50")).toBeVisible();
  await passesAxe(page);

  await page.goto("/commerce/wallet-top-up-products/eur-10/edit");
  await expect(page.getByLabel("Title")).toHaveValue("10 euro credit");
  await passesAxe(page);
  expect(consoleErrors).toEqual([]);
});

test("a customer's wallets are found by their owner, and one is opened with its entries", async ({
  page,
  consoleErrors,
}) => {
  // The customer is chosen in the picker, which keeps them as the list's own filter.
  await page.goto("/commerce/wallets?f.userId=usr_negar");
  const euros = page.getByRole("row", { name: /Euro wallet/ }).getByRole("link");
  await expect(euros).toBeVisible();
  await passesAxe(page);
  await euros.click();
  await expect(page).toHaveURL(/\/commerce\/wallets\/wal_eur(\?.*)?$/);
  await expect(page.getByRole("heading", { level: 1, name: "Euro wallet" })).toBeVisible();
  await expect(page.getByText("+€45.00").first()).toBeVisible();
  await passesAxe(page);
  expect(consoleErrors).toEqual([]);
});

test("the payments to review are listed with each amount in its own currency", async ({
  page,
  consoleErrors,
}) => {
  await page.goto("/commerce/payment-transactions");
  await expect(page.getByText("€12.50").first()).toBeVisible();
  await passesAxe(page);
  expect(consoleErrors).toEqual([]);
});

test("the refunds the gateway never answered are listed with each amount in its own currency", async ({
  page,
  consoleErrors,
}) => {
  await page.goto("/commerce/refund-attempts");
  await expect(page.getByText("QK-10401")).toBeVisible();
  await expect(page.getByText("€12.50").first()).toBeVisible();
  await passesAxe(page);
  expect(consoleErrors).toEqual([]);
});

test("the holds are listed, and one is opened", async ({ page, consoleErrors }) => {
  await page.goto("/commerce/reservations");
  await expect(page.getByRole("button", { name: /^Linen coat, M/ })).toBeVisible();
  await passesAxe(page);
  await page.getByRole("button", { name: /^Linen coat, M/ }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await passesAxe(page);
  expect(consoleErrors).toEqual([]);
});

test("an export destination is opened, and its address changed", async ({
  page,
  consoleErrors,
}) => {
  await page.goto("/data/export-destinations");
  await page.getByRole("link", { name: /^Warehouse bucket/ }).click();
  await expect(page).toHaveURL(/\/data\/export-destinations\/dst_1(\?.*)?$/);
  await expect(page.getByRole("heading", { level: 1, name: "Warehouse bucket" })).toBeVisible();
  await expect(page.getByText("Stored sealed; never shown again")).toBeVisible();
  await passesAxe(page);

  await page.getByRole("link", { name: "Change address or key", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Bucket" })).toHaveValue("warehouse-feed");
  await passesAxe(page);
  const saved = page.waitForRequest((request) => request.method() === "PATCH");
  await page.getByRole("textbox", { name: "Bucket" }).fill("warehouse-2");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  expect((await saved).postDataJSON()).toEqual({ bucket: "warehouse-2" });
  expect(consoleErrors).toEqual([]);
});

test("an export is followed from its list to its page, and a schedule is opened", async ({
  page,
  consoleErrors,
}) => {
  await page.goto("/data/exports");
  await page.getByRole("link", { name: /^customers-2026-12-12\.csv/ }).click();
  await expect(page).toHaveURL(/\/data\/exports\/jobs\/tj_ready(\?.*)?$/);
  await expect(page.getByRole("button", { name: "Download" })).toBeVisible();
  await passesAxe(page);

  await page.goto("/data/exports/schedules");
  await page.getByRole("link", { name: /^Orders for the warehouse/ }).click();
  await expect(page).toHaveURL(/\/data\/exports\/schedules\/sch_1(\?.*)?$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Orders for the warehouse" }),
  ).toBeVisible();
  await passesAxe(page);
  expect(consoleErrors).toEqual([]);
});

test("storage is read, a location tested and a migration followed", async ({
  page,
  consoleErrors,
}) => {
  await page.goto("/system/storage");
  await expect(page.getByRole("table", { name: "Locations" })).toBeVisible();
  await page.getByRole("button", { name: "Actions for cdn", exact: true }).click();
  await page.getByRole("menuitem", { name: "Test" }).click();
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(page.getByText("AccessDenied (403): Access Denied")).toBeVisible();
  await passesAxe(page);

  await page.goto("/system/storage/migrations");
  await page.getByRole("link", { name: "s3 to archive" }).click();
  await expect(page).toHaveURL(/\/system\/storage\/migrations\/smg_count(\?.*)?$/);
  await expect(page.getByRole("table", { name: "Per kind" })).toBeVisible();
  await passesAxe(page);

  await page.goto("/system/storage/migrations/smg_disk");
  await expect(page.getByRole("button", { name: "Remove the source’s copies" })).toBeVisible();
  await passesAxe(page);

  await page.goto("/system/storage/migrations/new");
  await expect(page.getByRole("switch", { name: /Count only/ })).toBeVisible();
  await passesAxe(page);
  expect(consoleErrors).toEqual([]);
});

test("an audit entry is opened, and a support visit is read", async ({ page, consoleErrors }) => {
  await page.goto("/system/audit");
  // The newest is first, and somebody may have several.
  await page.getByRole("button", { name: "Negar Rezaei" }).first().click();
  await expect(page.getByRole("dialog").getByText("aud_1")).toBeVisible();
  await passesAxe(page);
  await page.keyboard.press("Escape");

  await page.goto("/system/audit/visits");
  await page.getByRole("link", { name: "Maryam Hosseini" }).first().click();
  await expect(page).toHaveURL(/\/system\/audit\/visits\/vis_/);
  await expect(page.getByText(/reads are only counted/).first()).toBeVisible();
  await passesAxe(page);
  expect(consoleErrors).toEqual([]);
});

test("a sentence of the system is reworded", async ({ page, consoleErrors }) => {
  await page.goto("/system/messages");
  await page.getByRole("link", { name: "Media not found." }).first().click();
  await expect(page).toHaveURL(/\/system\/messages\/en\/media\.media_not_found(\?.*)?$/);
  await expect(page.getByRole("textbox", { name: /^Text/ })).toBeVisible();
  await passesAxe(page);

  await page.goto("/system/messages/en/order_desk.query_too_short");
  await expect(page.getByText("Readers are seeing the base")).toBeVisible();
  await page.getByRole("button", { name: "Insert {min}" }).click();
  await expect(page.getByText("{min} is not in the text")).toHaveCount(0);
  await passesAxe(page);
  expect(consoleErrors).toEqual([]);
});

test("an import job is checked before it is applied", async ({ page, consoleErrors }) => {
  await page.goto("/data/imports");
  await page.getByRole("link", { name: "Prices" }).first().click();
  await expect(page).toHaveURL(/\/data\/imports\/catalog\.prices(\?.*)?$/);
  await passesAxe(page);

  await page.goto("/data/imports/catalog.prices/jobs/tj_import");
  await page.getByRole("button", { name: "Check the file" }).click();
  await expect(page.getByRole("button", { name: "Apply" })).toBeVisible();
  await passesAxe(page);
  expect(consoleErrors).toEqual([]);
});

test("a chat is opened from the desk and answered, and a canned reply is read", async ({
  page,
  consoleErrors,
}) => {
  await page.goto("/engagement/helpdesk");
  await page.getByRole("link", { name: /#12 Parcel not arrived/ }).click();
  await expect(page).toHaveURL(/\/engagement\/helpdesk\/cnv_ticket(\?.*)?$/);
  await expect(page.getByRole("log").getByText(/Still nothing/)).toBeVisible();
  await passesAxe(page);
  await page.getByRole("textbox", { name: "Reply to the customer" }).fill("It is on its way.");
  await page.getByRole("button", { name: "Send reply" }).click();
  await expect(page.getByRole("textbox", { name: "Reply to the customer" })).toHaveValue("");

  await page.goto("/engagement/helpdesk/canned-replies/can_delay");
  await expect(page.getByLabel(/^Shortcut/)).toHaveValue("delay");
  await passesAxe(page);
  expect(consoleErrors).toEqual([]);
});

test("a team's queue, its agents and a widget are set up", async ({ page, consoleErrors }) => {
  await page.goto("/engagement/helpdesk/settings/teams/dep_support");
  await expect(page.getByRole("radio", { name: /In turn/ })).toBeVisible();
  await passesAxe(page);

  await page.goto("/engagement/helpdesk/settings/teams/dep_support/agents");
  await page.getByRole("button", { name: "Amir Kazemi" }).first().click();
  await expect(page.getByRole("dialog").getByLabel(/Chats at once/)).toBeVisible();
  await passesAxe(page);

  await page.goto("/engagement/helpdesk/settings/widgets/wdg_main");
  await expect(page.getByRole("button", { name: /Make a new one/ })).toBeVisible();
  await passesAxe(page);

  await page.goto("/engagement/helpdesk/settings/widgets/wdg_main/edit");
  await expect(page.getByRole("textbox", { name: /^Name/ })).toHaveValue("Main shop");
  await passesAxe(page);
  expect(consoleErrors).toEqual([]);
});
