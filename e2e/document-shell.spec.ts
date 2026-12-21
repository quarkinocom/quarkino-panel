import type { Browser } from "@playwright/test";

import { fallbackBrand } from "../src/config/brand";
import { CHROME_COLORS } from "../src/lib/branding/chrome";
import en from "../messages/en.json";
import fa from "../messages/fa.json";
import { BASE_URL, expect, test } from "./fixtures";

/**
 * The three parts of the document shell a browser reads before — or
 * instead of — the application.
 *
 * With JavaScript off the server's HTML still arrived and nothing on it
 * worked, and it said nothing. There was no manifest, so a panel pinned to a
 * phone's home screen got a generic icon and no name, and no `theme-color`,
 * so a mobile browser painted a white bar over the dark theme.
 */

/** A page with scripts refused, the way a locked-down browser serves one. */
async function withoutScripts(browser: Browser, locale: "en" | "fa") {
  const context = await browser.newContext({
    baseURL: BASE_URL,
    javaScriptEnabled: false,
    storageState: "e2e/.auth/operator.json",
  });
  await context.addCookies([{ name: "locale", value: locale, url: BASE_URL }]);
  return context;
}

for (const [locale, words] of [
  ["en", en],
  ["fa", fa],
] as const) {
  test(`with JavaScript off, a page says what to do, in ${locale}`, async ({ browser }) => {
    const context = await withoutScripts(browser, locale);
    try {
      const page = await context.newPage();
      for (const route of ["/", "/catalog", "/signin"]) {
        await page.goto(route);
        await expect(
          page.getByText(words.common.noscript, { exact: true }),
          `${route} in ${locale}`,
        ).toBeVisible();
      }
    } finally {
      await context.close();
    }
  });
}

test("with JavaScript on, the message is not there", async ({ page, consoleErrors }) => {
  await page.goto("/");
  await expect(page.getByText(en.common.noscript)).toBeHidden();
  expect(consoleErrors).toEqual([]);
});

test("the manifest is linked, served, and carries the brand", async ({ page, request }) => {
  await page.goto("/");
  // Next writes the tag itself, and may write it twice where the page's own
  // metadata is streamed after the head. A browser takes the first, so what
  // matters is that they all name one manifest.
  const hrefs = await page
    .locator('link[rel="manifest"]')
    .evaluateAll((links) => [...new Set(links.map((link) => link.getAttribute("href")))]);
  expect(hrefs, "the page names more than one manifest").toHaveLength(1);
  const href = hrefs[0];
  expect(href, "no <link rel=manifest> on the page").toBeTruthy();

  const response = await request.get(href!);
  expect(response.ok()).toBe(true);
  const manifest = await response.json();
  // The fixture server sets no branding endpoint, so the brand is the base's.
  expect(manifest.short_name).toBe(fallbackBrand.name);
  expect(manifest.name).toBe(fallbackBrand.defaultTitle);
  expect(manifest.display).toBe("standalone");
  expect(manifest.start_url).toBe("/");
  // Every icon it names is one the server has.
  for (const icon of manifest.icons as { src: string }[]) {
    expect((await request.get(icon.src)).ok(), icon.src).toBe(true);
  }
});

test("the manifest is served to somebody not signed in", async ({ browser }) => {
  // A phone installs from the sign-in page as often as from anywhere else.
  const context = await browser.newContext({
    baseURL: BASE_URL,
    storageState: { cookies: [], origins: [] },
  });
  try {
    const response = await context.request.get("/manifest.webmanifest", { maxRedirects: 0 });
    expect(response.status()).toBe(200);
  } finally {
    await context.close();
  }
});

test("the browser's bar takes the header's colour in each scheme", async ({ page }) => {
  await page.goto("/signin");
  const colours = await page
    .locator('meta[name="theme-color"]')
    .evaluateAll((metas) =>
      metas.map((meta) => [meta.getAttribute("media"), meta.getAttribute("content")]),
    );
  expect(colours).toEqual([
    ["(prefers-color-scheme: light)", CHROME_COLORS.light],
    ["(prefers-color-scheme: dark)", CHROME_COLORS.dark],
  ]);
});

/**
 * The page every fork inherits unchanged, and the one before it.
 *
 * The not-found page's tab read the bare brand, so a tab left open on a dead
 * link said nothing had gone wrong; its artwork was two lazy images, one per
 * theme, and was the page's largest paint. `/signin` preloaded a texture and a
 * mark it hides below `lg`, so a phone downloaded both and drew neither.
 */
for (const [locale, words] of [
  ["en", en],
  ["fa", fa],
] as const) {
  test(`the not-found tab says what happened, in ${locale}`, async ({ browser }) => {
    // Signed out: a dead link is as likely to be followed by somebody who is not.
    const context = await browser.newContext({
      baseURL: BASE_URL,
      storageState: { cookies: [], origins: [] },
    });
    await context.addCookies([{ name: "locale", value: locale, url: BASE_URL }]);
    try {
      const page = await context.newPage();
      const response = await page.goto("/this-matches-nothing");
      expect(response?.status()).toBe(404);
      await expect(page).toHaveTitle(`${words["page-title"]["not-found"]} | ${fallbackBrand.name}`);
    } finally {
      await context.close();
    }
  });
}

test("the not-found artwork is drawn, not fetched, and nothing on the page is lazy", async ({
  page,
}) => {
  const images: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "image") images.push(new URL(request.url()).pathname);
  });
  await page.goto("/this-matches-nothing");
  // The "404" is an inline drawing in the accent token, so it is in the HTML.
  await expect(page.locator("main svg[aria-hidden='true'][viewBox='0 0 472 158']")).toBeVisible();
  expect(images.filter((path) => path.startsWith("/images/error/"))).toEqual([]);
  // Whatever is still an image here is painted at every width, so none of it
  // may wait for a scroll that is never going to happen.
  expect(await page.locator("img[loading='lazy']").count()).toBe(0);
});

test("at a phone's width, /signin requests no image it does not paint", async ({ browser }) => {
  const context = await browser.newContext({
    baseURL: BASE_URL,
    viewport: { width: 375, height: 812 },
    // Signed out, explicitly: a context made here inherits the project's
    // session, and a signed-in visitor is sent from /signin to the dashboard.
    storageState: { cookies: [], origins: [] },
  });
  try {
    const page = await context.newPage();
    const images: string[] = [];
    page.on("request", (request) => {
      if (request.resourceType() === "image") images.push(new URL(request.url()).pathname);
    });
    await page.goto("/signin", { waitUntil: "networkidle" });
    // The premise: the brand half is there and not drawn.
    expect(await page.locator("aside img").count()).toBeGreaterThan(0);
    for (const width of await page
      .locator("aside img")
      .evaluateAll((all) => all.map((img) => img.getBoundingClientRect().width))) {
      expect(width).toBe(0);
    }
    // Every image it asked for is one it drew. The Google mark is the one
    // there today: an asset in public/ rather than a component, and on
    // screen at every width.
    const painted = await page
      .locator("img")
      .evaluateAll((all) =>
        all
          .filter((img) => img.getBoundingClientRect().width > 0)
          .map(
            (img) =>
              new URL((img as HTMLImageElement).currentSrc || (img as HTMLImageElement).src)
                .pathname,
          ),
      );
    expect(images.filter((path) => !painted.includes(path))).toEqual([]);
  } finally {
    await context.close();
  }
});
