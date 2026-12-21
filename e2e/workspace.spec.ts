import { expect, test } from "./fixtures";

/**
 * The workspace in the chrome and in the address, against the fixture
 * backend's three workspaces.
 *
 * What the cache does on a switch — the new workspace's rows and never the old
 * ones under its name — is held in `tests/lib/workspace-cache.test.tsx`, because
 * no screen in the base reads a list through the cache. This holds the half a
 * browser is needed for: the switcher names where the operator is, a switch is
 * in the URL, and the URL survives a navigation that knew nothing about it and
 * a reload.
 */
const trigger = (page: import("@playwright/test").Page) =>
  page.getByRole("button", { name: /Workspace: / }).first();

test("the switcher names the workspace, and a switch is in the address", async ({
  page,
  consoleErrors,
}) => {
  await page.goto("/");
  // The address is given the workspace the operator is in, with `replace`.
  await expect(page).toHaveURL(/[?&]workspace=ws-north\b/);
  await expect(trigger(page)).toHaveAccessibleName(/Workspace: North$/);

  await trigger(page).click();
  await page.getByRole("menuitemradio", { name: "South" }).click();
  await expect(page).toHaveURL(/[?&]workspace=ws-south\b/);
  await expect(trigger(page)).toHaveAccessibleName(/Workspace: South$/);

  // A link that knows nothing about workspaces does not move the operator.
  await page.goto("/catalog");
  await expect(page).toHaveURL(/\/catalog\?workspace=ws-south\b/);
  await expect(trigger(page)).toHaveAccessibleName(/Workspace: South$/);

  // Nor does a reload of an address without one: the choice is remembered.
  await page.goto("/catalog/Badge");
  await page.reload();
  await expect(page).toHaveURL(/[?&]workspace=ws-south\b/);
  expect(consoleErrors).toEqual([]);
});

test("a switch leaves the list's own query behind rather than carrying it into another workspace", async ({
  page,
}) => {
  await page.goto("/catalog?workspace=ws-north&page=2&search=a");
  await trigger(page).click();
  await page.getByRole("menuitemradio", { name: "East" }).click();
  await expect(page).toHaveURL(/\/catalog\?workspace=ws-east$/);
});

test("a link to a workspace the operator is not in says so, with the way out", async ({
  page,
  consoleErrors,
}) => {
  await page.goto("/catalog?workspace=somebody-elses");
  await expect(
    page.getByRole("heading", { level: 1, name: "You no longer have access to this workspace" }),
  ).toBeVisible();
  // Not quietly swapped for another one: the address still says what was asked.
  await expect(page).toHaveURL(/workspace=somebody-elses/);
  await expect(trigger(page)).toBeHidden();

  await page.getByRole("button", { name: "Open North" }).click();
  await expect(page).toHaveURL(/\/catalog\?workspace=ws-north$/);
  await expect(trigger(page)).toHaveAccessibleName(/Workspace: North$/);
  expect(consoleErrors).toEqual([]);
});
