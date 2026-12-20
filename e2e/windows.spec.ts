import { expect, test } from "./fixtures";

/**
 * One click on a window that is not in front both raises it and does
 * what was clicked.
 *
 * It did not. The pointer press raised the window, raising reordered the
 * frames in the DOM, and a browser fires no `click` on a node that moved
 * between `pointerdown` and `pointerup` — so the operator's first click only
 * raised the window and the second one did the work. The keyboard path was
 * never affected, which is why every gate that drives windows by keyboard
 * stayed green. This drives them with a mouse.
 */
test.use({ viewport: { width: 1280, height: 900 } });

async function openTwo(page: import("@playwright/test").Page) {
  await page.goto("/catalog/WindowProvider");
  await page.locator("figure[data-catalog-state='default']").first().getByRole("button").click();
  const windows = page.getByRole("dialog", { name: /^Logs · node-/ });
  await expect(windows).toHaveCount(2);
}

test("one click on the rear window's Minimise minimises it", async ({ page, consoleErrors }) => {
  await openTwo(page);
  // node-2 opened last, so it is in front and node-1 is behind it.
  await page.getByRole("button", { name: "Minimise Logs · node-1" }).click();

  const tray = page.locator("[data-window-tray]");
  await expect(tray).toBeVisible();
  await expect(tray.getByRole("button", { name: "Logs · node-1" })).toBeVisible();
  await expect(page.getByRole("dialog", { name: /^Logs · node-/ })).toHaveCount(1);
  expect(consoleErrors).toEqual([]);
});

test("raising a window does not move its frame in the document", async ({ page }) => {
  await openTwo(page);
  const order = () =>
    page
      .getByRole("dialog", { name: /^Logs · node-/ })
      .evaluateAll((frames) => frames.map((frame) => frame.getAttribute("aria-label")));
  const before = await order();
  expect(before).toEqual(["Logs · node-1", "Logs · node-2"]);

  // Raise the rear window by clicking its body, then check who is in front by
  // what paints there, not by the DOM.
  const rear = page.getByRole("dialog", { name: "Logs · node-1" });
  await rear.getByText(/./).first().click();
  expect(await order()).toEqual(before);
  const zOf = (name: string) =>
    page.getByRole("dialog", { name }).evaluate((frame) => Number(getComputedStyle(frame).zIndex));
  expect(await zOf("Logs · node-1")).toBeGreaterThan(await zOf("Logs · node-2"));
});

/**
 * A maximised window's title bar was under the app header.
 *
 * The header was `z-modal` (900), a mechanical carry-over from the template's
 * `z-99999`, above the whole window band (100–899). A maximised window fills
 * the viewport from the top, so its Restore, Minimise and Close were painted
 * under the header and a click on them landed on the header instead. The
 * header is `z-chrome` now, where `window-manager`'s table always put it.
 */
test("a maximised window restores with one click on its own title bar", async ({ page }) => {
  await openTwo(page);
  await page.getByRole("button", { name: "Maximise Logs · node-2" }).click();
  const restore = page.getByRole("button", { name: "Restore Logs · node-2" });
  await expect(restore).toBeVisible();
  // `trial` asks Playwright whether the click would land, without the retry
  // loop that hides an intercepted pointer behind a timeout.
  await restore.click({ trial: true, timeout: 2_000 });
  await restore.click();
  await expect(page.getByRole("button", { name: "Maximise Logs · node-2" })).toBeVisible();
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test("a window's own switcher is above the header", async ({ page }) => {
    await page.goto("/catalog/WindowProvider");
    await page.locator("figure[data-catalog-state='default']").first().getByRole("button").click();
    // Below `lg` a window is the whole screen, with its switcher at the top.
    const tab = page.getByRole("button", { name: "Logs · node-1", exact: true }).first();
    await tab.click({ trial: true, timeout: 2_000 });
  });
});
