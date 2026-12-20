import { expect, hydrated, test, useLocale } from "./fixtures";

/**
 * A numbered pager narrows its window before it wraps.
 *
 * jsdom lays nothing out, so `fitPagination` is held as arithmetic in
 * `pagination-window.test.ts` and this holds the half only a browser can: that
 * the measurements it is handed are the real ones, at the panel's density,
 * and that a row given the room it asked for really is one line. Each width
 * is set on the nav itself, which is what the pager measures, and it runs past
 * the catalogue cell on purpose: the cell is about 290px, which is the five-page
 * window, and the seven-page one needs about 315.
 */
for (const locale of ["en", "fa"] as const) {
  test(`the numbered row is one line from 240px up, and nothing clips a focus ring (${locale})`, async ({
    page,
    consoleErrors,
  }) => {
    await useLocale(page, locale);
    await page.goto("/catalog/Pagination");
    await hydrated(page);
    // The `long` cell under `pill`: 48 pages, on page 12, the widest window.
    const nav = page.locator('figure[data-catalog-state="long"] nav').first();

    const drawn: string[] = [];
    for (let width = 240; width <= 480; width += 8) {
      // `flex: none` as well, because the cell is a flex row about 290px wide
      // and a width alone would be shrunk back into it.
      await nav.evaluate((element, w) => {
        (element as HTMLElement).style.flex = "none";
        (element as HTMLElement).style.width = `${w}px`;
      }, width);
      // Two frames: the observer reports after layout, and the row it chose
      // lays out in the frame after that.
      await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      );
      const shape = await nav.evaluate((element) => {
        const bar = element.firstElementChild as HTMLElement;
        const items = [...bar.querySelectorAll(":scope > *, :scope > ul > li")].filter(
          (child) => child.tagName !== "UL",
        );
        // One line when every item overlaps every other vertically — the
        // readout is shorter than a button and centred against it, so equal
        // tops would be the wrong question.
        const boxes = items.map((item) => item.getBoundingClientRect());
        const oneLine =
          Math.max(...boxes.map((box) => box.top)) < Math.min(...boxes.map((box) => box.bottom));
        return {
          lines: oneLine ? 1 : 2,
          overflows: bar.scrollWidth > bar.clientWidth + 1,
          pages: bar.querySelectorAll("ul > li").length,
          clips: [element, bar, bar.querySelector("ul")].some(
            (box) => box !== null && getComputedStyle(box).overflowX !== "visible",
          ),
        };
      });
      expect(shape.lines, `one line at ${width}px`).toBe(1);
      expect(shape.overflows, `nothing past the bar at ${width}px`).toBe(false);
      // No scroller anywhere up to the bar: `overflow` clips `outline-offset`.
      expect(shape.clips, `a scroller at ${width}px would clip the ring`).toBe(false);
      drawn.push(`${width}:${shape.pages || "readout"}`);
    }

    // All three shapes are reached, in order, as the room grows.
    const shapes = [...new Set(drawn.map((entry) => entry.split(":")[1]))];
    expect(shapes).toEqual(["readout", "5", "7"]);
    expect(consoleErrors).toEqual([]);
  });
}
