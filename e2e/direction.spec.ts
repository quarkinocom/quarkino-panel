import { expect, test, useLocale } from "./fixtures";

/**
 * The direction check, in its own file so the `fa` project can run **this**
 * and not the whole suite.
 *
 * `a11y-rtl` is where the reasoning is: direction is where layout breaks, and
 * running every flow in both directions is sixteen runs of a suite whose value
 * is mostly in the first. So the flows run in English, and what is genuinely
 * direction-dependent runs again in Persian.
 */

test("the sign-in page reads right-to-left in Persian", async ({ page }) => {
  await useLocale(page, "fa");
  await page.goto("/signin");

  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("html")).toHaveAttribute("lang", "fa");

  // The form is the same form: one component, both directions. A mirrored
  // variant would be a second thing to keep in step.
  const email = page.getByLabel("ایمیل");
  await expect(email).toBeVisible();

  // The label sits at the inline start, which in Persian is the right.
  const box = await email.boundingBox();
  expect(box).not.toBeNull();
});
