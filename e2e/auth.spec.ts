import {
  FIXTURE_FIRST_PASSWORD,
  FIXTURE_RESET_TOKEN,
  FIXTURE_SECOND_STEP,
  FIXTURE_THROTTLED,
} from "../src/lib/api/fixtures/upstream";
import { OPERATOR, expect, test } from "./fixtures";

/**
 * The one flow this base assembles end to end.
 *
 * Sign-in is real here: a real route, the real `/api/auth/[action]` handler,
 * the real cookie handling. Only the last hop — the call to the product's own
 * server — is a fixture, so everything an earlier issue is about is exercised rather than
 * bypassed.
 *
 * The assertion that matters most is the negative one: **no token reaches the
 * browser.** That is the rule the whole session design exists for, and it is
 * the kind of rule that stays true right up until somebody forwards an
 * upstream body "just for debugging".
 */

test("a wrong password fails the way an operator meets it", async ({ page, consoleErrors }) => {
  await page.goto("/signin");

  await page.getByLabel("Email").fill(OPERATOR.email);
  await page.getByLabel(/^Password/).fill("not-the-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();

  // The server's refusal, said in the panel's words rather than the backend's.
  await expect(page.getByText(/do not match an account/i)).toBeVisible();
  // And still on the sign-in page: a failed sign-in that navigates is a
  // session that was never established looking like one that was.
  await expect(page).toHaveURL(/\/signin/);
  expect(consoleErrors).toEqual([]);
});

/**
 * When the server says how long to wait, the operator is told how long,
 * and cannot extend their own lockout by trying early. The fixture backend
 * throttles two reserved addresses, one with `Retry-After` and one without.
 */
test("a throttled sign-in says how long, and the button waits with it", async ({
  page,
  consoleErrors,
}) => {
  await page.goto("/signin");
  await page.getByLabel("Email").fill(FIXTURE_THROTTLED.withWait);
  await page.getByLabel(/^Password/).fill("anything");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();

  await expect(page.locator("form").getByRole("alert")).toHaveText(
    `Too many attempts. Try again in ${FIXTURE_THROTTLED.seconds} seconds.`,
  );
  const wait = page.getByRole("button", { name: /^Wait \d+ seconds?$/ });
  await expect(wait).toBeDisabled();
  expect(consoleErrors).toEqual([]);
});

test("a throttled sign-in with no stated wait reads as it always did", async ({ page }) => {
  await page.goto("/signin");
  await page.getByLabel("Email").fill(FIXTURE_THROTTLED.withoutWait);
  await page.getByLabel(/^Password/).fill("anything");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();

  await expect(page.locator("form").getByRole("alert")).toHaveText(
    "Too many attempts. Wait a moment and try again.",
  );
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeEnabled();
});

test("signing in reaches the panel, and the browser never holds a token", async ({
  page,
  context,
}) => {
  await page.goto("/signin");

  await page.getByLabel("Email").fill(OPERATOR.email);
  await page.getByLabel(/^Password/).fill(OPERATOR.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();

  await expect(page).not.toHaveURL(/\/signin/);

  // The earlier rule, asserted from the browser's side. The cookies exist — they
  // have to, the session is real — and none of them is readable by script.
  const cookies = await context.cookies();
  const session = cookies.filter((cookie) => /token|session/i.test(cookie.name));
  expect(session.length, "no session cookie was set at all").toBeGreaterThan(0);
  for (const cookie of session) {
    expect(cookie.httpOnly, `${cookie.name} is readable by script`).toBe(true);
  }

  // And nothing put one where a script could find it anyway.
  const stored = await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }));
  expect(stored).not.toMatch(/fixture-(access|refresh)-token/);
});

test("a protected route sends an anonymous visitor to sign in, and back again", async ({
  page,
}) => {
  await page.goto("/catalog/Badge");

  // The proxy's job, and a **UX** boundary rather than an access decision —
  // the server refuses regardless. What it must not do is drop the operator on
  // the dashboard having forgotten where they were going.
  await expect(page).toHaveURL(/\/signin/);

  await page.getByLabel("Email").fill(OPERATOR.email);
  await page.getByLabel(/^Password/).fill(OPERATOR.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();

  await expect(page).toHaveURL(/\/catalog\/Badge/);
});

/**
 * Signing out ends the session and leaves nothing of the operator in
 * this browser — the machine may be a support desk's, and the next person on
 * it is who signing out is for.
 *
 * It did neither. The account menu's *Sign out* was a link to `/signin`, which
 * `proxy.ts` sends a signed-in visitor straight back out of: the operator was
 * returned to the dashboard with both session cookies set and every saved view
 * still in storage.
 */
test("signing out ends the session and forgets the operator, and keeps the device's theme", async ({
  page,
  context,
  consoleErrors,
}) => {
  await page.goto("/signin");
  await page.getByLabel("Email").fill(OPERATOR.email);
  await page.getByLabel(/^Password/).fill(OPERATOR.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).not.toHaveURL(/\/signin/);

  // What a day's work leaves behind: a saved view with a customer's name in
  // its search, a table arrangement, and a theme chosen for this screen.
  await page.evaluate(() => {
    localStorage.setItem("saved-views", JSON.stringify([{ state: { search: "Karimi" } }]));
    localStorage.setItem("table-preferences:users", JSON.stringify({ hidden: ["email"] }));
    localStorage.setItem("theme", "dark");
  });

  const account = page.getByRole("button", { name: /^User\b/ });
  await account.click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/signin/);

  const session = (await context.cookies()).filter((c) => /session|refresh/i.test(c.name));
  expect(session.map((c) => c.name)).toEqual([]);
  const kept = await page.evaluate(() => Object.keys(localStorage).sort());
  expect(kept).toEqual(["theme"]);
  expect(consoleErrors).toEqual([]);
});

test("a second factor is asked for, and signs in", async ({ page, context, consoleErrors }) => {
  await page.goto("/signin");
  await page.getByLabel("Email").fill(FIXTURE_SECOND_STEP.twoFactor);
  await page.getByLabel(/^Password/).fill(OPERATOR.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();

  await expect(page.getByRole("heading", { name: "Two-step code" })).toBeVisible();
  const signedIn = async () => (await context.cookies()).some((c) => /panel_session$/.test(c.name));
  expect(await signedIn()).toBe(false);

  await page.keyboard.type(FIXTURE_SECOND_STEP.code);
  await page.keyboard.press("Enter");
  await expect(page).not.toHaveURL(/\/signin/);
  expect(await signedIn()).toBe(true);
  expect(consoleErrors).toEqual([]);
});

test("a puzzle is solved without asking the operator for anything", async ({
  page,
  consoleErrors,
}) => {
  await page.goto("/signin");
  await page.getByLabel("Email").fill(FIXTURE_SECOND_STEP.proof);
  await page.getByLabel(/^Password/).fill(OPERATOR.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).not.toHaveURL(/\/signin/);
  expect(consoleErrors).toEqual([]);
});

test("a first password is replaced before the panel opens", async ({
  page,
  context,
  consoleErrors,
}) => {
  await page.goto("/signin");
  await page.getByLabel("Email").fill(FIXTURE_FIRST_PASSWORD.email);
  await page.getByLabel(/^Password/).fill(OPERATOR.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();

  await expect(page.getByRole("heading", { name: "Change your password" })).toBeVisible();
  await expect(page.getByRole("navigation")).toHaveCount(0);

  await page.locator("input[name=current-password]").fill(OPERATOR.password);
  await page.locator("input[name=new-password]").fill("a longer password");
  await page.locator("input[name=repeat-password]").fill("a longer password");
  await page.getByRole("button", { name: "Save password" }).click();

  await expect(page.getByRole("heading", { name: "Change your password" })).toHaveCount(0);
  await expect(page.getByRole("navigation").first()).toBeVisible();
  // The same session, now cleared: not swapped for another by a refresh.
  const session = (await context.cookies()).find((c) => /panel_session$/.test(c.name));
  expect(session?.value.startsWith(FIXTURE_FIRST_PASSWORD.accessToken)).toBe(true);
  expect(consoleErrors).toEqual([]);
});

/** Whatever an auth form holds, as it would read in an address. */
const SECRET_IN_ADDRESS =
  /[?&](password|current-password|new-password|repeat-password|code|email)=/;

test("a sign-in typed while the page is still loading never reaches the address", async ({
  page,
  consoleErrors,
}) => {
  const addresses: string[] = [];
  page.on("request", (request) => addresses.push(request.url()));
  // A slow phone: the sign-in page is on screen, from the server, seconds
  // before its scripts arrive.
  await page.route(/\/_next\/static\/chunks\/.+\.js$/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 3000));
    await route.continue();
  });
  await page.goto("/signin", { waitUntil: "commit" });
  await page.getByLabel("Email").fill(OPERATOR.email);
  await page.getByLabel(/^Password/).fill(OPERATOR.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();

  await expect(page.getByRole("navigation").first()).toBeVisible();
  await expect(page).not.toHaveURL(/\/signin/);
  expect(addresses.filter((address) => SECRET_IN_ADDRESS.test(address))).toEqual([]);
  expect(consoleErrors).toEqual([]);
});

test("a first password typed while the page is still loading is kept", async ({
  page,
  consoleErrors,
}) => {
  // A slow phone: the page the sign-in opens is on screen, from the server,
  // seconds before its scripts arrive. Only the scripts: held stylesheets would
  // hold the page back with them.
  let slow = false;
  await page.route(/\/_next\/static\/chunks\/.+\.js$/, async (route) => {
    if (slow) await new Promise((resolve) => setTimeout(resolve, 3000));
    await route.continue();
  });
  await page.goto("/signin");
  await page.getByLabel("Email").fill(FIXTURE_FIRST_PASSWORD.email);
  await page.getByLabel(/^Password/).fill(OPERATOR.password);
  slow = true;
  await page.getByRole("button", { name: "Sign in", exact: true }).click();

  await expect(page.getByRole("heading", { name: "Change your password" })).toBeVisible();
  await page.locator("input[name=current-password]").fill(OPERATOR.password);
  await page.locator("input[name=new-password]").fill("a longer password");
  await page.locator("input[name=repeat-password]").fill("a longer password");
  await page.getByRole("button", { name: "Save password" }).click();

  // The panel opening first: a form sent by the browser itself reloads the
  // page, and the heading is briefly gone while it does.
  await expect(page.getByRole("navigation").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Change your password" })).toHaveCount(0);
  await expect(page).not.toHaveURL(SECRET_IN_ADDRESS);
  expect(consoleErrors).toEqual([]);
});

test("an emailed link sets a new password, and its token never stays in the address", async ({
  page,
  consoleErrors,
}) => {
  await page.goto(`/admin/reset-password/${FIXTURE_RESET_TOKEN}`);
  await expect(page).toHaveURL(/\/reset-password$/);

  await page.locator("input[name=new-password]").fill("a longer password");
  await page.locator("input[name=repeat-password]").fill("a longer password");
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page.getByRole("heading", { name: "Password changed" })).toBeVisible();

  await page.getByRole("link", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/signin$/);
  expect(consoleErrors).toEqual([]);
});
