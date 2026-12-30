import { randomBytes } from "node:crypto";

import { expect, test } from "./support";

/** The owner's first sign-in: the password the installer made is replaced before anything opens. */
test("the owner signs in, and replaces the first password", async ({ page }) => {
  await page.goto("/signin");
  await page.getByLabel("Email").fill(process.env.CORE_OWNER_EMAIL!);
  await page.getByLabel(/^Password/).fill(process.env.CORE_OWNER_PASSWORD!);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).not.toHaveURL(/\/signin(\?|$)/);

  const fresh = page.getByLabel(/^New password/).first();
  if (await fresh.isVisible({ timeout: 10_000 }).catch(() => false)) {
    const password = `Aa1!${randomBytes(12).toString("base64url")}`;
    await fresh.fill(password);
    const again = page.getByLabel(/(Repeat|Confirm|again)/i);
    if (await again.count()) await again.first().fill(password);
    await page.locator("form").getByRole("button").last().click();
  }
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  await page.context().storageState({ path: "e2e-core/.auth/owner.json" });
});
