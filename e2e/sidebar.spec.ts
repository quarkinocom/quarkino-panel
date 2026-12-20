import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";

import { expect, test, useLocale } from "./fixtures";

/**
 * The sidebar as a keyboard meets it, as a drawer and as a rail.
 *
 * Measured before the change, at 375 on every admin route: the first ten Tab
 * stops were at x = −70, inside a drawer nobody could see, and the drawer's
 * rail was a tree of unnamed buttons and links. At 1280 none of it showed,
 * which is where every gate looked.
 */

const PHONE = { width: 375, height: 812 };

/** Every Tab stop from the top of the page until focus leaves it or loops. */
async function tabStops(page: Page, limit = 80) {
  const stops: { name: string; onScreen: boolean }[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < limit; i++) {
    await page.keyboard.press("Tab");
    const stop = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return null;
      el.dataset.tabProbe ??= String(Math.random());
      const box = el.getBoundingClientRect();
      const onScreen =
        box.width > 0 &&
        box.height > 0 &&
        box.right > 0 &&
        box.bottom > 0 &&
        box.left < window.innerWidth &&
        box.top < window.innerHeight;
      return {
        id: el.dataset.tabProbe,
        name: `${el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 40)}" at ${Math.round(box.left)},${Math.round(box.top)}`,
        onScreen,
      };
    });
    if (!stop || seen.has(stop.id)) break;
    seen.add(stop.id);
    stops.push(stop);
  }
  return stops;
}

for (const locale of ["en", "fa"] as const) {
  test(`at a phone width every Tab stop is on screen (${locale})`, async ({
    page,
    consoleErrors,
  }) => {
    await page.setViewportSize(PHONE);
    await useLocale(page, locale);
    await page.goto("/catalog");
    const stops = await tabStops(page);
    expect(stops.length, "the walk found nothing to focus").toBeGreaterThan(5);
    expect(
      stops.filter((stop) => !stop.onScreen).map((stop) => stop.name),
      "Tab stops nobody can see",
    ).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test(`the drawer takes focus, gives it back, and shuts on Escape (${locale})`, async ({
    page,
    consoleErrors,
  }) => {
    await page.setViewportSize(PHONE);
    await useLocale(page, locale);
    await page.goto("/catalog");
    const toggle = page.locator('[data-app-header] button[aria-controls="app-sidebar"]');
    const drawer = page.locator("#app-sidebar");

    // Closed: in the page, and nowhere a keyboard or a screen reader can reach.
    await expect(drawer).toBeHidden();

    await toggle.focus();
    await page.keyboard.press("Enter");
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(drawer).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => !!document.activeElement?.closest("#app-sidebar")))
      .toBe(true);

    // The close button the toggle becomes is above the scrim, not under it.
    const box = (await toggle.boundingBox())!;
    expect(
      await page.evaluate(
        ({ x, y }) => !!document.elementFromPoint(x, y)?.closest('[aria-controls="app-sidebar"]'),
        { x: box.x + box.width / 2, y: box.y + box.height / 2 },
      ),
      "the scrim covers the header's close button",
    ).toBe(true);

    await page.keyboard.press("Escape");
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(toggle).toBeFocused();
    await expect(drawer).toBeHidden();

    // And following a link from it shuts it, rather than leaving it over the
    // page it just opened.
    await toggle.click();
    await drawer.locator('a[href="/calendar"]').click();
    await expect(page).toHaveURL(/\/calendar$/);
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(drawer).toBeHidden();
    expect(consoleErrors).toEqual([]);
  });
}

test("the collapsed rail names every item, and a Tab into it opens it", async ({
  page,
  consoleErrors,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/catalog");
  const toggle = page.locator('[data-app-header] button[aria-controls="app-sidebar"]');
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  // Off the rail, so hover is not what is holding it open.
  await page.mouse.move(1200, 800);

  // Collapsed: the labels are not drawn, and every item still has one.
  await expect(page.locator("#app-sidebar .menu-item-text")).toHaveCount(0);
  const results = await new AxeBuilder({ page })
    .include("#app-sidebar")
    .withRules([
      "button-name",
      "link-name",
      "empty-heading",
      "aria-valid-attr-value",
      "svg-img-alt",
    ])
    .analyze();
  expect(
    results.violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${n.target.join(" ")}`)),
  ).toEqual([]);
  const snapshot = await page.locator("#app-sidebar nav").ariaSnapshot();
  expect(snapshot).not.toMatch(/- (link|button)\s*$/m);

  // A keyboard reaches the rail and the rail opens for it, as it does for a
  // pointer — otherwise a submenu is somewhere only a mouse can go.
  await page.locator("#app-sidebar a").first().focus();
  await expect(page.locator("#app-sidebar .menu-item-text").first()).toBeVisible();
  expect(consoleErrors).toEqual([]);
});

test("the sidebar marks the page it is on, and only that one", async ({ page, consoleErrors }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/catalog");
  const sidebar = page.locator("#app-sidebar");
  // A top-level entry: the one link a screen reader is told is this page.
  const current = sidebar.locator('a[aria-current="page"]');
  await expect(current).toHaveCount(1);
  await expect(current).toHaveAttribute("href", "/catalog");

  // And a sub-item, which lives inside a group the route opens.
  await page.goto("/basic-tables");
  await expect(sidebar.locator('a[aria-current="page"]')).toHaveCount(1);
  await expect(sidebar.locator('a[aria-current="page"]')).toHaveAttribute("href", "/basic-tables");
  expect(consoleErrors).toEqual([]);
});
