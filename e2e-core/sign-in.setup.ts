import { randomBytes } from "node:crypto";

import { expect, test } from "./support";

/** The owner's first sign-in: the password the installer made is replaced before anything opens. */
test("the owner signs in, and replaces the first password", async ({ page }) => {
  await page.goto("/signin");
  await page.getByLabel("Email").fill(process.env.CORE_OWNER_EMAIL!);
  await page.getByLabel(/^Password/).fill(process.env.CORE_OWNER_PASSWORD!);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).not.toHaveURL(/\/signin(\?|$)/);

  const change = page.getByRole("heading", { name: "Change your password" });
  const dashboard = page.getByRole("heading", { level: 1, name: "Dashboard" });
  const password = `Aa1!${randomBytes(12).toString("base64url")}`;
  // The page's own heading can be on screen for a moment before the form takes its
  // place, and a form pressed before its scripts arrive sends nothing: tried until
  // the server has answered.
  await expect(change).toBeVisible();
  await expect(async () => {
    await page.locator("input[name=current-password]").fill(process.env.CORE_OWNER_PASSWORD!);
    await page.locator("input[name=new-password]").fill(password);
    await page.locator("input[name=repeat-password]").fill(password);
    const answered = page.waitForResponse(
      (response) => response.request().method() === "POST" && /password/.test(response.url()),
      { timeout: 5_000 },
    );
    await page.getByRole("button", { name: "Save password" }).click();
    expect((await answered).ok()).toBe(true);
  }).toPass({ timeout: 60_000 });
  await expect(change).toHaveCount(0);
  await expect(dashboard).toBeVisible();
  await page.context().storageState({ path: "e2e-core/.auth/owner.json" });
});
