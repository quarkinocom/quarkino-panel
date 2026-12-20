import type { Locator, Page } from "@playwright/test";

import { expect, settle } from "./fixtures";

/**
 * Opening a surface, and putting the page back.
 *
 * An earlier issue decided that a catalogue cell keeps its trigger and the **gate** opens
 * what is behind it, and `e2e/catalogue.spec.ts` has done that since. An earlier issue gave
 * it a second axis. `e2e/visual.spec.ts` was given neither, so for twenty
 * entries it photographed and style-snapshotted a closed button and filed the
 * result under the component behind it.
 *
 * This file is that machinery, moved out of the gate that grew it so both can
 * use it. Everything here was learned the hard way in earlier issues, and
 * the doc comments are kept intact because each of them is a defect somebody
 * already paid for — the residents that are furniture rather than surface, the
 * pointer that has to leave a hover trigger before the next one is approached,
 * and the reload that is the only reset a floating window answers.
 *
 * What did **not** move is the measuring. `catalogue.spec.ts` folds a surface
 * into a `CellShape` to judge whether two cells are distinguishable;
 * `visual.spec.ts` reads computed styles off it under the earlier element rule.
 * Those are two different questions about the same open panel, and one gesture
 * now serves both.
 */

/** How a cell's surface is opened, and what to type into it once it is. */
export interface SurfaceGesture {
  open: "click" | "right-click" | "hover";
  query?: string;
}

export const LAYER_ROOT = "#layer-root";

/**
 * What is in the layer root before *this* trigger is pressed.
 *
 * The toast viewport is mounted there for the life of the page — a `region`
 * wrapping an empty `ol` — so "the layer root has children in it" is true from
 * the first paint and cannot mean "something opened". Marked and filtered out
 * of every measurement, which is the difference between a guard and a
 * decoration: without it `openSurface` could never return `null`, and the
 * check that a declared trigger actually opens something would pass for a
 * trigger that opens nothing.
 *
 * Two corrections, both from an earlier issue and both from the same cause — the first
 * surface that lands *inside* a resident rather than beside one:
 *
 *  - **every descendant, not the direct children.** A resident is an element
 *    that was already here, and `measureBox` asks each element rather than its
 *    ancestors. The old pair — mark the children, exclude anything inside one
 *    — could not tell a toast that has just arrived in the viewport from the
 *    viewport it arrived in, and excluded both.
 *  - **before every gesture, not once per page.** A `Toast` answers no
 *    Escape and dismisses itself six seconds later, so `closeEverything`
 *    cannot clear one and the next combination would be measured with the
 *    previous combination's toast still in the list. Re-marking makes whatever
 *    is left over part of the furniture, which is what it now is.
 */
export async function markResidents(page: Page) {
  await page.evaluate((selector) => {
    const root = document.querySelector(selector);
    for (const node of root?.querySelectorAll("*") ?? []) {
      node.setAttribute("data-catalog-resident", "");
    }
  }, LAYER_ROOT);
}

/**
 * The surface a cell's trigger opens, measured wherever it portalled to.
 *
 * The earlier half of the work that needs a browser. A third of the states an earlier issue
 * found undemonstrated were the same shape — real, correctly set, and inside
 * something the catalogue never opened — and the answer chosen was to leave
 * the page alone and open it here instead. The page keeps a trigger because
 * that is what the component is: an open `Modal` puts `aria-hidden="true"` on
 * the application root and `overflow: hidden` on `<body>`, and an open popper
 * is `position: fixed`, so a grid of three of them shows less than a grid of
 * three triggers, not more.
 *
 * Returns `null` when the trigger opened nothing, which `judge` reports rather
 * than shrugging at: the combined shape carries the cell's own content, so a
 * surface that never arrived would still differ from every closed cell in the
 * matrix and pass while proving nothing.
 */
export async function openSurfaceGesture(
  page: Page,
  cell: Locator,
  overlay: SurfaceGesture,
): Promise<void> {
  await closeEverything(page, overlay.open);
  // Whatever is in the layer root now is furniture, and only what this gesture
  // adds is the surface. See `markResidents`.
  await markResidents(page);

  if (overlay.open === "right-click") {
    // The box rather than the trigger inside it: a `ContextMenuTrigger` fills
    // the preview frame, so its centre and the frame's centre are the same
    // point, and nothing here has to know what tag the trigger chose.
    await cell.locator("> div").click({ button: "right" });
  } else {
    // `Combobox` opens on the input rather than a button — there is no
    // chevron to press — and `Select` and every menu open on a button. The
    // disabled ones are excluded because a disabled trigger opens nothing and
    // clicking it would time out rather than say so.
    //
    // A control that *says* it opens something comes first. The first button
    // in the cell is only the trigger while nothing else in it is a button,
    // and an earlier issue put one before it: `FilterBar`'s search box grew a clear
    // button, and the gate cleared the search instead of opening the sheet.
    const announced = cell.locator(
      "button[aria-haspopup]:not([disabled]), button[aria-expanded]:not([disabled])",
    );
    const trigger =
      (await announced.count()) > 0
        ? announced.first()
        : cell.locator('button:not([disabled]), input[role="combobox"]:not([disabled])').first();
    // A hover surface is held open by the pointer, so the gesture is where it
    // *stays* rather than something that happens and is over. Pressing one of
    // these would close it: Radix's tooltip dismisses on `pointerdown`, which
    // is the gesture that opens every other surface in this file.
    if (overlay.open === "hover") await trigger.hover();
    else await trigger.click();
  }

  // Waited for by content and not by a duration. An empty layer root is a real
  // answer — it is what "the trigger opened nothing" looks like — so a sleep
  // long enough to be safe would be a sleep on every entry, and one short
  // enough to be cheap would report a slow surface as a missing one.
  //
  // Anything not marked, at any depth, rather than a direct child: a toast
  // lands inside the viewport that was already there, so waiting for the layer
  // root to gain a child would return instantly and wait for nothing.
  await page
    .locator(`${LAYER_ROOT} *:not([data-catalog-resident])`)
    .first()
    .waitFor({ state: "visible", timeout: 3_000 })
    .catch(() => {});
  await settle(page, { quietMs: 200, capMs: 1_000 });

  // A surface whose states are about a search rather than about the panel.
  // `CommandPalette` is the only one: it makes no request until something is
  // typed, so its `loading`, `empty` and `read-only` cells were three
  // identical palettes even with the palette open — which is what this gate
  // reported on its first run, and the reason the declaration carries a term.
  if (overlay.query) {
    await page
      .locator(`${LAYER_ROOT} input:not([data-catalog-resident])`)
      .first()
      .fill(overlay.query);
    await settle(page, { quietMs: 250, capMs: 2_000 });
  }
}

/**
 * The layer root, empty again.
 *
 * Escape first, because that is what dismisses a layer and what an operator
 * would press. A floating window does not answer it — it is not a dismissable
 * layer, it is a window, and closing one is a click on its own control — so
 * the fallback is a reload, which is the single reset that works for every
 * surface without this function having to know which is which.
 */
export async function closeEverything(
  page: Page,
  opened: "click" | "right-click" | "hover" = "click",
) {
  const layer = page.locator(LAYER_ROOT);

  /**
   * The pointer, off the trigger, before anything else is tried.
   *
   * A hover surface is not dismissed, it is *left* — and the pointer stays
   * wherever the last gesture put it, so an Escape that closed the bubble
   * would be followed by a page that re-opens it the moment anything moves.
   * Worse for the comparison this all feeds: the next combination's `hover()`
   * is a move from one trigger to the next, and a bubble still up from the
   * previous one is a surface the measurement would read as this one's — the
   * residue defect an earlier issue found from the other end.
   *
   * Only for the gesture that needs it. The two press gestures leave nothing
   * held, and moving the mouse under all fourteen of the entries that use them
   * would be a change to a pass that works.
   */
  if (opened === "hover") await page.mouse.move(0, 0);
  /**
   * Any descendant that was not here before the gesture, not any child.
   *
   * The same correction `measureBox` needed and for the same cause: a
   * toast lands *inside* the viewport that was already there, so a check on
   * the direct children reported an empty layer root while a toast was on
   * screen — and this function then left it there.
   *
   * Which mattered more than tidiness. Radix's viewport grows two focus
   * proxies the first time it holds anything and keeps them while it does, so
   * the **first** surface a page opens carries furniture the later ones find
   * already marked. Measured with the defect injected on purpose: three
   * combinations rendering identically were reported as two, and the one that
   * escaped was the first. A comparison between combinations is only worth
   * anything if every combination starts from the same page, and the reload
   * below is what guarantees that for a surface Escape does not dismiss.
   */
  const occupied = () =>
    layer.evaluate((node) =>
      [...node.querySelectorAll("*")].some((el) => !el.hasAttribute("data-catalog-resident")),
    );

  // Twice, not once: a dropdown opened inside a floating window takes an
  // Escape of its own before the window hears one. Not more than twice, because
  // the surface that ignores Escape ignores it every time, and each extra
  // attempt is a second spent proving that again — `WindowProvider` is the
  // slowest entry in this file and every one of those seconds is its.
  for (let attempt = 0; attempt < 2; attempt += 1) {
    if (!(await occupied())) return;
    await page.keyboard.press("Escape");
    await expect
      .poll(occupied, { timeout: 600 })
      .toBe(false)
      .catch(() => {});
  }

  if (!(await occupied())) return;
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.locator("figure[data-catalog-state]").first()).toBeVisible();
  await settle(page, { capMs: 1_200 });
  // The marks went with the old document.
  await markResidents(page);
}
