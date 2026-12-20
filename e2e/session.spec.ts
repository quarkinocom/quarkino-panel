import { FIXTURE_OPERATOR } from "../src/lib/api/fixtures/upstream";
import { expect, test } from "./fixtures";

/**
 * The shell knows who is signed in, from the first HTML.
 *
 * `SessionProvider` was mounted nowhere, so the account menu named the demo
 * user whoever had signed in, and `useSession()` threw on any screen that
 * asked. The fixture operator is signed in for this project, so the menu must
 * name them — and must do it in the server's HTML, which is why the check is
 * made before anything is clicked and the console is held to nothing.
 */
test("the account menu names the signed-in operator", async ({ page, consoleErrors }) => {
  await page.goto("/");
  const trigger = page.getByRole("button", { name: /Fixture$/ });
  await expect(trigger).toBeVisible();
  await trigger.click();
  const menu = page.getByRole("menu");
  // `readSession` joins the backend's first and last name.
  const name = `${FIXTURE_OPERATOR.firstName} ${FIXTURE_OPERATOR.lastName}`;
  await expect(menu.getByText(name, { exact: true })).toBeVisible();
  await expect(menu.getByText(FIXTURE_OPERATOR.email, { exact: true })).toBeVisible();
  expect(consoleErrors).toEqual([]);
});
