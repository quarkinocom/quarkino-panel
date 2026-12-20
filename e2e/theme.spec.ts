import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";

/**
 * An operator who has not chosen gets the system's theme — from the
 * first paint, and while the panel is open — and a choice, once made, wins.
 *
 * `prefers-color-scheme` was read nowhere in `src/`, so a dark system got a
 * light panel until somebody found the toggle. Playwright's `colorScheme` is
 * the operating system's setting as a browser sees it, and `emulateMedia`
 * changes it under an open page, which is the one thing jsdom's stub cannot.
 */

/** The theme at `DOMContentLoaded` — before anything below the script paints. */
async function themeAtFirstPaint(page: Page): Promise<string> {
  await page.addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => {
      (window as unknown as { __firstPaint: string }).__firstPaint =
        document.documentElement.classList.contains("dark") ? "dark" : "light";
    });
  });
  await page.goto("/");
  return page.evaluate(() => (window as unknown as { __firstPaint: string }).__firstPaint);
}

const painted = (page: Page) =>
  page.evaluate(() => (document.documentElement.classList.contains("dark") ? "dark" : "light"));

const toggle = (page: Page) => page.getByRole("button", { name: "Toggle dark mode" });

test.describe("with a dark system", () => {
  test.use({ colorScheme: "dark" });

  test("and nothing chosen, the first paint is dark and the toggle says so", async ({
    page,
    consoleErrors,
  }) => {
    expect(await themeAtFirstPaint(page)).toBe("dark");
    // Announced as it is painted — the toggle's state, which it used not to have.
    await expect(toggle(page)).toHaveAttribute("aria-pressed", "true");
    // Following the system is not a choice, so nothing was stored.
    expect(await page.evaluate(() => localStorage.getItem("theme"))).toBeNull();
    expect(consoleErrors).toEqual([]);
  });

  test("a choice of light wins over it, and survives a reload", async ({ page, consoleErrors }) => {
    await page.goto("/");
    await toggle(page).click();
    await expect.poll(() => painted(page)).toBe("light");
    await expect(toggle(page)).toHaveAttribute("aria-pressed", "false");

    expect(await themeAtFirstPaint(page)).toBe("light");
    await expect(toggle(page)).toHaveAttribute("aria-pressed", "false");
    expect(consoleErrors).toEqual([]);
  });
});

test("an open panel follows the system while nothing is chosen, and stops once something is", async ({
  page,
  consoleErrors,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  expect(await painted(page)).toBe("light");

  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(() => painted(page)).toBe("dark");
  await expect(toggle(page)).toHaveAttribute("aria-pressed", "true");

  // Chosen: light, against a dark system. The system turning light and dark
  // again now moves nothing.
  await toggle(page).click();
  await expect.poll(() => painted(page)).toBe("light");
  await page.emulateMedia({ colorScheme: "light" });
  await page.emulateMedia({ colorScheme: "dark" });
  // Give a listener that should not exist the chance to run.
  await page.waitForTimeout(100);
  expect(await painted(page)).toBe("light");
  expect(consoleErrors).toEqual([]);
});
