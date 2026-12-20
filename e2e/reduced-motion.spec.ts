import { expect, test } from "./fixtures";

/**
 * Reduced motion removes the wait as well as the movement.
 *
 * The global block collapsed durations and left delays, so a stagger kept its
 * wait: `StatusReadout`'s rows were each withheld for `180ms + row × 60ms` and
 * then appeared with no motion. Read on the first frame after opening — the
 * moment a delay would still be holding the last row back.
 */
test("under reduced motion every row of an opened readout is there at once", async ({
  page,
  consoleErrors,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/catalog/StatusReadout");
  const cell = page.locator('figure[data-catalog-state="long"]').first();
  const trigger = cell.getByRole("button").first();
  await trigger.focus();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");

  const opacities = await cell.evaluate(
    (figure) =>
      new Promise<string[]>((resolve) =>
        requestAnimationFrame(() =>
          resolve(
            [...figure.querySelectorAll(".status-readout-row")].map(
              (row) => getComputedStyle(row).opacity,
            ),
          ),
        ),
      ),
  );
  expect(opacities.length).toBeGreaterThanOrEqual(3);
  expect(
    opacities.every((opacity) => opacity === "1"),
    `rows: ${opacities.join(" ")}`,
  ).toBe(true);
  expect(consoleErrors).toEqual([]);
});
