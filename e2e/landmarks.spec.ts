import type { Browser, Page } from "@playwright/test";

import { appRoutes } from "./app-routes";
import { BASE_URL, expect, test, useLocale } from "./fixtures";

/**
 * Every page has one `<main>` and a way to get to it, and a
 * control that takes focus is never left under the chrome.
 *
 * The accessibility sweep runs axe's WCAG rules, and none of the three things
 * held here is one it can see. `landmark-one-main` is a best-practice rule;
 * whether a skip link is the *first* stop and whether it lands anywhere is a
 * keyboard walk; and whether a focused control is covered is a question about
 * where the page is scrolled to, which is different for every control and
 * every viewport. Measured before this change, the first was false on every
 * route in both locales and the third was false below `lg`, and every gate
 * was green.
 */

/** A page with no session, for the routes the guard serves signed out. */
async function signedOut(browser: Browser): Promise<Page> {
  const context = await browser.newContext({
    baseURL: BASE_URL,
    storageState: { cookies: [], origins: [] },
  });
  return context.newPage();
}

test("every route has exactly one main, and at most one banner", async ({ page, browser }) => {
  const anonymous = await signedOut(browser);
  try {
    for (const route of appRoutes(".")) {
      const address = route.path ?? route.probe;
      if (!address) continue; // a dynamic segment — the catalogue entry routes
      const target = route.session === "in" ? page : anonymous;
      await target.goto(address);
      const counts = await target.evaluate(() => ({
        main: document.querySelectorAll("main, [role=main]").length,
        banner: [...document.querySelectorAll("header, [role=banner]")].filter(
          // A <header> inside a sectioning element is not a banner.
          (el) =>
            el.getAttribute("role") === "banner" ||
            !el.closest("article, aside, main, nav, section"),
        ).length,
      }));
      expect(counts.main, `${address}: landmarks`).toBe(1);
      expect(counts.banner, `${address}: banners`).toBeLessThanOrEqual(1);
    }
  } finally {
    await anonymous.context().close();
  }
});

for (const locale of ["en", "fa"] as const) {
  test(`the first Tab is the skip link, and it lands in main (${locale})`, async ({
    page,
    browser,
    consoleErrors,
  }) => {
    const anonymous = await signedOut(browser);
    try {
      for (const [target, address] of [
        [page, "/catalog"],
        [page, "/catalog/SchemaForm"],
        [anonymous, "/signin"],
      ] as const) {
        await useLocale(target, locale);
        await target.goto(address);
        await target.keyboard.press("Tab");

        const link = target.locator(":focus");
        await expect(link, `${address}: first stop`).toHaveAttribute("href", "#main-content");
        // Shown while focused, drawn as a control, and not under anything.
        const shown = await link.evaluate((node) => {
          const box = node.getBoundingClientRect();
          const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
          return { height: box.height, width: box.width, onTop: !!hit && node.contains(hit) };
        });
        expect(shown.onTop, `${address}: the link is covered`).toBe(true);
        expect(shown.height, `${address}: the link is a 1px clip`).toBeGreaterThan(24);

        await target.keyboard.press("Enter");
        await expect(target.locator(":focus")).toHaveId("main-content");
        await target.keyboard.press("Tab");
        expect(
          await target.evaluate(() => !!document.activeElement?.closest("#main-content")),
          `${address}: the next stop after skipping is still outside main`,
        ).toBe(true);
      }
    } finally {
      await anonymous.context().close();
    }
    expect(consoleErrors).toEqual([]);
  });
}

/**
 * Put a text box `inset` pixels inside one edge of the viewport, start from
 * its real neighbour in the tab order, and let the keyboard bring focus onto
 * it — then hold that the box ends up clear of the header and the bar.
 */
async function tabOnto(page: Page, edge: "top" | "bottom", inset: number) {
  await page.evaluate(() => {
    document.querySelectorAll("[data-probe]").forEach((el) => el.removeAttribute("data-probe"));
    const middle = document.documentElement.scrollHeight / 2;
    const fromMiddle = (el: HTMLElement) =>
      Math.abs(el.getBoundingClientRect().top + window.scrollY - middle);
    // The one nearest the middle, so the page can scroll either way from it.
    const target = [
      ...document.querySelectorAll<HTMLElement>(
        "main input[type=text]:enabled, main textarea:enabled",
      ),
    ].sort((a, b) => fromMiddle(a) - fromMiddle(b))[0]!;
    target.setAttribute("data-probe", "target");
    target.focus({ preventScroll: true });
  });
  // The neighbour is whatever the keyboard reaches, not the next element in
  // the DOM: a radio group or a composite is one stop however many nodes.
  await page.keyboard.press(edge === "top" ? "Tab" : "Shift+Tab");
  await page.evaluate(
    ({ edge, inset }) => {
      document.activeElement!.setAttribute("data-probe", "neighbour");
      const target = document.querySelector("[data-probe=target]")!;
      const box = target.getBoundingClientRect();
      const top = box.top + window.scrollY;
      window.scrollTo({
        top: edge === "top" ? top - inset : top + box.height - window.innerHeight + inset,
        behavior: "instant",
      });
      document.querySelector<HTMLElement>("[data-probe=neighbour]")!.focus({ preventScroll: true });
    },
    { edge, inset },
  );
  await page.keyboard.press(edge === "top" ? "Shift+Tab" : "Tab");
  await expect(page.locator("[data-probe=target]")).toBeFocused();

  return expect
    .poll(() =>
      page.evaluate(() => {
        const box = document.querySelector("[data-probe=target]")!.getBoundingClientRect();
        const header = document.querySelector("[data-app-header]")!.getBoundingClientRect();
        const bar = document.querySelector<HTMLElement>("[data-bottom-nav]");
        const barTop =
          bar && bar.offsetParent !== null ? bar.getBoundingClientRect().top : window.innerHeight;
        return Math.round(Math.min(box.top - header.bottom, barTop - box.bottom));
      }),
    )
    .toBeGreaterThanOrEqual(0);
}

for (const [width, height] of [
  [1280, 900],
  [375, 812],
] as const) {
  test(`a control focused by the keyboard is not left under the chrome at ${width}px`, async ({
    page,
    consoleErrors,
  }) => {
    await page.setViewportSize({ width, height });
    for (const locale of ["en", "fa"] as const) {
      await useLocale(page, locale);
      await page.goto("/catalog/SchemaForm");
      // Inside the viewport and under the chrome: the case the browser's own
      // scroll-on-focus does not treat as out of view.
      for (const inset of [20, 45]) {
        await tabOnto(page, "top", inset);
        await tabOnto(page, "bottom", inset);
      }
    }
    expect(consoleErrors).toEqual([]);
  });
}

/**
 * What a reader is shown first is what a keyboard reaches first.
 *
 * `DetailShell` drew its metadata column at the inline end of a wide screen
 * with `lg:flex-row-reverse` while writing it *first* in the document, so Tab
 * and a screen reader visited the side column before the record everywhere the
 * panel is used most. Held as the property rather than as a Tab walk, because
 * it is the stronger one: document order equal to the order drawn is what
 * makes every focus order and every reading order follow.
 *
 * The phone is the one place the two part, on purpose — the block is drawn
 * above the tabs there and stays after them in the document; the comment at
 * the call site argues it. So at 375 this holds the drawing, not the order.
 */
for (const [width, height] of [
  [1280, 900],
  [375, 812],
] as const) {
  test(`DetailShell draws the record and its metadata in the order it is read, at ${width}px`, async ({
    page,
    consoleErrors,
  }) => {
    await page.setViewportSize({ width, height });
    for (const locale of ["en", "fa"] as const) {
      await useLocale(page, locale);
      await page.goto("/catalog/DetailShell");
      const cell = page.locator('figure[data-catalog-state="default"]').first();
      await expect(cell.getByRole("tablist")).toBeVisible();

      const geometry = await cell.evaluate((figure) => {
        const list = figure.querySelector('[role="tablist"]');
        const aside = figure.querySelector("aside");
        if (!list || !aside) throw new Error("the default cell has no tab list or no metadata");
        const a = list.getBoundingClientRect();
        const b = aside.getBoundingClientRect();
        return {
          recordFirst: Boolean(
            list.compareDocumentPosition(aside) & Node.DOCUMENT_POSITION_FOLLOWING,
          ),
          rtl: getComputedStyle(aside.parentElement!).direction === "rtl",
          record: { left: a.left, right: a.right, top: a.top },
          metadata: { left: b.left, right: b.right, bottom: b.bottom },
        };
      });

      // One document order at every width: the record, then its metadata.
      expect(geometry.recordFirst, `${locale}: record first in the document`).toBe(true);

      if (width >= 1024) {
        // Side by side, the record at the inline start — where it is read first.
        const { record, metadata, rtl } = geometry;
        const recordLeads = rtl ? record.left >= metadata.right : record.right <= metadata.left;
        expect(recordLeads, `${locale}: the record is drawn at the inline start`).toBe(true);
      } else {
        // Stacked, with who-and-when on top.
        expect(
          geometry.metadata.bottom <= geometry.record.top,
          `${locale}: the metadata is drawn above the tabs`,
        ).toBe(true);
      }
    }
    expect(consoleErrors).toEqual([]);
  });
}
