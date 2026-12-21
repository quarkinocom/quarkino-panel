import type { Page } from "@playwright/test";

import { BASE_URL, expect, test } from "./fixtures";

/**
 * A target's *hit area* on a touch screen, measured the way a finger
 * meets it.
 *
 * Not the box. `Checkbox` draws 20px and answers a press 44px wide through an
 * invisible extension, and a bounding-box rule reports it as the component that
 * failed — which is how the issue came to list it. `elementFromPoint` asks the
 * question a tap asks: at this point, which control is it? The two measured
 * here are the two shapes the panel uses: a sibling span (`Checkbox`) and the
 * `tap-area` pseudo-element (`DataTable`'s sort header, 18px tall in its row).
 *
 * `hasTouch` is what makes `(pointer: coarse)` match in Chromium; the visual
 * suite has no coarse pointer at all, which is why this is a test of its own.
 */

/** How far a press can land from the centre and still be this control, per axis. */
async function hitArea(page: Page, selector: string) {
  return page.evaluate((selector) => {
    const control = document.querySelector<HTMLElement>(selector)!;
    control.scrollIntoView({ block: "center", inline: "center" });
    const box = control.getBoundingClientRect();
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    const reach = (dx: number, dy: number) => {
      let distance = 0;
      for (; distance < 40; distance += 0.25) {
        const hit = document.elementFromPoint(cx + dx * distance, cy + dy * distance);
        if (!hit || !(hit === control || control.contains(hit))) break;
      }
      return distance;
    };
    return {
      coarse: window.matchMedia("(pointer: coarse)").matches,
      drawn: { width: box.width, height: box.height },
      width: reach(-1, 0) + reach(1, 0),
      height: reach(0, -1) + reach(0, 1),
    };
  }, selector);
}

test("on a touch screen a checkbox answers 44px, and a sort header at least 24", async ({
  browser,
}) => {
  const context = await browser.newContext({
    baseURL: BASE_URL,
    viewport: { width: 1280, height: 900 },
    hasTouch: true,
    storageState: "e2e/.auth/operator.json",
  });
  const page = await context.newPage();
  try {
    await page.goto("/catalog/Checkbox");
    // Polled: `Checkbox` grows its extension from `useMediaQuery`, whose server
    // answer is `false`, so the 44px exists from hydration on and not before.
    await expect
      .poll(async () => {
        const area = await hitArea(page, 'figure button[role="checkbox"]');
        return Math.min(area.width, area.height);
      })
      // 44 designed, 43 measurable: a hit test resolves to whole pixels, and a
      // box at a fractional position loses up to one of them across its edges.
      .toBeGreaterThanOrEqual(43);
    const checkbox = await hitArea(page, 'figure button[role="checkbox"]');
    expect(checkbox.coarse, "the context is not a coarse pointer").toBe(true);
    expect(checkbox.drawn.width, "the drawn box grew, which is not the point").toBeLessThan(24);

    await page.goto("/catalog/DataTable");
    const header = await hitArea(page, "figure th button");
    expect(header.drawn.height, "the drawn header grew").toBeLessThan(24);
    // 44 is what it reaches for; the row beneath is a target too, and where
    // two reaches meet the one painted later wins. 24 is the floor it owes.
    expect(Math.min(header.width, header.height)).toBeGreaterThanOrEqual(24);
  } finally {
    await context.close();
  }
});

/**
 * iOS Safari zooms the page when a field under 16px takes focus. There
 * is no Safari here, so what is held is the cause: on a coarse pointer, every
 * element a person types into computes at 16px or more, whatever size its
 * component handed it. A fine pointer keeps the panel's density.
 */
async function textControlSizes(page: Page) {
  return page.evaluate(() => {
    const NOT_TEXT = /^(checkbox|radio|range|color|file|button|submit|reset|image|hidden)$/;
    const controls = [
      ...document.querySelectorAll<HTMLElement>(
        "input, textarea, select, [contenteditable]:not([contenteditable='false'])",
      ),
    ].filter((element) => !(element instanceof HTMLInputElement && NOT_TEXT.test(element.type)));
    return controls.map((element) => ({
      what: `${element.tagName.toLowerCase()}${element.getAttribute("type") ? `[${element.getAttribute("type")}]` : ""}${element.id ? `#${element.id}` : ""}`,
      size: parseFloat(getComputedStyle(element).fontSize),
    }));
  });
}

test("on a touch screen every text control is 16px, so iOS does not zoom on focus", async ({
  browser,
}) => {
  for (const hasTouch of [true, false]) {
    const context = await browser.newContext({
      baseURL: BASE_URL,
      viewport: { width: 1280, height: 900 },
      hasTouch,
      storageState: "e2e/.auth/operator.json",
    });
    const page = await context.newPage();
    try {
      for (const route of ["/catalog/SchemaForm", "/catalog/Combobox", "/catalog/Editor"]) {
        await page.goto(route);
        // The editor's surface is a dynamic import; wait for it to be there.
        if (route.endsWith("Editor"))
          await page.locator("[contenteditable='true']").first().waitFor();
        const sizes = await textControlSizes(page);
        expect(sizes.length, `${route} has no text control to measure`).toBeGreaterThan(0);
        if (hasTouch) {
          const small = sizes.filter((control) => control.size < 16);
          expect(small, `${route}: under 16px on a touch screen`).toEqual([]);
        } else if (!route.endsWith("Editor")) {
          // The rule is the coarse pointer's alone: at the desktop density a
          // field stays under 16px. The editor is left out: its surface is set
          // at document size on every pointer.
          expect(
            sizes.filter((control) => control.size >= 16).length,
            `${route}: a fine pointer lost its density`,
          ).toBeLessThan(sizes.length);
        }
      }
    } finally {
      await context.close();
    }
  }
});
