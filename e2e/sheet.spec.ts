import type { Locator, Page } from "@playwright/test";

import { expect, test } from "./fixtures";

/**
 * `SheetBody`'s scroll dividers, in a browser, because nothing else can see
 * them.
 *
 * The arithmetic is `tests/components/scroll-overflow.test.ts` and the
 * structure is `tests/components/sheet.test.tsx`; neither can answer whether a
 * line is *drawn*, because jsdom lays nothing out. The catalogue's own gates
 * cannot either, and that is not a gap they should close: every cell is opened
 * at the top of its content and none of them scrolls one, so the matrix shows
 * the same panel in both states however hard it looks at it.
 *
 * Two things are being held here, and the second is the one that would rot
 * silently:
 *
 * - the divider tracks the scroll position, in both directions, and a footer
 *   suppresses the block-end one so two 1px borders never stack into a 2px
 *   line;
 * - the **`ResizeObserver`** path. A viewport that grows until the content
 *   fits has to take the line away, and no render happens when that occurs —
 *   nothing about the component's props changed, so only the observer can
 *   notice. It is also the one path the in-app browser pane cannot exercise at
 *   all: measured while writing this, a `ResizeObserver` in that pane never
 *   fires, not even its initial delivery, for the reason `requestAnimationFrame`
 *   never does there.
 */

/** The scrolling region of the sheet that is currently open. */
function sheetBody(page: Page): Locator {
  return page.locator('[role="dialog"].z-modal div.overflow-y-auto').first();
}

async function dividers(body: Locator): Promise<{ before: string; after: string }> {
  return body.evaluate((node) => {
    const style = getComputedStyle(node);
    return { before: style.borderTopWidth, after: style.borderBottomWidth };
  });
}

async function scrollTo(body: Locator, position: number) {
  await body.evaluate((node, to) => {
    node.scrollTop = to;
  }, position);
  // The class is a function of a scroll event, so wait for the effect rather
  // than for a duration — a fixed pause here is a flaky test on a loaded box.
  await expect
    .poll(async () => body.evaluate((node) => Math.round(node.scrollTop)))
    .toBeGreaterThanOrEqual(Math.min(position, 1));
}

/**
 * How far this body can travel, asked rather than assumed.
 *
 * The first version of the test below scrolled to a hard-coded 40px, which is
 * past the bottom of a filter sheet whose controls are only 59px taller than
 * its box — so it asserted *content below* on a body that had run out of it.
 * A midpoint computed from the element is the same assertion without the
 * assumption, and the number it comes back with is worth reading: it is what
 * decides whether the middle is far enough from either end to be a middle.
 */
async function scrollRange(body: Locator): Promise<number> {
  return body.evaluate((node) => node.scrollHeight - node.clientHeight);
}

test("a scrolled sheet says so, and its footer keeps the line below it to itself", async ({
  page,
}) => {
  await page.goto("/catalog/Sheet");

  await page
    .locator('section[data-catalog-variant="side=end"] figure[data-catalog-state="long"] button')
    .first()
    .click();

  const body = sheetBody(page);
  await expect(body).toBeVisible();

  // At the top of a body that has a footer under it: nothing above to point
  // at, and the footer already draws the line below.
  expect(await dividers(body)).toEqual({ before: "0px", after: "0px" });

  await scrollTo(body, 336);

  // The measurement this whole thing came from. At `scrollTop: 336` the old
  // panel was pixel-identical to the same panel at the top of its content —
  // not one line clipped at the boundary, and 336px of content above it.
  await expect.poll(async () => (await dividers(body)).before).toBe("1px");
  expect((await dividers(body)).after).toBe("0px");

  // And back. A divider that only ever appears is a divider that lies at the
  // top of the list.
  await scrollTo(body, 0);
  await expect.poll(async () => (await dividers(body)).before).toBe("0px");
});

test("a sheet with no footer draws its own line below, and drops it when the content fits", async ({
  page,
}) => {
  /**
   * Short enough that a handful of filter controls do not fit — the sheet caps
   * at 85dvh.
   *
   * **240 and not 320, and the difference is the whole lesson.** At 320 the
   * body overflowed by *36px*, which was never a margin — it was a
   * coincidence, and `--app-density` collected on it the first time the panel's
   * sizes moved: at 0.85 the same controls fit, the body stopped scrolling and
   * the bottom line correctly went away. The test then failed with
   * `after: "0px"` against `"1px"`, which says nothing about the cause and cost
   * a browser probe to diagnose.
   *
   * Measured across both, so the number is chosen rather than found:
   *
   * | viewport | range at density 1 | at 0.85 |
   * |---|---|---|
   * | 320px | 36px | **0** |
   * | 280px | 70px | 24px |
   * | 240px | 104px | 58px |
   *
   * And the premise is asserted below rather than assumed, so the next thing
   * that makes this content fit fails by name.
   */
  await page.setViewportSize({ width: 375, height: 240 });
  await page.goto("/catalog/FilterBar");

  /**
   * The `empty` cell, and not `.first()` any more.
   *
   * This used to take whichever cell came first under a comment saying "this is
   * the shape every Sheet call site in this repo has: a scrolling body and no
   * footer at all". It is not that shape any more — the filter sheet carries a
   * footer now, because the panel was covering the count it was changing.
   *
   * `empty` is the one cell that still has none, and the reason is the thing
   * the assertion below is worth having: `resultCount` is optional, and a
   * caller who has no count gets no summary rather than a row saying nought.
   * So the footerless branch stays exercised by the state whose whole point is
   * that the footer is absent, rather than by a cell that happens to be first.
   */
  await page
    .locator('figure[data-catalog-state="empty"]')
    .getByRole("button", { name: "Filters" })
    .click();

  const body = sheetBody(page);
  await expect(body).toBeVisible();

  /**
   * The premise, before anything is concluded from it: this body has to
   * overflow, or every assertion below is about a sheet that fits and passes
   * or fails for the wrong reason.
   */
  const range = await scrollRange(body);
  expect(
    range,
    "the sheet body must overflow for the divider assertions to mean anything — " +
      "if this is 0, the viewport is no longer shorter than the content, and the " +
      "number in setViewportSize needs re-measuring rather than the component fixing",
  ).toBeGreaterThan(8);

  // Measured on mount, in the layout effect, so the line is in the first paint
  // rather than arriving one frame later.
  await expect.poll(async () => await dividers(body)).toEqual({ before: "0px", after: "1px" });

  // Far enough from both ends to be a middle, and the assertion above has
  // already established there is something to travel through.
  await scrollTo(body, Math.round(range / 2));
  await expect.poll(async () => await dividers(body)).toEqual({ before: "1px", after: "1px" });

  await scrollTo(body, 10_000);
  await expect.poll(async () => (await dividers(body)).after).toBe("0px");

  /**
   * The `ResizeObserver` half. Nothing re-renders when a viewport grows — the
   * body's props are identical and its content is unchanged — so a component
   * that measured only on render would keep a line pointing at content that
   * now fits on screen.
   */
  await page.setViewportSize({ width: 375, height: 812 });
  await expect.poll(async () => await dividers(body)).toEqual({ before: "0px", after: "0px" });
});
