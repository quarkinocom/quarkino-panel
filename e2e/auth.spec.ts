import { FIXTURE_THROTTLED } from "../src/lib/api/fixtures/upstream";
import { OPERATOR, expect, test } from "./fixtures";
import { absentRoutes } from "./app-routes";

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
  await page.goto("/calendar");

  // The proxy's job, and a **UX** boundary rather than an access decision —
  // the server refuses regardless. What it must not do is drop the operator on
  // the dashboard having forgotten where they were going.
  await expect(page).toHaveURL(/\/signin/);

  await page.getByLabel("Email").fill(OPERATOR.email);
  await page.getByLabel(/^Password/).fill(OPERATOR.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();

  await expect(page).toHaveURL(/\/calendar/);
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

  // On a phone the account menu is inside *Settings and account*.
  const account = page.getByRole("button", { name: /^User\b/ });
  const phoneMenu = page.getByRole("button", { name: "Settings and account" });
  // Wait for whichever the width draws before asking which it is: straight
  // after the sign-in redirect the header may not be painted yet, and
  // `isVisible()` answers at once rather than waiting.
  await expect(account.or(phoneMenu).first()).toBeVisible();
  if (!(await account.isVisible())) await phoneMenu.click();
  await account.click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/signin/);

  const session = (await context.cookies()).filter((c) => /session|refresh/i.test(c.name));
  expect(session.map((c) => c.name)).toEqual([]);
  const kept = await page.evaluate(() => Object.keys(localStorage).sort());
  expect(kept).toEqual(["theme"]);
  expect(consoleErrors).toEqual([]);
});

/**
 * Self-registration is off in the base, and off means absent rather than
 * inert — no route, no link on `/signin`, no entry in the navigation. The form
 * itself is held in `tests/components/sign-up-form.test.tsx`, which is the only
 * place it can render while the switch is off. The test follows the switch
 * through `absentRoutes`, so a fork that turns registration on is not failed
 * by it.
 */
test("with self-registration off, nothing offers a way to sign up", async ({
  page,
  consoleErrors,
}) => {
  test.skip(
    !absentRoutes(".").some((route) => route.path === "/signup"),
    "self-registration is switched on in src/config/auth.ts",
  );
  await page.context().clearCookies();
  const response = await page.goto("/signup");
  expect(response?.status()).toBe(404);

  await page.goto("/signin");
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
  await expect(page.locator('a[href="/signup"]')).toHaveCount(0);

  // Signed in, the navigation has no entry for it either.
  await page.getByLabel("Email").fill(OPERATOR.email);
  await page.getByLabel(/^Password/).fill(OPERATOR.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).not.toHaveURL(/\/signin/);
  // The premise first: the group is opened and draws its links, sign-in among
  // them, so a missing sign-up is the switch and not a collapsed menu.
  await page.getByRole("button", { name: "Authentication" }).first().click();
  await expect(page.locator('a[href="/signin"]').first()).toBeVisible();
  await expect(page.locator('a[href="/signup"]')).toHaveCount(0);
  expect(consoleErrors).toEqual([]);
});
