/**
 * What the built panel actually sends, and that the theme is still
 * painted before first paint with the policy on.
 *
 * `tests/lib/security-policy.test.ts` holds the policy as a function; this
 * holds it on the wire, because a header decided correctly and never attached
 * — a proxy that returns early, a `headers()` whose source pattern misses — is
 * the failure a unit test cannot see.
 */
import { BASE_URL, expect, test } from "./fixtures";

const NONCE = /'nonce-([^']+)'/;

test("every page carries its own policy, and the nonce in it is the one on the page", async ({
  page,
}) => {
  const first = (await page.goto("/catalog"))!;
  const second = (await page.goto("/catalog"))!;
  const policy = first.headers()["content-security-policy"];
  expect(policy, "a page with no content security policy").toBeTruthy();

  const nonce = policy!.match(NONCE)?.[1];
  expect(nonce).toBeTruthy();
  // One per response, or it is a password printed on every page.
  expect(second.headers()["content-security-policy"]!.match(NONCE)?.[1]).not.toBe(nonce);

  // Next stamps the nonce it read from the policy on every script it writes.
  const html = await first.text();
  const scripts = [...html.matchAll(/<script\b[^>]*>/g)].map((m) => m[0]);
  expect(scripts.length).toBeGreaterThan(0);
  for (const tag of scripts) expect(tag, tag).toContain(`nonce="${nonce}"`);

  expect(policy).not.toContain("'unsafe-eval'");
  expect(policy).toMatch(/script-src [^;]*'strict-dynamic'/);
  expect(policy).not.toMatch(/script-src [^;]*'unsafe-inline'/);
  expect(policy).toContain("frame-ancestors 'none'");
});

test("the static set is on pages, assets and the API alike, and nothing names the framework", async ({
  page: browser,
  request,
}) => {
  const page = (await browser.goto("/catalog"))!;
  const html = await page.text();
  const chunk = html.match(/src="(\/_next\/static\/[^"]+\.js)"/)?.[1];
  expect(chunk).toBeTruthy();

  for (const response of [page, await request.get(chunk!), await request.get("/api/auth/me")]) {
    const headers = response.headers();
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["permissions-policy"]).toContain("camera=()");
    expect(headers["cross-origin-opener-policy"]).toBe("same-origin");
    expect(headers["x-frame-options"]).toBe("DENY");
    // The gates serve a production build, which is the only kind that sends it.
    expect(headers["strict-transport-security"]).toMatch(/^max-age=\d+/);
    expect(headers["x-powered-by"]).toBeUndefined();
  }

  // An asset has no page policy — two policies on one response are both enforced.
  expect((await request.get(chunk!)).headers()["content-security-policy"]).toBeUndefined();
  expect((await request.get("/api/auth/me")).headers()["content-security-policy"]).toBe(
    "default-src 'none'; frame-ancestors 'none'",
  );
});

test("the brand images are cached for a while rather than revalidated on every page", async ({
  request,
}) => {
  const logo = await request.get("/images/logo/logo.svg");
  expect(logo.status()).toBe(200);
  expect(logo.headers()["cache-control"]).toContain("max-age=3600");
});

test("a stored dark theme is painted by the inline script alone, under the policy", async ({
  page,
}) => {
  const refused: string[] = [];
  page.on("console", (message) => {
    if (/Refused to|Content Security Policy/.test(message.text())) refused.push(message.text());
  });
  await page.addInitScript(() => localStorage.setItem("theme", "dark"));
  // No bundle runs, so nothing but the inline script can have set the class:
  // this is the first painted frame, and it is the policy's hash that let it
  // run.
  await page.route("**/_next/static/**/*.js", (route) => route.abort());

  await page.goto("/catalog");
  expect(await page.evaluate(() => document.documentElement.classList.contains("dark"))).toBe(true);
  expect(refused).toEqual([]);
});

/**
 * Nothing here is for a search index, signed in or out, and `robots.txt`
 * does not stop a crawler reading that.
 */
test("every response says noindex, and robots.txt lets a crawler read it", async ({
  page,
  browser,
  request,
}) => {
  const anonymous = await browser.newContext({
    baseURL: BASE_URL,
    storageState: { cookies: [], origins: [] },
  });
  try {
    const signin = (await (await anonymous.newPage()).goto("/signin"))!;
    expect(signin.status()).toBe(200);
    const signedIn = (await page.goto("/catalog"))!;
    for (const response of [
      signin,
      signedIn,
      await request.get("/api/auth/me"),
      await request.get("/robots.txt"),
    ]) {
      expect(response.headers()["x-robots-tag"], response.url()).toBe("noindex, nofollow");
    }

    const robots = await request.get("/robots.txt");
    expect(robots.status()).toBe(200);
    const text = await robots.text();
    expect(text).toMatch(/^Allow: \/$/m);
    expect(text).toMatch(/^Disallow: \/api\/$/m);
    // Disallowing the pages would stop a crawler fetching the header above,
    // and a disallowed page linked from elsewhere is indexed as a bare URL.
    expect(text).not.toMatch(/^Disallow: \/$/m);
  } finally {
    await anonymous.close();
  }
});
