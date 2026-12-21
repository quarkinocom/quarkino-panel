import { expect, test } from "./fixtures";

/**
 * A printed page is its content column, on light tokens, whatever the
 * screen is showing.
 *
 * There was no `@media print` and no `print:` utility anywhere, so printing a
 * record printed the sidebar, the sticky header and the bottom bar beside a
 * squeezed column — and an operator on the dark theme printed near-black.
 * Measured in print emulation rather than from a PDF, because what decides
 * the page is the computed style, and that can be named in an assertion.
 */
for (const [width, height] of [
  [1280, 900],
  [375, 812],
] as const) {
  test(`a route prints as its content alone, light, at ${width}px`, async ({
    page,
    consoleErrors,
  }) => {
    await page.setViewportSize({ width, height });
    // The operator has chosen dark for the screen.
    await page.addInitScript(() => localStorage.setItem("theme", "dark"));
    await page.goto("/catalog/DataTable");
    await expect(page.getByRole("table").first()).toBeVisible();
    await page.emulateMedia({ media: "print" });

    const printed = await page.evaluate(() => {
      const display = (selector: string) => {
        const element = document.querySelector(selector);
        return element ? getComputedStyle(element).display : "absent";
      };
      const main = document.querySelector("main")!;
      const row = document.querySelector("tbody tr");
      const head = document.querySelector("thead");
      return {
        stillDarkOnScreen: document.documentElement.classList.contains("dark"),
        chrome: {
          sidebar: display("aside[id]"),
          header: display("header.sticky"),
          bottomBar: display("[data-bottom-nav]"),
          layers: display("#layer-root"),
        },
        columnOffset: getComputedStyle(main.parentElement!).marginInlineStart,
        surface: getComputedStyle(document.documentElement)
          .getPropertyValue("--app-surface")
          .trim(),
        head: head ? getComputedStyle(head).display : "absent",
        row: row ? getComputedStyle(row).breakInside : "absent",
      };
    });

    // The screen's choice is untouched; only paper is light.
    expect(printed.stillDarkOnScreen).toBe(true);
    expect(printed.chrome).toEqual({
      sidebar: "none",
      header: "none",
      // This page is under a menu entry, and those have no bottom bar at all.
      bottomBar: "absent",
      layers: "none",
    });
    expect(printed.columnOffset).toBe("0px");
    expect(printed.surface).toBe("#fff");
    // A header on every page, and no row torn across a break.
    expect(printed.head).toBe("table-header-group");
    expect(printed.row).toBe("avoid");
    expect(consoleErrors).toEqual([]);
  });
}

test("a phone's bottom bar is on the screen and not on the paper", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/catalog");
  const bar = page.locator("[data-bottom-nav]");
  await expect(bar).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(bar).toBeHidden();
});

test("the screen is unchanged by any of it", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("theme", "dark"));
  await page.goto("/catalog/DataTable");
  await expect(page.getByRole("table").first()).toBeVisible();
  const surface = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue("--app-surface").trim(),
  );
  // Dark on screen still resolves to the dark surface.
  expect(surface).not.toBe("#fff");
  await expect(page.locator("aside[id]")).toBeVisible();
});
