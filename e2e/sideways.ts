import type { Page } from "@playwright/test";

import { paint } from "./fixtures";

/**
 * The page body never scrolls sideways, measured one way for the catalogue
 * and for the routes.
 *
 * One implementation with two callers, on `ICON_HALO`'s terms: a second copy
 * of the measurement is a second opinion about what "sideways" means, and the
 * two drift until one of them passes a page the other would fail.
 */

/** Both, because `a11y-rtl` says direction is where layout breaks. */
export const SIDEWAYS_DIRECTIONS = ["ltr", "rtl"] as const;

/** The lever `src/app/layout.tsx` pulls, pulled by hand. */
export async function setPageDirection(page: Page, direction: "ltr" | "rtl") {
  await page.evaluate((value) => document.documentElement.setAttribute("dir", value), direction);
  await paint(page);
}

/**
 * How far past the viewport the document goes, and what is doing it.
 *
 * The number alone names no component — every one of the eight entries
 * reported "the body is 44px too wide" and the cause was in a footer nobody
 * would have looked at. So the widest offending box is reported with it.
 *
 * Anything inside a scroll container is skipped, and that is the rule
 * `responsive` actually states: a wide table *may* overflow, inside its own
 * `overflow-x-auto` box, and only the page body may not. Without the check
 * this would blame the widest cell of a table that is behaving correctly.
 *
 * **"Inside" means inside the containing-block chain, not the DOM.** An
 * absolutely positioned box is clipped only by a scroller that is, or sits
 * above, its containing block. An `sr-only` note in a table cell whose
 * scroller is `position: static` takes its containing block from further up
 * the page, escapes the clip, and widens the document. That is how
 * `/basic-tables` scrolled 255px sideways at 1024, and it is how
 * `TabsList` did it before that. Walking the DOM, this skipped the escaped span
 * as "inside a scroller" and blamed *"a margin or a gap"* both times. A `fixed`
 * box is skipped: it adds nothing to the document's scrollable overflow.
 *
 * The edge that counts flips with direction: in a right-to-left page the
 * viewport's far edge is `left: 0`.
 */
export function measureSideways() {
  const root = document.documentElement;
  const past = Math.max(
    0,
    Math.max(root.scrollWidth - root.clientWidth, document.body.scrollWidth - root.clientWidth),
  );
  if (past === 0) return { past: 0, blame: "" };

  const rtl = getComputedStyle(root).direction === "rtl";
  let worst = { over: 0, blame: "nothing measurable — the overflow is in a margin or a gap" };

  for (const node of document.querySelectorAll<HTMLElement>("body *")) {
    const box = node.getBoundingClientRect();
    if (box.width === 0 && box.height === 0) continue;
    const over = Math.round(rtl ? -box.left : box.right - root.clientWidth);
    if (over <= 0 || over <= worst.over) continue;

    const position = getComputedStyle(node).position;
    if (position === "fixed") continue;

    let clipped = false;
    // While `escaping`, the walk is still below this box's containing block,
    // and a static ancestor there does not clip it however it overflows.
    let escaping = position === "absolute";
    for (let parent = node.parentElement; parent; parent = parent.parentElement) {
      const style = getComputedStyle(parent);
      if (escaping && style.position === "static" && style.transform === "none") continue;
      if (style.overflowX !== "visible") {
        clipped = true;
        break;
      }
      escaping = style.position === "absolute";
    }
    if (clipped) continue;

    const text = (node.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 60);
    worst = {
      over,
      blame:
        `<${node.tagName.toLowerCase()}> ${text ? `"${text}"` : "(no text)"} ` +
        `class="${(node.getAttribute("class") ?? "").slice(0, 120)}"`,
    };
  }

  return { past, blame: worst.blame };
}
