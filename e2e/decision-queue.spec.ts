import { expect, test } from "./fixtures";

/**
 * A decision queue driven end to end, and through its partial state —
 * the flow an earlier issue deferred for want of a screen.
 *
 * The live catalogue cell refuses its second item once, the way a server
 * refuses a decision on something that changed after it was listed. So this is
 * the normal case in a queue rather than a staged error: one decision fails
 * while the others go through, the operator is already on the next item, and
 * the failure waits for them with the server's words and a retry.
 *
 * Every step is a key press on the control that has focus, because an operator
 * deciding two hundred items does not reach for the mouse.
 */
test("decide, refuse with a reason, skip, then retry the one the server refused", async ({
  page,
  consoleErrors,
}) => {
  await page.goto("/catalog/DecisionQueue");
  const cell = page.locator('figure[data-catalog-state="default"]').first();
  const queue = cell.getByRole("region", { name: "Requests awaiting a decision" });
  const current = queue.locator("article").getByRole("heading");

  await expect(current).toHaveText("Request 1041 from Maryam Rostami");
  await queue.getByRole("button", { name: "Approve" }).press("Enter");

  // The queue moved on at once, and took focus with it.
  await expect(current).toHaveText("درخواست ۱۰۴۲ از آرمان کریمی");
  await expect(current).toBeFocused();

  // A refusal without its reason is stopped at the field, before anything is sent.
  await queue.getByRole("button", { name: "Reject" }).press("Enter");
  const reason = queue.getByLabel(/^Reason/);
  await expect(reason).toBeFocused();
  await expect(reason).toHaveAttribute("aria-invalid", "true");
  await reason.pressSequentially("The figures are still being checked.");
  await queue.getByRole("button", { name: "Reject" }).press("Enter");

  await expect(current).toHaveText("Request 1043 from Sara Ahmadi");
  await queue.getByRole("button", { name: "Skip for now" }).press("Enter");

  // Partial: the refusal arrives while the operator is elsewhere, is announced,
  // and is listed with the server's own words beside what went through.
  await expect(queue.getByRole("status")).toHaveText("1 decision did not go through");
  await expect(queue).toContainText("Reject: This request changed after it was listed.");
  const summary = queue.getByRole("heading", { name: "Nothing left to decide" });
  await expect(summary).toBeFocused();

  await queue.getByRole("button", { name: "Try again" }).press("Enter");
  await expect(queue.getByRole("button", { name: "Try again" })).toHaveCount(0);
  await expect(queue.getByRole("status")).toHaveText("");

  // The skipped item was never decided, and the way back to it is offered.
  const list = queue.getByRole("list", { name: "Items in this queue" });
  await expect(list).toContainText("Decided: Approve");
  await expect(list).toContainText("Decided: Reject");
  await expect(list).toContainText("Skipped, not decided");
  await queue.getByRole("button", { name: "Back to the skipped item" }).press("Enter");
  await expect(current).toHaveText("Request 1043 from Sara Ahmadi");
  await expect(current).toBeFocused();

  expect(consoleErrors).toEqual([]);
});
