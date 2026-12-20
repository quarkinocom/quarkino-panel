import type { Page } from "@playwright/test";

import { addTestStyle, expect, test } from "./fixtures";

/**
 * Every floating surface enters and leaves on the shared keyframes.
 *
 * What is read is the animation the browser is running on the opened surface,
 * by name, rather than a picture, because the visual suite takes its frames at
 * rest and with reduced motion on. Closing is then read the other way: the
 * surface must leave the tree, which is what Radix's `Presence` does only once
 * the exit animation has ended. Under reduced motion the same close must
 * still unmount, because a 0.01ms exit still ends.
 */
const SURFACES = [
  { entry: "Popover", open: "click", enter: "surface-in", exit: "surface-out" },
  { entry: "DropdownMenu", open: "click", enter: "surface-in", exit: "surface-out" },
  { entry: "Select", open: "click", enter: "surface-in", exit: "surface-out" },
  // Hovered, as the catalogue's own gate opens it (`overlay.open: "hover"`).
  { entry: "Tooltip", open: "hover", enter: "surface-in", exit: "surface-out" },
  { entry: "Sheet", open: "click", enter: "sheet-in", exit: "sheet-out" },
] as const;

/** Open the first cell's surface and return the surface's own element. */
async function openSurface(
  page: Page,
  entry: string,
  open: "click" | "hover",
  { stretch = true }: { stretch?: boolean } = {},
) {
  await page.goto(`/catalog/${entry}`);
  const trigger = page
    .locator('figure[data-catalog-state="default"]')
    .first()
    .locator("button")
    .first();
  await trigger.waitFor();
  // Hydration first: a click that lands before React has attached does nothing.
  await expect
    .poll(() => trigger.evaluate((el) => Object.keys(el).some((key) => key.startsWith("__react"))))
    .toBe(true);
  // Stretched so both the entrance and the exit are still running when they
  // are read. What is asserted is which keyframe runs, not how long it takes.
  //
  // Through `addTestStyle`, with the page's nonce: `addStyleTag` writes a
  // bare `<style>` the built panel's CSP refuses, which is why this passed
  // against a dev server and failed against the build.
  if (stretch)
    await addTestStyle(page, "#layer-root [data-state] { animation-duration: 2s !important; }");
  if (open === "click") await trigger.click();
  else await trigger.hover();
  return page.locator("#layer-root [data-state]:is([data-side], [role='dialog'])").last();
}

const animationNames = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("#layer-root [data-state]")]
      .flatMap((element) => element.getAnimations())
      .map((animation) => (animation as CSSAnimation).animationName),
  );

for (const surface of SURFACES) {
  test(`${surface.entry} enters on ${surface.enter} and leaves on ${surface.exit}`, async ({
    page,
    consoleErrors,
  }) => {
    const panel = await openSurface(page, surface.entry, surface.open);
    await expect(panel).toBeVisible();
    await expect.poll(() => animationNames(page)).toContain(surface.enter);

    // Read the exit while it runs: the surface is still mounted, on its way out.
    await page.keyboard.press("Escape");
    await expect.poll(() => animationNames(page)).toContain(surface.exit);
    await expect(panel).toHaveCount(0);
    expect(consoleErrors).toEqual([]);
  });
}

test("under reduced motion every surface still closes, and nothing moves", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const surface of SURFACES) {
    const panel = await openSurface(page, surface.entry, surface.open, { stretch: false });
    await expect(panel).toBeVisible();
    const durations = await page.evaluate(() =>
      [...document.querySelectorAll("#layer-root [data-state]")].map(
        (element) => getComputedStyle(element).animationDuration,
      ),
    );
    for (const duration of durations) {
      expect(parseFloat(duration), `${surface.entry}: ${duration}`).toBeLessThan(0.001);
    }
    await page.keyboard.press("Escape");
    await expect(panel, `${surface.entry} did not unmount`).toHaveCount(0);
  }
});
