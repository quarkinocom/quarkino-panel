import type { Browser, Page } from "@playwright/test";

import { appRoutes } from "./app-routes";
import { addTestStyle, BASE_URL, expect, settle, STILL_CSS, test, useLocale } from "./fixtures";
import { measureSideways } from "./sideways";

/**
 * Every route reflows at a phone's width, as every catalogue entry must.
 *
 * *The page body never scrolls sideways* was gated for the catalogue and for
 * nothing a fork ships. The dashboard, the first route an operator sees,
 * scrolled sideways at every phone width — 101px at 320 — and every gate was
 * green, because no gate loaded a route narrower than 1280.
 *
 * **320 is the floor**, because it is WCAG 1.4.10's: content reflows into a
 * 320 CSS px column without scrolling in two dimensions. Then the four
 * `responsive` names, the catalogue's widths. The issue asked for 320, 375,
 * 768 and 1280, and **1024 was nearly left out as redundant**. Measured before
 * deciding, it was the only width at which `/basic-tables` failed: 255px
 * sideways. From `lg` the table stops being cards and the sidebar takes 247px,
 * so the table is wider than its column until `xl`. An `sr-only` figure inside
 * it escaped the scroller. At 768 there are cards, and at 1280 there is room.
 *
 * **The direction is the locale's, not a flipped attribute.** The catalogue
 * flips `dir` on `<html>` because a cell has no locale; a route does, and the
 * half a flip cannot reach is Persian text, which is where a row runs out of
 * room. So each route is loaded in `en` and in `fa` — the same lever the
 * accessibility sweep pulls for the same reason.
 *
 * The measurement is `measureSideways`, the one the catalogue gate uses, so the
 * two gates cannot disagree about what "sideways" means.
 */
const WIDTHS = [320, 375, 768, 1024, 1280];
const LOCALES = ["en", "fa"] as const;

/** A page with no session, for the routes the guard serves signed out. */
async function signedOut(browser: Browser): Promise<Page> {
  const context = await browser.newContext({
    baseURL: BASE_URL,
    storageState: { cookies: [], origins: [] },
  });
  return context.newPage();
}

const ROUTES = appRoutes(".").flatMap((route) => {
  const address = route.path ?? route.probe;
  return address ? [{ address, session: route.session }] : [];
});

test.describe("routes reflow", () => {
  test.beforeAll(() => {
    // The bound, said where the run prints it — a gate that checks four widths
    // reads exactly like one that checks every width unless it says which four.
    console.log(
      `route reflow: ${ROUTES.length} routes × ${WIDTHS.join("/")}px × ${LOCALES.join("/")} = ` +
        `${ROUTES.length * WIDTHS.length * LOCALES.length} measurements.`,
    );
  });

  for (const route of ROUTES) {
    test(`${route.address} never scrolls the page sideways`, async ({ page, browser }) => {
      const target = route.session === "in" ? page : await signedOut(browser);
      try {
        const sideways: string[] = [];
        for (const locale of LOCALES) {
          await useLocale(target, locale);
          await target.setViewportSize({ width: WIDTHS[0]!, height: 800 });
          await target.goto(route.address);
          await addTestStyle(target, STILL_CSS);
          for (const width of WIDTHS) {
            await target.setViewportSize({ width, height: 800 });
            // A chart draws itself after hydration and a table swaps for cards
            // at a breakpoint, so the page is given the chance to settle.
            await settle(target, { quietMs: 250, capMs: 2_000 });
            const overflow = await target.evaluate(measureSideways);
            if (overflow.past > 0) {
              sideways.push(`${width}px ${locale}: ${overflow.past}px — ${overflow.blame}`);
            }
          }
        }
        expect(
          sideways,
          "this route scrolls sideways. The named element is the widest thing hanging off " +
            "the edge — fix it there rather than clipping an ancestor",
        ).toEqual([]);
      } finally {
        if (target !== page) await target.context().close();
      }
    });
  }
});

/**
 * What the owner found on the dashboard at 375 before anything else: the range
 * picker's button was partly off screen **and covered**, so a tap at its centre
 * hit another button and the accessibility sweep's click on it timed out.
 *
 * Held for every control in `<main>` rather than for that one: at a phone's
 * width, each control whose centre is on screen and clear of the chrome is the
 * element a tap there reaches. Taken at the top of the page and again after
 * scrolling each control into view, because a covered control is usually one a
 * sibling slid over.
 */
test("at 375, a tap on any control in main reaches that control", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const covered: string[] = [];
  for (const address of ["/", "/catalog", "/catalog/SchemaForm"]) {
    for (const locale of LOCALES) {
      await useLocale(page, locale);
      await page.goto(address);
      await addTestStyle(page, STILL_CSS);
      await settle(page, { quietMs: 250, capMs: 2_000 });
      const found = await page.evaluate(() => {
        const header = document.querySelector("[data-app-header]")?.getBoundingClientRect();
        const bar = document.querySelector<HTMLElement>("[data-bottom-nav]");
        const top = header?.bottom ?? 0;
        const bottom =
          bar && bar.offsetParent !== null ? bar.getBoundingClientRect().top : innerHeight;
        const misses: string[] = [];
        const controls = document.querySelectorAll<HTMLElement>(
          "main button, main a[href], main input:not([type=hidden]), main select, main textarea, main [role=combobox]",
        );
        for (const control of controls) {
          if (control.closest("[aria-hidden=true], [inert]")) continue;
          control.scrollIntoView({ block: "center", inline: "nearest" });
          const box = control.getBoundingClientRect();
          if (box.width === 0 || box.height === 0) continue;
          const x = box.left + box.width / 2;
          const y = box.top + box.height / 2;
          if (y < top || y > bottom || x < 0 || x > innerWidth) {
            // Centred and still not on screen: inside a scroller that clips
            // it, which is `TableScroll`'s job and not a covering.
            continue;
          }
          const hit = document.elementFromPoint(x, y);
          // A native control's inner shadow, or the control's own label.
          const label = control.id ? document.querySelector(`label[for="${control.id}"]`) : null;
          if (hit && (control.contains(hit) || hit.contains(control) || label?.contains(hit)))
            continue;
          misses.push(
            `<${control.tagName.toLowerCase()}> "${(control.getAttribute("aria-label") ?? control.textContent ?? "").trim().slice(0, 40)}" ` +
              `under <${hit?.tagName.toLowerCase()}> class="${(hit?.getAttribute("class") ?? "").slice(0, 80)}"`,
          );
        }
        return misses;
      });
      covered.push(...found.map((line) => `${address} ${locale}: ${line}`));
    }
  }
  expect(covered, "a control a tap cannot reach").toEqual([]);
});

/**
 * The dashboard holds still while it loads: cumulative layout shift under 0.1,
 * which is the Core Web Vitals line for *good*.
 *
 * Measured at 0.195 on a desktop and 0.133 on a phone before this, every point
 * of it from charts that are `dynamic()` with nothing in their place — a card
 * 104px tall until ApexCharts arrives and 368px after, pushing everything
 * below it down. `ChartCanvas` has always reserved a skeleton; the demo charts
 * did not.
 *
 * The dashboard has no widgets yet. When it has a chart, wait for it here: a
 * page measured before its charts arrive is still for the wrong reason.
 */
for (const [label, width, height] of [
  ["a desktop", 1280, 900],
  ["a phone", 375, 812],
] as const) {
  test(`the dashboard's layout shift is under 0.1 on ${label}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.addInitScript(() => {
      (window as unknown as { __cls: number }).__cls = 0;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as unknown as {
          value: number;
          hadRecentInput: boolean;
        }[]) {
          if (!entry.hadRecentInput) (window as unknown as { __cls: number }).__cls += entry.value;
        }
      }).observe({ type: "layout-shift", buffered: true });
    });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await settle(page, { quietMs: 500, capMs: 5_000 });
    const cls = await page.evaluate(() => (window as unknown as { __cls: number }).__cls);
    console.log(`dashboard CLS on ${label}: ${cls.toFixed(3)}`);
    expect(cls).toBeLessThan(0.1);
  });
}

/**
 * A reader who sets a larger default font size gets the panel at that
 * size, and it still fits.
 *
 * WCAG 1.4.4 asks for text resizable to 200%. A browser's font-size setting
 * moves the root and nothing else, and until then most of the type scale was
 * written in px — 99% of `/catalog/Badge` stayed put. The breakpoints were px
 * too, so with the text doubled a 1280 window kept its desktop header, which
 * then ran 740px off the edge.
 *
 * **The assertion is an identity rather than a threshold.** With the default at
 * 32px every rem is twice as large *and* every breakpoint is twice as far out,
 * so a 1280 window must be exactly the 640 layout at twice the size: the same
 * elements, each at double the font size. "Most text grew" would be the wrong
 * question — a heading with an `xl:` step is 61px at 1280 and 61px again once
 * the step no longer applies, which is reflow working rather than text stuck.
 * An element left in px fails here, and so does chart text Apex draws itself.
 *
 * Chromium only: the setting is emulated through CDP's `Page.setFontSizes`,
 * which is what the browser's own font-size preference writes.
 */
test("with the reader's font size doubled, every route is its 640 layout at twice the size", async ({
  page,
  browser,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "the font-size preference is emulated through CDP");
  // Each route is loaded twice, at two font sizes: about two seconds a route on a
  // CI runner, so the time grows with the routes rather than being one fixed figure.
  test.setTimeout(60_000 + ROUTES.length * 4_000);

  const measure = (target: Page) =>
    target.evaluate(() => {
      const sizes: [string, number][] = [];
      const seen = new Map<string, number>();
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const element = node.parentElement;
        const text = node.textContent?.trim();
        if (!element || !text) continue;
        const box = element.getBoundingClientRect();
        if (!box.width || !box.height || getComputedStyle(element).visibility === "hidden")
          continue;
        const base = `${element.tagName} ${element.getAttribute("class") ?? ""} ${text.slice(0, 40)}`;
        const occurrence = seen.get(base) ?? 0;
        seen.set(base, occurrence + 1);
        sizes.push([
          `${base} #${occurrence}`,
          Number.parseFloat(getComputedStyle(element).fontSize),
        ]);
      }
      return {
        sizes,
        sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });

  const wrong: string[] = [];
  let compared = 0;
  for (const route of ROUTES) {
    const target = route.session === "in" ? page : await signedOut(browser);
    try {
      const cdp = await target.context().newCDPSession(target);
      const load = async (standard: number, width: number) => {
        await cdp.send("Page.setFontSizes", {
          fontSizes: { standard, fixed: Math.round((standard * 13) / 16) },
        });
        await target.setViewportSize({ width, height: 900 });
        await target.goto(route.address);
        await addTestStyle(target, STILL_CSS);
        await settle(target, { quietMs: 250, capMs: 2_000 });
        return measure(target);
      };
      const narrow = new Map((await load(16, 640)).sizes);
      const doubled = await load(32, 1280);
      await cdp.send("Page.setFontSizes", { fontSizes: { standard: 16, fixed: 13 } });

      if (doubled.sideways > 0) wrong.push(`${route.address}: ${doubled.sideways}px sideways`);
      for (const [key, size] of doubled.sizes) {
        const before = narrow.get(key);
        if (before === undefined || before === 0) continue;
        compared += 1;
        const ratio = size / before;
        if (Math.abs(ratio - 2) > 0.05) {
          wrong.push(`${route.address}: ${before}px → ${size}px  ${key.slice(0, 90)}`);
        }
      }
    } finally {
      if (target !== page) await target.context().close();
    }
  }
  console.log(`text resizing: ${compared} text elements on ${ROUTES.length} routes compared.`);
  // A pairing that finds nothing passes for ever.
  expect(compared).toBeGreaterThan(ROUTES.length * 5);
  expect(
    wrong,
    "text that did not double with the reader's font size, or a page that scrolls",
  ).toEqual([]);
});
