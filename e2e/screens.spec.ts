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
  await page.getByRole("link", { name: "Euro", exact: true }).click();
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
  await expect(page.getByText("Currency saved")).toBeVisible();
  expect(consoleErrors).toEqual([]);
});

test("the account page opens every tab", async ({ page, consoleErrors }) => {
  await page.goto("/account");
  for (const [tab, seen] of [
    ["Security", "Work laptop"],
    ["Sessions", "Chrome on Linux"],
    ["Activity", "Signed in"],
    ["Notifications", "My cases"],
  ] as const) {
    await page.getByRole("tab", { name: tab }).click();
    await expect(page.getByText(seen).first()).toBeVisible();
    await passesAxe(page);
  }
  expect(consoleErrors).toEqual([]);
});
