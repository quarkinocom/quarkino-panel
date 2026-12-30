import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";

import { expect, test, useLocale } from "./fixtures";

/**
 * The navigation as a keyboard meets it: the phone's menu, and the desktop's
 * sidebar as a rail. A gate that only looks at 1280 sees neither.
 */

const PHONE = { width: 375, height: 812 };

/** Every Tab stop from the top of the page until focus leaves it or loops. */
async function tabStops(page: Page, limit = 80) {
  const stops: { name: string; onScreen: boolean }[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < limit; i++) {
    await page.keyboard.press("Tab");
    const stop = await page.evaluate(async () => {
      // WebKit scrolls to what took focus a frame after it says who has it.
      await new Promise((next) => requestAnimationFrame(() => requestAnimationFrame(next)));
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

  test(`the menu takes focus, gives it back, and shuts on Escape (${locale})`, async ({
    page,
    consoleErrors,
  }) => {
    await page.setViewportSize(PHONE);
    await useLocale(page, locale);
    await page.goto("/catalog");
    const trigger = page.locator("[data-shell-menu]");
    const menu = page.getByRole("dialog");

    // There is no sidebar here for a keyboard or a screen reader to fall into.
    await expect(page.locator("#app-sidebar")).toBeHidden();

    await trigger.focus();
    await page.keyboard.press("Enter");
    await expect(menu).toBeVisible();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await expect
      .poll(() => page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]')))
      .toBe(true);

    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();

    // And following a link from it shuts it, rather than leaving it over the
    // page it just opened.
    await trigger.click();
    await menu.getByRole("button", { name: /^(Overview|نمای کلی)/ }).click();
    await menu.locator('a[href="/"]').click();
    await expect(page).toHaveURL(/:\d+\/(\?.*)?$/);
    await expect(menu).toBeHidden();
    expect(consoleErrors).toEqual([]);
  });
}

test("the rail names every item, and a keyboard opens a section beside it", async ({
  page,
  consoleErrors,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/catalog");
  const sidebar = page.locator("#app-sidebar");
  const toggle = sidebar.locator('button[aria-controls="app-sidebar"]');
  const section = sidebar.getByRole("button", { name: /^Commerce/ });
  await expect(section).toBeVisible();

  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  // Off the rail, so no tooltip is open over it.
  await page.mouse.move(1200, 800);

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
  const snapshot = await sidebar.locator("nav").ariaSnapshot();
  expect(snapshot).not.toMatch(/- (link|button)\s*$/m);

  await section.focus();
  await page.keyboard.press("Enter");
  const menu = page.getByRole("menu");
  await expect(menu.getByRole("menuitem", { name: /^Payments to review/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(section).toBeFocused();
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

  await page.goto("/");
  await expect(sidebar.locator('a[aria-current="page"]')).toHaveCount(1);
  await expect(sidebar.locator('a[aria-current="page"]')).toHaveAttribute("href", "/");
  expect(consoleErrors).toEqual([]);
});
