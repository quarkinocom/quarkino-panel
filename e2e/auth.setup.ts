import { test as setup, expect } from "@playwright/test";

import { OPERATOR } from "./fixtures";

/**
 * Sign in once, and let every other spec start from there.
 *
 * The alternative is a sign-in inside every test, which is thirty seconds of a
 * suite spent proving something `auth.spec.ts` already proves, and a failure in
 * the sign-in flow that fails every test rather than one.
 *
 * The state is written to disk and reused, which is Playwright's own pattern —
 * and it works here only because the session is cookies rather than a token in
 * storage, which is the shape an earlier issue chose.
 */
const STATE = "e2e/.auth/operator.json";

setup("sign in as the fixture operator", async ({ page }) => {
  await page.goto("/signin");

  await page.getByLabel("Email").fill(OPERATOR.email);
  // Anchored, because `PasswordInput`'s reveal is named "Show password" — the
  // right accessible name for a button beside the field, and a second match
  // for a bare substring. Not `exact`, because the label a required field
  // renders is "Password *".
  await page.getByLabel(/^Password/).fill(OPERATOR.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();

  await expect(page).not.toHaveURL(/\/signin/);

  await page.context().storageState({ path: STATE });
});
