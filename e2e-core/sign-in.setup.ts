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
  await expect(change.or(dashboard)).toBeVisible();
  if (await change.isVisible()) {
    const password = `Aa1!${randomBytes(12).toString("base64url")}`;
    await page.locator("input[name=current-password]").fill(process.env.CORE_OWNER_PASSWORD!);
    await page.locator("input[name=new-password]").fill(password);
    await page.locator("input[name=repeat-password]").fill(password);
    await page.getByRole("button", { name: "Save password" }).click();
  }
  await expect(dashboard).toBeVisible();
  await page.context().storageState({ path: "e2e-core/.auth/owner.json" });
});
