import { expect, test } from "./fixtures";

/**
 * A printed page is its content column, on light tokens, whatever the
 * screen is showing.
 *
 * There was no `@media print` and no `print:` utility anywhere, so printing a
 * record printed the sidebar, the sticky header and the bottom bar beside a
 * squeezed column — and an operator on the dark theme printed near-black.
 * Measured in print emulation rather than from a PDF, because what decides
 * the page is the computed style, and that can be named in an assertion.
 */
for (const [width, height] of [
  [1280, 900],
  [375, 812],
] as const) {
  test(`a route prints as its content alone, light, at ${width}px`, async ({
    page,
    consoleErrors,
  }) => {
    await page.setViewportSize({ width, height });
    // The operator has chosen dark for the screen.
    await page.addInitScript(() => localStorage.setItem("theme", "dark"));
    await page.goto("/users");
    await expect(page.getByRole("table").first()).toBeVisible();
    await page.emulateMedia({ media: "print" });

    const printed = await page.evaluate(() => {
      const display = (selector: string) => {
        const element = document.querySelector(selector);
        return element ? getComputedStyle(element).display : "absent";
      };
      const main = document.querySelector("main")!;
      const row = document.querySelector("tbody tr");
      const head = document.querySelector("thead");
      return {
        stillDarkOnScreen: document.documentElement.classList.contains("dark"),
        chrome: {
          sidebar: display("aside[id]"),
          header: display("header.sticky"),
          bottomBar: display("[data-bottom-nav]"),
          layers: display("#layer-root"),
        },
        columnOffset: getComputedStyle(main.parentElement!).marginInlineStart,
        surface: getComputedStyle(document.documentElement)
          .getPropertyValue("--app-surface")
          .trim(),
        head: head ? getComputedStyle(head).display : "absent",
        row: row ? getComputedStyle(row).breakInside : "absent",
      };
    });

    // The screen's choice is untouched; only paper is light.
    expect(printed.stillDarkOnScreen).toBe(true);
    expect(printed.chrome).toEqual({
      sidebar: "none",
      header: "none",
      bottomBar: "none",
      layers: "none",
    });
    expect(printed.columnOffset).toBe("0px");
    expect(printed.surface).toBe("#fff");
    // A header on every page, and no row torn across a break.
    expect(printed.head).toBe("table-header-group");
    expect(printed.row).toBe("avoid");
    expect(consoleErrors).toEqual([]);
  });
}

test("the screen is unchanged by any of it", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("theme", "dark"));
  await page.goto("/users");
  await expect(page.getByRole("table").first()).toBeVisible();
  const surface = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue("--app-surface").trim(),
  );
  // Dark on screen still resolves to the dark surface.
  expect(surface).not.toBe("#fff");
  await expect(page.locator("aside[id]")).toBeVisible();
});

/**
 * A record meant for paper. The print button is the only control on it
 * and it is not printed; the card stops being a card; the ground is the
 * surface; and a sum is the whole figure, never the compact one a screen card
 * uses — "IRR 74.3M" on a statement is a different claim from the total.
 */
test("a record prints as the document alone, on a white ground, with full figures", async ({
  page,
  consoleErrors,
}) => {
  await page.addInitScript(() => localStorage.setItem("theme", "dark"));
  await page.goto("/statement");
  const print = page.getByRole("button", { name: "Print" });
  await expect(print).toBeVisible();

  // The button prints — the dialog itself cannot be driven, so it is counted.
  await page.evaluate(() => {
    (window as unknown as { printed: number }).printed = 0;
    window.print = () => {
      (window as unknown as { printed: number }).printed += 1;
    };
  });
  await print.click();
  expect(await page.evaluate(() => (window as unknown as { printed: number }).printed)).toBe(1);

  await page.emulateMedia({ media: "print" });
  const paper = await page.evaluate(() => {
    const article = document.querySelector("article")!;
    const style = getComputedStyle(article);
    return {
      // Hidden by the toolbar around it, so the button's own `display` is
      // still its screen one: what is asked is whether it is drawn at all.
      button: [...document.querySelectorAll("button")]
        .find((b) => b.textContent?.includes("Print"))!
        .checkVisibility(),
      border: style.borderTopWidth,
      ground: getComputedStyle(document.body).backgroundColor,
      text: article.textContent ?? "",
    };
  });
  expect(paper.button).toBe(false);
  expect(paper.border).toBe("0px");
  expect(paper.ground).toBe("rgb(255, 255, 255)");
  expect(paper.text).toContain("74,250,000");
  expect(paper.text).toContain("seventy-four million two hundred fifty thousand rials");
  expect(consoleErrors).toEqual([]);
});
