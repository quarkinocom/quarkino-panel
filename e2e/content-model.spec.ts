import { readFileSync } from "node:fs";

import type { Browser, Page } from "@playwright/test";

import { appRoutes } from "./app-routes";
import { findContentModelBreaks } from "./content-model";
import { BASE_URL, expect, settle, test } from "./fixtures";

/**
 * No block element under a phrasing-only one, on every route the panel
 * serves and every catalogue entry.
 *
 * An earlier issue found 72 on the list routes and fixed them; a sweep then found 223 on
 * three catalogue entries — a skeleton's `<div>` in a breadcrumb's `<span>`,
 * an interactive `Item`'s `<div>`s in its `<button>`, and an interactive
 * `Card`'s heading in its `<button>`. That sweep was a script somebody ran
 * once. This is the same walk as a gate, so the next one is a red build.
 *
 * Each page as it loads. A surface behind a trigger is not opened here; the
 * catalogue gate's overlay pass is where that belongs, if one ever needs it.
 */
const ENTRIES = (
  JSON.parse(readFileSync("public/catalog.json", "utf8")) as { entries: { name: string }[] }
).entries.map((entry) => entry.name);

const ROUTES = appRoutes(".").flatMap((route) => {
  const address = route.path ?? route.probe;
  return address ? [{ address, session: route.session }] : [];
});

async function signedOut(browser: Browser): Promise<Page> {
  const context = await browser.newContext({
    baseURL: BASE_URL,
    storageState: { cookies: [], origins: [] },
  });
  return context.newPage();
}

test.beforeAll(() => {
  console.log(`content model: ${ROUTES.length} routes and ${ENTRIES.length} catalogue entries.`);
});

for (const route of ROUTES) {
  test(`${route.address} puts nothing block-level in a phrasing element`, async ({
    page,
    browser,
  }) => {
    const target = route.session === "in" ? page : await signedOut(browser);
    try {
      await target.goto(route.address);
      await settle(target, { quietMs: 250, capMs: 2_000 });
      expect(await target.evaluate(findContentModelBreaks)).toEqual([]);
    } finally {
      if (target !== page) await target.context().close();
    }
  });
}

for (const name of ENTRIES) {
  test(`${name} puts nothing block-level in a phrasing element`, async ({ page }) => {
    await page.goto(`/catalog/${name}`);
    await expect(page.locator("figure[data-catalog-state]").first()).toBeVisible();
    await settle(page, { quietMs: 250, capMs: 2_000 });
    expect(await page.evaluate(findContentModelBreaks)).toEqual([]);
  });
}
