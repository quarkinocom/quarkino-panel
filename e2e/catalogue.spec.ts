import { readFileSync } from "node:fs";

import type { Locator, Page } from "@playwright/test";

import { coversCombination } from "../src/catalog/states";
import { addTestStyle, expect, paint, settle, STILL_CSS, test } from "./fixtures";
import { measureSideways, setPageDirection, SIDEWAYS_DIRECTIONS } from "./sideways";
import {
  closeEverything,
  LAYER_ROOT,
  markResidents,
  openSurfaceGesture,
  type SurfaceGesture,
} from "./surfaces";
import {
  combine,
  CONTROL_ATTRIBUTES,
  judgeEntry,
  judgeVariantSurfaces,
  LIVE_ONLY,
  type CellShape,
  type CombinationMeasurement,
  type SurfaceMeasurement,
} from "./state-demonstration";

/**
 * The assembled application, exercised where this base actually assembles one.
 *
 * The flows AC 2 names — list → filter → detail → edit → save, a bulk action,
 * a capability-gated screen — need *screens*, and this base has none by
 * design: a product screen is product vocabulary in structure before it is in
 * words, and an earlier issue builds one per product as the fork spikes.
 *
 * What it does have is the catalogue, and that is not a mock page. It renders
 * the real `DataTable` against real fixtures, with `useTablePreferences`
 * writing to real storage — a table that pages, sorts, selects and hides
 * columns, inside the real shell. That is where these assertions belong until
 * there is a screen.
 */

test("the catalogue lists every entry and finds one by what it does", async ({ page }) => {
  await page.goto("/catalog");

  // Searchable by name *or* by what a component does — the claim the
  // catalogue's own summary makes, checked rather than trusted.
  const search = page
    .getByRole("searchbox")
    .or(page.getByPlaceholder(/search/i))
    .first();
  await search.fill("keyboard");

  await expect(page.getByRole("link", { name: /TreeView/ })).toBeVisible();
});

test("a table pages, and the second page is not the first", async ({ page, isMobile }) => {
  await page.goto("/catalog/DataTable");

  // A phone draws each row as a card. The server cannot know that it is one, so
  // the table is there first: waiting for the cards waits for the right one.
  const table = page.getByRole("table").first();
  const cards = page.getByRole("list", { name: "Records", exact: true });
  const row = isMobile
    ? cards.first().getByRole("listitem").first()
    : table.locator("tbody tr").first();
  await expect(row).toBeVisible();

  const firstPage = await row.innerText();

  const next = page.getByRole("button", { name: /next/i }).first();
  await next.click();

  // The failure this catches is the one that looks like success: an adapter
  // that renames a page parameter an endpoint does not read answers with the
  // same rows and a different page number.
  await expect(async () => {
    expect(await row.innerText()).not.toBe(firstPage);
    // This page draws every state of the table, and a loaded phone takes long over it.
  }).toPass({ timeout: 15_000 });
});

test("a form refuses an invalid value and says which field", async ({ page }) => {
  await page.goto("/catalog/SchemaForm");

  const save = page.getByRole("button", { name: /save|ذخیره/i }).first();
  await save.click();

  // Attached to a control rather than printed in a summary: the operator has
  // to be taken to the field, and a screen reader told which one.
  await expect(page.locator("[aria-invalid='true']").first()).toBeVisible();
});

/**
 * The padding is part of the control, and clicking it must not throw focus away.
 *
 * `Combobox` publishes its active option through `aria-activedescendant` rather
 * than by moving focus into the list, and that attribute is only honoured while
 * **the element publishing it has focus**. So a listbox opened with focus on
 * `<body>` announces nothing and answers no key — it is not a degraded control,
 * it is an unusable one, and the only way out is a click somewhere else.
 *
 * That is what a pointerdown on the anchor did: the handler focused the input,
 * and the default action of a pointerdown on a non-focusable `<div>` took it
 * straight back off again, afterwards. `ReferencePicker` and
 * `schema-forms`' REFERENCE field render through this component and inherited
 * it.
 *
 * The assertion that matters is deliberately end-to-end rather than a check
 * that `preventDefault` was called: the defect is a *browser default action*,
 * and jsdom does not have one — a component test asserting the mechanism would
 * have passed against the broken code as readily as against the fixed code.
 * The event is only inspected for the half whose outcome cannot be isolated,
 * and the tail of the test says which half and why.
 */
test("clicking a Combobox's padding opens the list with focus still in the input", async ({
  page,
}) => {
  await page.goto("/catalog/Combobox");

  const input = page.locator("figure[data-catalog-state='default']").first().getByRole("combobox");
  await expect(input).toBeVisible();

  // The anchor is the whole control; the input sits inside its padding.
  const anchor = input.locator("xpath=..");
  // `boundingBox()` reports viewport coordinates and does not scroll to get
  // them, so a cell below the fold would be clicked at a point off screen.
  await anchor.scrollIntoViewIfNeeded();
  const control = await anchor.boundingBox();
  const text = await input.boundingBox();
  if (!control || !text) throw new Error("the Combobox cell rendered no control");

  // The strip between the control's inline-start edge and the text of the
  // input — padding, and nothing else. A control with none would make this
  // test pass by never clicking what it is about.
  const padding = text.x - control.x;
  expect(padding, "the Combobox has no padding left to click").toBeGreaterThan(4);
  await page.mouse.click(control.x + padding / 2, control.y + control.height / 2);

  await expect(page.getByRole("listbox").first()).toBeVisible();
  await expect(input).toBeFocused();

  // And the keys reach it, which is the half an operator actually loses.
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(input).not.toHaveValue("");

  // The other half of the same handler, and the one the cheap fix breaks: the
  // default action cancelled on the padding is the *caret* on the input, so
  // cancelling it there too would leave a query nobody can click into the
  // middle of. This half is asserted on the event rather than on the caret,
  // because the caret cannot be isolated here — a pointerdown anywhere on the
  // control is outside Radix's content, so it dismisses the list and the query
  // goes with it, and the value under the caret changes for a reason that has
  // nothing to do with this handler.
  await page.evaluate(() => {
    const seen: { on: string; cancelled: boolean }[] = [];
    (window as unknown as { pointerdowns: typeof seen }).pointerdowns = seen;
    // On `document`, in the bubble phase: React attaches its own listeners to
    // the root container below this, so by the time it runs here the component
    // has already decided.
    document.addEventListener("pointerdown", (event) => {
      seen.push({
        on: (event.target as HTMLElement).tagName,
        cancelled: event.defaultPrevented,
      });
    });
  });

  await page.mouse.click(control.x + padding / 2, control.y + control.height / 2);
  await input.click();

  expect(
    await page.evaluate(
      () =>
        (window as unknown as { pointerdowns: { on: string; cancelled: boolean }[] }).pointerdowns,
    ),
  ).toEqual([
    { on: "DIV", cancelled: true },
    { on: "INPUT", cancelled: false },
  ]);
});

test("the command palette opens from anywhere and reaches a screen", async ({ page }) => {
  await page.goto("/");

  await page.keyboard.press("Control+k");

  const palette = page.getByRole("combobox");
  await expect(palette).toBeFocused();

  await palette.fill("Upload policies");
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(/\/system\/upload-policies(\?|$)/);
});

/**
 * The theme the operator already chose, applied before React exists.
 *
 * This is the one page state the rest of the suite never reaches. Every other
 * test runs in the default light theme, and the two suites that *do* exercise
 * dark — a11y and visual — toggle the class with `page.evaluate` after the page
 * has loaded, which never re-hydrates. So the panel had never once been
 * hydrated with a stored theme, which is the only arrangement in which the
 * pre-hydration script and the server's markup can disagree.
 *
 * They did. `themeInitScript` put `dark` on `<html>` before React ran, the
 * server had rendered the toggle from a context that could not know that, and
 * every catalogue page hydrated with `aria-checked` and `data-state` mismatched
 * on the switch. The assertion is the console fixture in `./fixtures`, which
 * fails any test whose page logged a hydration warning — `#418`/`#425` in a
 * production build.
 */
test("a stored dark theme hydrates without the server disagreeing", async ({ page }) => {
  // Written before the first navigation, the way a returning operator's storage
  // already holds it. `addInitScript` runs before any page script, including
  // the one in the document head that reads this key.
  await page.addInitScript(() => {
    try {
      localStorage.setItem("theme", "dark");
    } catch {
      // Matches the panel's own tolerance for blocked site data.
    }
  });

  // An entry page rather than the index: the toggle lives in `CatalogShell`,
  // which only entry pages render.
  await page.goto("/catalog/Gauge");

  const toggle = page.getByRole("switch", { name: /dark/i });
  await expect(toggle).toBeChecked();
  await expect(page.locator("html")).toHaveClass(/dark/);

  // And the control still drives the theme it was rendered from.
  await toggle.click();
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  await expect(toggle).not.toBeChecked();
});

/**
 * The association `FormField` exists to guarantee, asserted end to end.
 *
 * `schema-forms` says a control "cannot forget wiring it never writes", and
 * nothing checked that the wiring survives as far as a rendered page. The a11y
 * sweep does not: axe reports an input with no accessible name, and these
 * inputs have a `<label>` sitting next to them either way — what it cannot see
 * is whether the label is *associated* with the control or merely adjacent to
 * it.
 *
 * Written against `SchemaForm` because it is the widest instance: every
 * registered type, nested `GROUP` paths included, through one renderer.
 */
const LABELLED_ENTRIES = ["SchemaForm", "TextField", "SelectField", "CheckboxField"];

test("every schema-form control is associated with its label", async ({ page }) => {
  const orphans: string[] = [];
  for (const entry of LABELLED_ENTRIES) {
    await page.goto(`/catalog/${entry}`);
    await expect(page.locator("figure").first()).toBeVisible();
    orphans.push(...(await orphanControls(page)).map((problem) => `${entry}: ${problem}`));
  }

  expect(
    orphans,
    "a control lost the id FormField generated for it, so its label points at nothing",
  ).toEqual([]);
});

/**
 * Both halves of the registry are covered on purpose.
 *
 * `SchemaForm`'s cell renders the *demo* types a fork would register from
 * outside the base, and the field-type entries render the ones the base ships.
 * They reach `FormField` by different routes, and a check on one says nothing
 * about the other — which is how a fault injected into `TextField` passed a
 * test that only opened `SchemaForm`.
 */
async function orphanControls(page: Page) {
  return page.evaluate(() => {
    const problems: string[] = [];
    for (const figure of document.querySelectorAll("figure")) {
      // Radix renders a hidden mirror input for form submission on several
      // controls. It carries no label and should not: it is not the control.
      const controls = figure.querySelectorAll<HTMLElement>(
        "input:not([aria-hidden='true']), textarea, select, [role='checkbox'], [role='radio']",
      );
      for (const control of controls) {
        const id = control.getAttribute("id");
        if (!id) {
          problems.push(`${control.tagName.toLowerCase()} has no id`);
          continue;
        }
        if (!figure.querySelector(`label[for="${CSS.escape(id)}"]`)) {
          problems.push(`nothing labels ${id}`);
        }
      }
    }
    return problems;
  });
}

/**
 * Every state an entry declares demonstrates itself.
 *
 * The catalogue's own claim is that no entry can quietly skip an axis: the
 * matrix is rendered from the declaration, so every entry covers the same
 * states. That holds. The step after it did not — **nothing checked that a
 * cell labelled `overflow` overflows, or that a cell labelled `long` is
 * long.** An `overflow` that fits, a `long` that is short, an `empty` with
 * content in it: each renders, each passes, and each is a green light nobody
 * earned. It matches its own screenshot baseline perfectly, so the visual
 * suite cannot see it either.
 *
 * Measured before it was written: of the 291 declarations that can be
 * checked at all, **37 across 24 entries rendered something indistinguishable
 * from another cell in their own matrix.** Two shipped defects fell out of the
 * count — three field controls that ignore `field.readOnly`, and a `Section`
 * whose `zero` branch was written and unreachable.
 *
 * ## What is compared, and why all-pairs
 *
 * Not each cell against `default`, but **every cell against every other**. Two
 * reasons, both from the measurement: `EmptyState` declares four states and no
 * `default`, so a baseline-relative rule cannot check it at all; and the three
 * `read-only`-equals-`filled` defects are invisible to anything that only
 * looks at `default`.
 *
 * ## What is not compared
 *
 * `hover`, `focus-visible` and `active` belong to the pointer and the
 * keyboard. `CatalogEntryView.tsx` already labels those cells *try it*.
 *
 * And there is deliberately no rule of the form *"the `empty` cell must have
 * less in it"*. It was tried: it reports `Breadcrumb`, which collapses its
 * trail correctly, `Checkbox`, which wraps a long label correctly, and
 * `Avatar`, whose empty state draws initials and therefore has *more*. A gate
 * that cries wolf gets switched off, so a false positive is a bug in the gate
 * and those rules are not here.
 *
 * One test per entry rather than one loop over all of them. The loop was 28
 * page loads inside a single 30-second budget — it passed locally at 19.6s and
 * timed out on CI, which is a property of the *test* rather than of anything
 * it was checking. Per entry it also names which component broke.
 *
 * ## Every combination, and why that is free
 *
 * An entry's matrix is not one grid. `CatalogEntryView.tsx` renders the
 * cross-product of `variants` — one grid per combination, 325 of them across
 * 91 entries — and this test used to read `figure[…].first()`, so it judged
 * the **first** grid and no other. The visual suite took `.last()`. Between
 * them, two grids per entry were looked at and 193 combinations had not been
 * rendered by any gate since the day they were declared.
 *
 * The cap was a selector, not a budget. This test's cost is the page load, and
 * every combination is already in the page it loads — so all 325 are measured
 * in one `page.evaluate` per entry, which is **fewer** round trips than the
 * seven-to-eleven `cell.evaluate` calls it made before.
 *
 * Each grid is judged on its own; nothing is compared across combinations. The
 * evidence for that restraint rather than the assertion of it: measured over
 * the whole catalogue, a rule of the form *"two combinations must not render
 * alike"* reports 21 entries, and the components it names work — `ScrollArea`
 * with `type: auto` and `type: hover` are the same DOM with no pointer in the
 * room. An earlier issue dropped two rules on exactly this evidence and this is the third.
 */
interface CatalogueEntry {
  name: string;
  states: string[];
  variants: Record<string, string[]>;
  undemonstrated?: Record<string, string>;
  overlay?: {
    open: "click" | "right-click" | "hover";
    query?: string;
    states?: string[];
    variantBorne?: string;
    /** The combinations that have a surface, where an axis decides. */
    only?: Record<string, string[]>;
  };
}

const ALL_ENTRIES: CatalogueEntry[] = (
  JSON.parse(readFileSync("public/catalog.json", "utf8")) as { entries: CatalogueEntry[] }
).entries;

/** How many grids an entry renders. One, when it declares no variants. */
const combinationCount = (entry: CatalogueEntry) =>
  Object.values(entry.variants ?? {}).reduce((n, values) => n * values.length, 1);

/**
 * What this suite covers, said out loud on every run.
 *
 * `qa-qc` and this file both hold that a gate which bounds its own coverage
 * must say so, and the bound this gate had was invisible: nothing in its
 * output distinguished "checked one grid of thirty-six" from "checked
 * everything". `scripts/check-messages.mjs` prints its own coverage for the
 * same reason — a gate that hides how much it checked earns more trust than it
 * has.
 *
 * The one thing still not checked is named rather than merely omitted:
 * `hover`, `focus-visible` and `active` belong to the pointer and the
 * keyboard, and `CatalogEntryView.tsx` labels those cells *try it* rather than
 * rendering into them.
 */
test("the catalogue this suite walks is the whole catalogue", () => {
  // A filter or a parse that quietly matches nothing produces zero tests and a
  // green run, which is the failure this whole file exists to make impossible.
  expect(ALL_ENTRIES.length).toBeGreaterThan(80);
  expect(ALL_ENTRIES.every((entry) => entry.states.length > 0)).toBe(true);
  expect(ALL_ENTRIES.every((entry) => entry.variants !== undefined)).toBe(true);

  const combinations = ALL_ENTRIES.reduce((n, entry) => n + combinationCount(entry), 0);
  const cells = ALL_ENTRIES.reduce(
    (n, entry) => n + combinationCount(entry) * entry.states.length,
    0,
  );
  const live = ALL_ENTRIES.reduce(
    (n, entry) =>
      n + combinationCount(entry) * entry.states.filter((state) => LIVE_ONLY.has(state)).length,
    0,
  );

  console.log(
    `state demonstration: ${ALL_ENTRIES.length} entries, ` +
      `${combinations}/${combinations} variant combinations, ` +
      `${cells - live}/${cells} cells — ${live} skipped, all of them ` +
      `${[...LIVE_ONLY].join("/")}, which no matrix can render into.`,
  );

  // And the two gesture passes, which are the only part of this file that is
  // not a function of the page as loaded — one keyed on the state axis, one on
  // the variant axis.
  const behind = ALL_ENTRIES.reduce(
    (n, entry) => n + combinationCount(entry) * (entry.overlay?.states?.length ?? 0),
    0,
  );
  const borne = ALL_ENTRIES.filter((entry) => entry.overlay?.variantBorne);
  console.log(
    `surfaces: ${behind} gestures over states behind a trigger, and ` +
      `${borne.reduce((n, entry) => n + combinationCount(entry), 0)} over ` +
      `${borne.length} ${borne.length === 1 ? "entry whose" : "entries whose"} surface differs ` +
      `by combination (${borne.map((entry) => entry.name).join(", ") || "none"}). Two ` +
      `combinations of an entry that declares neither are never compared — the blanket rule ` +
      `was measured over the whole catalogue and named components that work.`,
  );

  // The second sweep's bound, said in the same breath and for the same reason:
  // a gate that checks four widths reads exactly like a gate that checks every
  // width unless it says which four.
  console.log(
    `sideways scroll: ${ALL_ENTRIES.length} entries × ` +
      `${SIDEWAYS_WIDTHS.join("/")}px × ${SIDEWAYS_DIRECTIONS.join("/")} = ` +
      `${ALL_ENTRIES.length * SIDEWAYS_WIDTHS.length * SIDEWAYS_DIRECTIONS.length} measurements. ` +
      `The widths are WCAG's 320 floor and the four \`responsive\` names; nothing between ` +
      `them is looked at.`,
  );
});

for (const entry of ALL_ENTRIES) {
  test(`${entry.name} demonstrates every state it declares`, async ({ page }) => {
    await page.goto(`/catalog/${entry.name}`);
    await expect(page.locator("figure[data-catalog-state]").first()).toBeVisible();
    await arrived(page);

    const { grids } = await page.evaluate(measureMatrix, {
      liveOnly: [...LIVE_ONLY],
      controlAttributes: [...CONTROL_ATTRIBUTES],
    });

    // The guard an earlier issue put on the entry list, one level down: a selector that
    // matched fewer grids than the entry declares would check less and still
    // report green, which is the failure mode this whole file is built around.
    expect(
      grids.map((grid) => grid.variant),
      "the page rendered a different set of combinations from the one the entry declares",
    ).toHaveLength(combinationCount(entry));

    const combinations: CombinationMeasurement[] = grids.map((grid) => ({
      variant: grid.variant,
      shapes: new Map(
        grid.cells.filter((cell) => cell.shape !== null).map((cell) => [cell.state, cell.shape!]),
      ),
      blank: grid.cells.filter((cell) => cell.shape === null).map((cell) => cell.state),
      unopened: [],
    }));

    /** One opened surface per combination, for an entry that declares one. */
    const surfaces: SurfaceMeasurement[] = [];

    /**
     * And the surfaces, one gesture at a time, in every combination.
     *
     * The pass the single `page.evaluate` cannot do: a click is not
     * something a page function can perform, and a menu, panel, dialog or
     * window is not in the cell's flow to be measured where it sits.
     *
     * **Every combination, not the first** — decided from a measurement rather
     * than feared. Thirteen entries declare an overlay and opening every
     * declared state in every one of their combinations is 64 gestures across
     * the whole catalogue; `Popover` is the worst at eighteen. The other 81
     * entries never enter this loop and keep the single evaluate above. And
     * two defects found earlier are both "sound in the first combination, broken
     * in one nothing rendered", which is exactly what opening only the first
     * would have preserved for surfaces.
     *
     * **Two axes, one loop**. `overlay.states` names the states that
     * live inside the surface; `overlay.variantBorne` names the one state
     * whose surface is the same in every state and differs between grids —
     * `Toast`, which has one state, four tones and drew four identical *Open*
     * buttons. They share the gesture and the measurement and part company at
     * what is compared: the first is folded into its grid and judged against
     * that grid's other states, the second is held against itself in the other
     * combinations and folded into nothing.
     */
    const gesture = entry.overlay;
    const behind = gesture?.states ?? [];
    const borne = gesture?.variantBorne;
    /** What one combination costs in gestures, on both axes. */
    const perCombination = behind.length + (borne ? 1 : 0);

    if (gesture && perCombination > 0) {
      /**
       * The budget grows with the work, rather than the work being trimmed to
       * fit the budget.
       *
       * A gesture is about four seconds — a click, a wait for the surface to
       * arrive, a quiet period, a measurement and an Escape — and `Popover`
       * makes eighteen of them. At the default thirty seconds `Popover`,
       * `Modal` and `Combobox` failed with `Test timeout exceeded`, which is
       * the one failure that says nothing about the thing being tested;
       * `playwright.config.ts` records the same reasoning for the
       * accessibility sweep, and the answer there was the same. The other 81
       * entries never reach this branch and keep the default.
       *
       * Tripled on CI, from the measurement in that config rather than from a
       * feeling: the shared runner is about two and a half times slower.
       */
      test.setTimeout(
        (30_000 + combinations.length * perCombination * 6_000) * (process.env.CI ? 3 : 1),
      );

      // Once before the first gesture, so `closeEverything` can tell an empty
      // layer root from one holding only its furniture; `openSurface` marks
      // again before each gesture after that.
      await markResidents(page);
      for (const grid of combinations) {
        // A combination the overlay does not cover has no surface to open —
        // `TimePicker`'s `mode=input` is typed where it stands and opens
        // nothing. Without
        // the skip the trigger lookup below finds nothing and spends the whole
        // test budget waiting for it, then reports a timeout instead of the
        // truth. The scope is declared on the entry so the page's *open it*
        // hint and this loop cannot describe different sets.
        if (!coversCombination(entry.overlay, grid.variant)) continue;
        const section = page.locator(`section[data-catalog-variant="${grid.variant}"]`).first();
        for (const state of behind) {
          const closed = grid.shapes.get(state);
          // A cell that drew nothing is already reported as such; opening its
          // trigger would only add a second sentence about the same defect.
          if (!closed) continue;
          const cell = section.locator(`figure[data-catalog-state="${state}"]`).first();
          const surface = await openSurface(page, cell, gesture);
          if (surface === null) grid.unopened.push(state);
          else grid.shapes.set(state, combine(closed, surface));
        }

        /**
         * And the other axis: the same state, opened once in every grid.
         *
         * Kept out of `grid.shapes` on purpose, which is the difference
         * between the two passes rather than an omission. A state's surface is
         * *folded into* its cell and compared against the entry's other
         * states — so `overlay.states` may not name `default`, because a
         * baseline with a panel in it makes `long` and `overflow` true by
         * accident for every cell that is not opened. A variant-borne surface
         * is compared only against itself in the other combinations, so it
         * spoils no baseline and `default` is the state it usually is: for
         * `Toast` it is the only state there is.
         */
        if (!borne || !grid.shapes.has(borne)) continue;
        const cell = section.locator(`figure[data-catalog-state="${borne}"]`).first();
        surfaces.push({ variant: grid.variant, surface: await openSurface(page, cell, gesture) });
      }
    }

    const { problems, stale } = judgeEntry({
      undemonstrated: entry.undemonstrated,
      combinations,
    });

    expect(
      problems,
      "these cells declare a state and do not demonstrate it. Fix the cell, drop the " +
        "state, or record it in `undemonstrated` with a reason",
    ).toEqual([]);

    expect(
      stale,
      "these states are recorded as undemonstrated and demonstrate themselves. Remove the " +
        "record — an exemption that outlives its defect is a lie the build helps maintain",
    ).toEqual([]);

    expect(
      borne ? judgeVariantSurfaces(borne, surfaces) : [],
      "this entry says its surface differs by variant, and two combinations opened the same " +
        "one. Either the cell hands the variant on and the component ignores it, or the two " +
        "values are the same thing and one of them should go",
    ).toEqual([]);
  });
}

/**
 * The page body never scrolls sideways — at every width, in both directions.
 *
 * `responsive` states it flatly and nothing was checking it: "the page body
 * never scrolls sideways ... when it does, the cause is a flex parent missing
 * `min-w-0`." Measured across the catalogue, **21 of the 94 entries**
 * pushed the document past the viewport, from five separate causes — and the
 * shape of that finding is what every choice below is made of:
 *
 *  - seventeen of them were **not** the component at all. `CheckboxField`'s
 *    cell is a 16px box; what hung off the edge was the entry page's own
 *    footer, whose *source path* is a Latin token with no space in it — so the
 *    entries that overflowed were the ones with the longest `sourcePath`, and
 *    the field types simply live in the longest directory in the repo. Hence
 *    the blame in the failure message: "the body is 44px too wide" is the same
 *    sentence for all seventeen and points at none of them;
 *  - it was **not** Persian and it was **not** right-to-left. The issue was
 *    found under `fa`, and the same page overflows by the same 44px in `en`.
 *    The direction half of this loop is still here because a fault that only
 *    mirrors is one nothing else in this file would see;
 *  - and **no single width would have found them**. The footer overflows at
 *    768 and 1024 and is clean at both ends — one column at 375, room enough
 *    at 1280 — while `Checkbox`, `Tabs` and `ChartCanvas` were only ever
 *    visible at 375 and `MediaField`'s asset row only at 1280.
 *
 * So the widths are the four `responsive` names, all four, and both directions
 * because `a11y-rtl` says direction is where layout breaks — plus **320**,
 * WCAG 1.4.10's floor, since then. Measured before it was added: it found
 * nothing in the catalogue (a cell is ~296px at any viewport), and it costs
 * 4.3s of a 48s sweep. It is here because 320 is the floor the routes are held
 * to (`route-reflow.spec.ts`), and a component that holds at 375 and not at
 * 320 is exactly what a floor exists to catch.
 *
 * Direction is flipped on `<html>`, which is exactly the lever the app pulls:
 * `src/app/layout.tsx` writes `dir` there from the locale. Not by switching
 * locale, because that is a second page load per width to re-prove a geometry
 * fault this one already reproduces in either language.
 */
const SIDEWAYS_WIDTHS = [320, 375, 768, 1024, 1280];

for (const entry of ALL_ENTRIES) {
  test(`${entry.name} never scrolls the page sideways`, async ({ page }) => {
    await page.goto(`/catalog/${entry.name}`);
    await expect(page.locator("figure[data-catalog-state]").first()).toBeVisible();
    await arrived(page);
    // The shell's content column transitions its margin for 300ms whenever a
    // resize crosses `lg`, and the sidebar transitions its width with it. A
    // measurement taken during that reports a page that overflows and then
    // does not — which is a fact about the animation and not about the layout.
    await addTestStyle(page, STILL_CSS);

    const sideways: string[] = [];
    for (const width of SIDEWAYS_WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      // Components do reshape at a breakpoint — `ResponsiveTable` swaps a
      // table for cards — so the page is given the chance to re-render before
      // anything is read off it.
      await settle(page, { quietMs: 200, capMs: 1_000 });
      for (const direction of SIDEWAYS_DIRECTIONS) {
        await setPageDirection(page, direction);
        const overflow = await page.evaluate(measureSideways);
        if (overflow.past > 0) {
          sideways.push(`${width}px ${direction}: ${overflow.past}px — ${overflow.blame}`);
        }
      }
    }
    await setPageDirection(page, "ltr");

    expect(
      sideways,
      "this page scrolls sideways. The named element is the widest thing hanging off the " +
        "edge — fix it there rather than clipping an ancestor, which moves the content " +
        "off screen instead of putting it back",
    ).toEqual([]);
  });
}

/**
 * The surface a cell's trigger opens, measured wherever it portalled to.
 *
 * The gesture is `openSurfaceGesture`, shared with `visual.spec.ts` since then.
 * What stays here is the measuring: this gate asks whether two cells can be
 * told apart, so a surface is folded into a `CellShape` on exactly the terms a
 * cell is.
 *
 * Returns `null` when the trigger opened nothing, which `judge` reports rather
 * than shrugging at: the combined shape carries the cell's own content, so a
 * surface that never arrived would still differ from every closed cell in the
 * matrix and pass while proving nothing.
 */
async function openSurface(
  page: Page,
  cell: Locator,
  overlay: SurfaceGesture,
): Promise<CellShape | null> {
  await openSurfaceGesture(page, cell, overlay);
  const { layer } = await page.evaluate(measureMatrix, {
    liveOnly: [...LIVE_ONLY],
    controlAttributes: [...CONTROL_ATTRIBUTES],
    layerRoot: LAYER_ROOT,
  });
  await closeEverything(page, overlay.open);
  return layer;
}

/**
 * One box, reduced to what a reader could tell apart.
 *
 * Runs in the page. Ids are generated per render, so a raw `innerHTML`
 * comparison reports every cell as different and catches nothing; what is
 * compared is the visible text, the shape of the controls, the state
 * attributes that carry meaning, and whether anything is being clipped.
 *
 * Takes the box rather than the `<figure>` around it, because an earlier issue gave it a
 * second caller: the layer root, where every menu, panel, dialog and window
 * this base draws actually lands. One function, so a surface is judged on
 * exactly the terms a cell is.
 */
/**
 * A page whose cells have all actually arrived.
 *
 * A cell that has not finished loading is not a rendered cell, and a page of
 * un-mounted skeletons is a page of *identical* cells — which this gate reads
 * as every state rendering what `default` renders. `Editor` and
 * `RichTextField` both failed exactly that way while an earlier issue was being written,
 * on a machine busy with four other projects' test suites.
 *
 * Measuring the whole matrix at one instant is what makes that all-or-nothing,
 * and that is the right trade rather than a regression. Reading one cell at a
 * time gave the chunk a round trip of extra time between each, so an early
 * state was measured as a skeleton and a later one as the real thing: the
 * cells differed, the test passed, and it passed for a reason that had nothing
 * to do with the component.
 *
 * `settle` alone cannot close it, and neither can measuring twice and
 * comparing. Both are quiet-period proxies, and a proxy fails when a pause is
 * longer than its window — measured on the `Editor` page under load, `settle`
 * returned at 925 ms and the editor mounted at **2,249 ms**, with nothing
 * moving in between for either of them to see.
 *
 * `next/dynamic` does leave a positive signal, though, and it is the request
 * for the chunk. Measured on the same pages: after `networkidle`, `Editor` and
 * `RichTextField` never change again.
 *
 * One round of it is not enough, and the reason is the same shape as the
 * original bug. `networkidle` resolves after 500 ms with no connections, and
 * on a loaded machine hydration can still be *starting* then — so the first
 * idle is the one before the chunk was asked for. Hence the loop, and hence
 * its exit condition: **a round that fetched nothing.** Anything that has not
 * asked for a chunk pays one round, and only a page that did pays two.
 *
 * One deadline for the whole of it, not one per round, and that is a
 * correction rather than a detail: a per-round timeout let `DetailShell` —
 * whose page never goes idle at all — spend four of them and take the test's
 * entire 30-second budget with it. A wait that can outlive the test it is
 * waiting for is worse than not waiting.
 *
 * Guarded and bounded throughout, because a page may never go idle and this is
 * a bound on waiting rather than a claim that it did. `LogTail` emits a line
 * every 400 ms for as long as you watch it, and its cells are all different
 * anyway.
 */
const ARRIVAL_BUDGET_MS = 8_000;

async function arrived(page: Page) {
  const deadline = Date.now() + ARRIVAL_BUDGET_MS;
  let requests = 0;
  const seen = () => {
    requests += 1;
  };

  page.on("request", seen);
  try {
    for (let round = 0; round < 4; round += 1) {
      const before = requests;
      const remaining = deadline - Date.now();
      if (remaining <= 0) return;
      await page.waitForLoadState("networkidle", { timeout: remaining }).catch(() => {});
      await settle(page);
      if (requests === before) return;
    }
  } finally {
    page.off("request", seen);
  }
}

/**
 * Every grid on the page, reduced to what a reader could tell apart.
 *
 * One `page.evaluate` for the whole matrix rather than one per cell, which is
 * what makes measuring all 325 combinations cheaper than measuring 91 was:
 * `Progress` renders 252 cells and this crosses the process boundary once.
 *
 * A grid is addressed by `data-catalog-variant` — the untranslated key
 * `CatalogEntryView.tsx` writes beside the heading — because the heading itself is
 * prose that a reword would break, and every other `<section>` on the page
 * (import, example, props) carries no such attribute.
 *
 * Runs in the page, so `measureCell` is nested rather than referenced: only
 * the function passed to `evaluate` is serialised.
 */
function measureMatrix({
  liveOnly,
  controlAttributes,
  layerRoot,
}: {
  liveOnly: string[];
  controlAttributes: string[];
  /**
   * Measure this instead of the matrix, and nothing else.
   *
   * The one function both call sites share. An earlier issue measures every grid in the
   * page in one pass; an earlier issue measures the surface a trigger opened, wherever it
   * portalled to. A second implementation of "what a box looks like" would be
   * two things to keep in step, and a combined shape compared against a closed
   * one on different terms is a comparison that means nothing.
   */
  layerRoot?: string;
}) {
  const live = new Set(liveOnly);

  /**
   * One cell.
   *
   * Ids are generated per render, so a raw `innerHTML` comparison reports
   * every cell as different and catches nothing; what is compared is the
   * visible text, the shape of the controls, the state attributes that carry
   * meaning, and whether anything is being clipped.
   */
  function measureBox(preview: Element | null | undefined): CellShape | null {
    if (!preview) return null;
    /**
     * Anything marked a resident was in the box before the trigger was
     * pressed and is nobody's state — see `markResidents`. A preview cell has
     * none, so this is inert for the grids.
     *
     * The element itself rather than `closest()`, which is what lets this
     * reach a surface that portals *into* something that was already there
     *. Radix's toast viewport is mounted for the life of the page and
     * every toast lands inside it, so an ancestor test excluded the whole of
     * `Toast` and returned an empty shape for a surface that was on screen.
     * `markResidents` marks every existing descendant and runs again before
     * each gesture, so "resident" means exactly "was already here".
     */
    const resident = (node: Element) => node.hasAttribute("data-catalog-resident");
    const nodes = [...preview.querySelectorAll("*")].filter((node) => !resident(node));

    const overflowsItself = (node: Element) => Math.max(0, node.scrollWidth - node.clientWidth);
    const styles = new Map(nodes.map((node) => [node, getComputedStyle(node)]));
    const clipped = nodes.filter((node) => {
      const style = styles.get(node)!;
      return (
        (style.overflowX !== "visible" && node.scrollWidth > node.clientWidth + 1) ||
        (style.overflowY !== "visible" && node.scrollHeight > node.clientHeight + 1)
      );
    });

    /**
     * The text, residents excluded, which `textContent` cannot do on its own.
     *
     * Three of this shape's fields read the whole box and three read `nodes`,
     * and until then nothing depended on the difference because the only
     * resident in the repo was an empty `<ol>`. It stopped being harmless the
     * moment a surface landed inside one: a toast raised for the previous
     * combination is still in that list, and its two sentences would have been
     * read as the next combination's.
     *
     * `textContent` is the concatenation of a node's descendant text nodes in
     * document order, so walking them and dropping the resident ones gives
     * exactly the old string for a box with no residents in it.
     */
    const walker = document.createTreeWalker(preview, NodeFilter.SHOW_TEXT);
    let collected = "";
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement;
      if (parent && parent !== preview && resident(parent)) continue;
      collected += node.nodeValue ?? "";
    }

    const text = collected.trim();
    const controls = nodes
      .filter(
        (node) =>
          node.hasAttribute("role") || /^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(node.tagName),
      )
      .map((node) =>
        [
          node.tagName,
          ...controlAttributes.map((attribute) => node.getAttribute(attribute) ?? ""),
          (node as HTMLInputElement).value ?? "",
        ].join(":"),
      )
      .join("|");

    if (text === "" && controls === "" && nodes.length === 0) return null;

    return {
      text,
      controls,
      // What the cell is made of, which is the difference between a photograph
      // and the skeleton that stands in for it: same box, same height, no text,
      // and an `IMG` where a `DIV` was. Tag names rather than classes, because a
      // class string is noisy and this only has to be stable.
      tags: [...new Set(nodes.map((node) => node.tagName))].sort().join(","),
      elements: nodes.length,
      height: (preview as HTMLElement).clientHeight,
      clipped: clipped.length,
      ellipsised: nodes.filter(
        (node) => styles.get(node)!.textOverflow === "ellipsis" && overflowsItself(node) > 0,
      ).length,
      overflowing: Math.max(0, ...nodes.map(overflowsItself)),
      // The attributes that *are* the state. Counted rather than listed: which
      // element carries `aria-invalid` is a component's business, and whether
      // anything does is this test's. Over `nodes` rather than over the box, so
      // a resident cannot contribute one — the same correction the text above
      // needed, and for the same reason.
      markers: [
        '[disabled],[aria-disabled="true"],[data-disabled]',
        '[aria-invalid="true"],[data-invalid]',
        '[required],[aria-required="true"]',
        '[readonly],[aria-readonly="true"],[data-readonly]',
        '[aria-busy="true"],[data-loading],[role="progressbar"]',
        '[role="alert"]',
        // A choice made. A calendar with a day picked is the same
        // forty-two buttons as one without, and the difference is one
        // `aria-pressed` — which is the state, as much as `aria-invalid` is.
        '[aria-pressed="true"],[aria-selected="true"],[aria-checked="true"]',
      ]
        .map((selector) => nodes.filter((node) => node.matches(selector)).length)
        .join(","),
      /**
       * What the box is painted with — the earlier rule, applied to a box rather
       * than to a page.
       *
       * Read by the variant comparison alone, because a variant axis is
       * routinely nothing but paint and the shape above cannot see paint at
       * all: `Toast`'s four tones are the same eleven elements and the same
       * two sentences, differing only in `bg-success-subtle` against
       * `bg-danger-subtle`. Which elements earn a line is settled by a rule — it paints, it rewrites the text, or it
       * fades — because that rule was measured across the whole catalogue and
       * nothing here is better placed to pick another. The columns follow the
       * same authority: when an earlier issue taught the visual suite's tuple the border's
       * style and width — a variant axis can be a dash as easily as a colour,
       * and under the preflight a *removed* border computes as width
       * `1px → 0px` with the style still `solid` — this copy took both fields
       * in the same commit, so the citation above stays true rather than
       * naming a rule this list no longer matches.
       *
       * An earlier issue arrived the same way and is taken the same way, clause included.
       * A variant axis can be a fade as easily as a dash — `disabled` is a
       * variant on plenty of components before it is a state — and `opacity`
       * composites rather than inheriting, so the faded element reports the
       * fade and every element under it reports `1`. Without the clause the
       * column would be eleven thousand ones: the elements that fade in this
       * catalogue are overwhelmingly the ones that paint nothing, which is
       * how the defect got past the visual suite in the first place. `cursor`
       * comes with it because the two are the halves of one treatment, and
       * because it distinguishes 348 lines that the ten-field tuple does not.
       *
       * Both are additions, so both can only make two combinations **more**
       * distinguishable. Neither can turn a passing entry red — proved by
       * re-running the suite rather than by saying so.
       */
      paint: [
        ...new Set(
          nodes
            .filter((node) => {
              const style = styles.get(node)!;
              if (style.display === "none" || style.visibility === "hidden") return false;
              const transparent = (value: string) =>
                value === "rgba(0, 0, 0, 0)" || value === "transparent";
              const painted =
                !transparent(style.backgroundColor) ||
                ["top", "right", "bottom", "left"].some(
                  (side) =>
                    Number.parseFloat(style.getPropertyValue(`border-${side}-width`)) > 0 &&
                    !transparent(style.getPropertyValue(`border-${side}-color`)),
                );
              const parent = node.parentElement;
              if (painted || style.opacity !== "1" || !parent) return true;
              const above = getComputedStyle(parent);
              return (
                style.color !== above.color ||
                style.fontSize !== above.fontSize ||
                style.fontWeight !== above.fontWeight
              );
            })
            .map((node) => {
              const style = styles.get(node)!;
              return [
                node.tagName.toLowerCase(),
                style.color,
                style.backgroundColor,
                style.borderColor,
                style.borderStyle,
                style.borderWidth,
                style.fontSize,
                style.fontWeight,
                style.padding,
                style.borderRadius,
                style.opacity,
                style.cursor,
              ].join(" | ");
            }),
        ),
      ]
        .sort()
        .join("\n"),
    };
  }

  if (layerRoot) {
    return {
      grids: [] as Array<{
        variant: string;
        cells: Array<{ state: string; shape: CellShape | null }>;
      }>,
      layer: measureBox(document.querySelector(layerRoot)),
    };
  }

  return {
    grids: [...document.querySelectorAll("section[data-catalog-variant]")].map((section) => ({
      variant: section.getAttribute("data-catalog-variant") ?? "",
      cells: [...section.querySelectorAll("figure[data-catalog-state]")]
        .map((figure) => ({ state: figure.getAttribute("data-catalog-state") ?? "", figure }))
        .filter(({ state }) => !live.has(state))
        .map(({ state, figure }) => ({ state, shape: measureBox(figure.lastElementChild) })),
    })),
    layer: null as CellShape | null,
  };
}

/**
 * The avatar of a person with no photo.
 *
 * This threw *"Image is missing required src property"* once per cell —
 * sixteen times on one page — and drew an empty circle, because an empty `src`
 * went straight to `next/image`. A person without a picture is an avatar's
 * *normal* case, so the common path and the exceptional one were the wrong way
 * round.
 *
 * Asserted here rather than left to the visual suite, which cannot see it: the
 * matrix section is wide enough that swapping a broken-image glyph for two
 * letters falls under `maxDiffPixelRatio`, and Avatar's computed-style
 * snapshot is empty because it renders no button or input.
 */
test("an avatar with no image draws initials, and the page is quiet", async ({ page }) => {
  const complaints: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") complaints.push(message.text());
  });
  page.on("pageerror", (error) => complaints.push(String(error)));

  await page.goto("/catalog/Avatar");

  const empty = page.locator('figure[data-catalog-state="empty"]').first();
  await expect(empty).toBeVisible();
  await expect(empty.getByText("AL", { exact: true })).toBeVisible();
  // The name is the accessible name whether or not there is an image, so the
  // fallback is not a silent one.
  await expect(empty.getByRole("img", { name: /Ada/ })).toBeVisible();

  expect(complaints, "the Avatar page logged errors").toEqual([]);
});

/**
 * The sliding indicator ends up on the item that is on.
 *
 * A modest assertion, and it is here because nothing else can make it. The
 * visual suite freezes animation and screenshots one settled state, so a pill
 * in the right place and a pill that got there wrongly look identical to it;
 * the unit tests run in jsdom, where every rectangle is zero and there is no
 * geometry to check at all.
 *
 * It also exists because measuring this by hand went wrong twice. The preview
 * pane this repo drives reports `document.hidden`, and a hidden document does
 * not advance a CSS transition: `getComputedStyle` sits at the start value for
 * as long as you are willing to wait, which reads exactly like an indicator
 * that will not move. It cost a wrong diagnosis and a fix for a bug that was
 * never there. Playwright renders, so what this sees is what an operator sees.
 *
 * What it does **not** cover is the travelling — whether the pill slides or
 * jumps. Both land in the same place, and the difference lives in frames no
 * assertion here samples.
 */
test("the sliding indicator follows the chosen item", async ({ page }) => {
  await page.goto("/catalog/ToggleGroup");

  const group = page.locator('[role="radiogroup"]:has(> span[aria-hidden="true"])').first();
  await expect(group).toBeVisible();

  const indicator = group.locator("> span[aria-hidden]").first();
  const chosen = () => group.locator('button[data-state="on"]').first();

  const covers = async () => {
    const a = await indicator.boundingBox();
    const b = await chosen().boundingBox();
    if (!a || !b) return null;
    return Math.abs(a.x - b.x) < 2 && Math.abs(a.width - b.width) < 2;
  };

  await expect.poll(covers, { message: "the indicator starts on the chosen item" }).toBe(true);

  const other = group.locator('button[data-state="off"]').first();
  const otherName = await other.textContent();
  await other.click();
  await expect(chosen()).toHaveText(otherName ?? "");

  // Polled rather than waited on a duration: the assertion is where it lands,
  // and how long the transition takes is not this test's business.
  await expect.poll(covers, { message: "the indicator moved to the new item" }).toBe(true);
});

/**
 * The editor, and the two claims about it that only a browser can settle.
 *
 * The first is the one that was asked for by name: the editing surface is
 * styled for Persian, and **the font must not reach the stored content**. A
 * CMS that shipped its admin panel's typeface to every reader would have made
 * that choice for them by accident, and it is the kind of thing that is
 * invisible until somebody looks at the HTML a year later.
 *
 * The second is that a table inside an editor does not make the *page* scroll
 * sideways — `responsive`'s standing rule, and one this repo has broken before.
 */
test("the editor styles its surface without styling the document", async ({ page }) => {
  await page.goto("/catalog/Editor");

  const filled = page
    .locator(".editor-surface")
    .filter({ has: page.locator("h2") })
    .first();
  await expect(filled).toBeVisible();

  const measured = await filled.evaluate((surface) => ({
    // What is stored: the document the caller gets back.
    html: surface.innerHTML,
    // What is seen: the surface's own typography, which is not stored.
    fontFamily: getComputedStyle(surface).fontFamily,
    appFont: getComputedStyle(document.body).fontFamily,
  }));

  expect(measured.html, "a font in the content follows it out of the panel").not.toMatch(
    /font-family/i,
  );
  // Nor an inline colour, for the same reason: the document carries structure,
  // and whatever renders it later carries the look.
  expect(measured.html).not.toMatch(/style="[^"]*(color|font)/i);
  expect(measured.html).toContain("<strong>");
  // Not "contains Vazirmatn": this suite runs in English, where the app font
  // is the Latin one. The claim is that the surface takes the *panel's* font
  // and the document takes none — under `fa` the same assertion holds with
  // Vazirmatn on one side and nothing on the other.
  expect(measured.fontFamily, "the surface takes the panel's font").toBe(measured.appFont);
  expect(measured.appFont, "and the panel has one").not.toBe("");

  const withTable = page
    .locator(".editor-surface")
    .filter({ has: page.locator("table") })
    .first();
  await expect(withTable.locator("td").first()).toBeVisible();

  const sideways = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(sideways, "a wide table must scroll inside its own box").toBe(false);
});

/**
 * The carousel's actual loop, which nothing else can reach.
 *
 * `Carousel` scrolls natively and reads back where it ended up from a `scroll`
 * listener — so its whole behaviour lives between a real scroll container and
 * a real scroll event. A unit test cannot hold that (jsdom lays nothing out,
 * which is why the arithmetic is split into `carousel-scroll.ts` and tested
 * there), the a11y sweep only looks at the resting state, and a screenshot of
 * a carousel showing slide 1 is identical whether or not the controls work.
 *
 * The keyboard half is the reason this is worth a test rather than a look. The
 * component deliberately has no key handler: the track is a focusable scroll
 * region and the arrow keys are the browser's job. That is either true or the
 * component has no keyboard support at all, and only a real browser can say
 * which.
 */
/**
 * A tooltip's inline side mirrors, and its block side does not.
 *
 * The half of an earlier issue no gate above can reach. `logical-side.test.ts` proves the
 * arithmetic without a browser, and the state gate proves the bubble opens and
 * says something different in each tone — but neither can say the translation
 * was *wired up*, and that is where this class of defect lives. Radix mirrors
 * `align` under `DirectionProvider` and leaves `side` alone, so a component
 * that hands a physical side straight through renders perfectly, passes every
 * check in this file, and opens off the wrong edge of its trigger in Persian.
 *
 * Driven by the catalogue's own LTR/RTL switch rather than by the locale, and
 * that is the assertion rather than a convenience. The switch sets `dir` on
 * the preview frame; the bubble portals to `#layer-root`, outside that frame
 * entirely. A component reading `useDirection()` would get the panel's
 * direction, be right under `fa`, and be wrong here — which is the reading a
 * person doing the RTL check by hand would trust. `Toolbar` and `ToggleGroup`
 * already read the element instead, and this is the test that says why.
 */
test("a tooltip's inline side mirrors and its block side stays put", async ({ page }) => {
  await page.goto("/catalog/Tooltip");
  await arrived(page);

  const grid = page.locator('section[data-catalog-variant="tone=neutral"]');
  const bubble = page.locator(`${LAYER_ROOT} [role="tooltip"]`);

  /** Hover one cell's trigger and report where the bubble landed. */
  const open = async (state: "default" | "long") => {
    // Off the previous trigger first: a hover surface is left rather than
    // dismissed, and moving from one trigger to the next with one still up
    // would measure the wrong bubble.
    //
    // Both, and the second is not belt and braces. Radix keeps a tooltip open
    // across the gap between trigger and bubble — a grace polygon on a
    // document `pointermove` — so a single jump to the corner leaves it up,
    // which is exactly what this test reported on its first run.
    // `closeEverything` above needs the same pair for the same reason.
    await page.mouse.move(0, 0);
    await page.keyboard.press("Escape");
    await expect(bubble).toBeHidden();

    const trigger = grid.locator(`figure[data-catalog-state="${state}"] button`).first();
    await trigger.hover();
    await expect(bubble).toBeVisible();

    const [surface, anchor] = [await bubble.boundingBox(), await trigger.boundingBox()];
    expect(surface, "the bubble reported no box").not.toBeNull();
    expect(anchor, "the trigger reported no box").not.toBeNull();
    return {
      side: await bubble.getAttribute("data-side"),
      // Two pixels of slack, and no more: the question is which edge, not
      // where to the pixel, and an exact comparison would fail on a
      // half-pixel the arrow contributes.
      inlineStartOfTrigger: surface!.x + surface!.width <= anchor!.x + 2,
      inlineEndOfTrigger: surface!.x >= anchor!.x + anchor!.width - 2,
    };
  };

  const flip = async (direction: "LTR" | "RTL") => {
    await page.getByRole("button", { name: direction, exact: true }).click();
    // Asserted on the trigger, not on the `<figure>`: the switch sets `dir` on
    // the preview frame *inside* the cell, so a check one level out reads the
    // page's direction and passes in one of the two positions by default —
    // which is what this line did on its first run.
    await expect(grid.locator("figure button").first()).toHaveCSS(
      "direction",
      direction === "RTL" ? "rtl" : "ltr",
    );
  };

  await flip("LTR");
  const ltrInline = await open("long");
  expect(ltrInline.side, "inline-end is the right in a left-to-right panel").toBe("right");
  expect(ltrInline.inlineEndOfTrigger).toBe(true);
  expect((await open("default")).side, "block-start is the top in either direction").toBe("top");

  await flip("RTL");
  const rtlInline = await open("long");
  expect(rtlInline.side, "inline-end is the left in a right-to-left panel").toBe("left");
  expect(rtlInline.inlineStartOfTrigger).toBe(true);
  expect((await open("default")).side, "and the block axis does not mirror").toBe("top");

  await page.mouse.move(0, 0);
});

test("the carousel steps, stops at both ends, and follows a scroll nobody clicked", async ({
  page,
}) => {
  await page.goto("/catalog/Carousel");

  // The `dots` treatment's `default` cell — the one with every control on it.
  const cell = page
    .locator("section", { has: page.getByRole("heading", { name: /indicator: dots/ }) })
    .locator("figure[data-catalog-state='default']");
  const carousel = cell.getByRole("group", { name: "Sample gallery" });
  const position = carousel.locator("[role='status']");
  const previous = carousel.getByRole("button", { name: "Previous slide" });
  const next = carousel.getByRole("button", { name: "Next slide" });

  await expect(position).toHaveText("1 of 3");
  await expect(previous).toBeDisabled();
  await expect(next).toBeEnabled();

  await next.click();
  await expect(position).toHaveText("2 of 3");
  await expect(previous).toBeEnabled();

  await next.click();
  await expect(position).toHaveText("3 of 3");
  // The clamp, which is what "no loop" means in practice.
  await expect(next).toBeDisabled();

  await carousel.getByRole("button", { name: "Go to slide 1" }).click();
  await expect(position).toHaveText("1 of 3");

  // A scroll the component did not start: the keyboard's, on a region it made
  // focusable and then wrote no handler for. If the indicator follows this,
  // the listener is real and so is the keyboard support.
  const track = carousel.locator("> div").first();
  await track.focus();
  await page.keyboard.press("ArrowRight");
  await expect(position).not.toHaveText("1 of 3");
});

test("the carousel draws no controls for a deck it cannot step through", async ({ page }) => {
  await page.goto("/catalog/Carousel");

  const section = page.locator("section", {
    has: page.getByRole("heading", { name: /indicator: dots/ }),
  });

  // One slide and none: arrows, dots and the counter are all absent, because a
  // control that cannot move is a promise the component cannot keep — and
  // "0 of 0" is worse than saying nothing.
  for (const state of ["minimal", "empty"]) {
    const carousel = section
      .locator(`figure[data-catalog-state='${state}']`)
      .getByRole("group", { name: "Sample gallery" });
    await expect(carousel).toBeVisible();
    await expect(carousel.getByRole("button")).toHaveCount(0);
    await expect(carousel.locator("[role='status']")).toHaveCount(0);
  }
});

/**
 * The stepper, driven with nothing but a keyboard.
 *
 * Worth a browser rather than a look, because the two things it has to get
 * right are both invisible in a screenshot and both were wrong in all four
 * source blocks this was ported from.
 *
 * **Where focus goes.** Every source disabled Continue on the last step, which
 * disables the button the operator is standing on — the browser then drops
 * focus to the top of the document and the next Tab starts the page again.
 * Back and Next put focus in the panel instead, so by the time a button goes
 * inert nobody is on it. A marker press does *not* move focus, because that is
 * where the operator put it.
 *
 * **Whether a marker is a button at all.** One source hung `onClick` on a
 * `<div>`, which is unreachable by Tab and inert to Enter and Space, and looks
 * identical to a working control in every image ever taken of it.
 */
test("the stepper is operable with a keyboard alone, and never strands focus", async ({ page }) => {
  await page.goto("/catalog/Stepper");

  const cell = page
    .locator('section[data-catalog-variant="treatment=rail,reach=visited"]')
    .locator("figure[data-catalog-state='default']");
  const readout = cell.locator("p[aria-live]");
  const panel = cell.locator("[role='group']");
  const next = cell.getByRole("button", { name: "Next" });
  const marker = (index: number) => cell.locator("ol button").nth(index);

  await expect(readout).toHaveText("Step 2 of 4");

  // Enter on a marker behind the operator, and Space on one in front. Both
  // move the step; neither takes focus off the marker.
  await marker(0).focus();
  await page.keyboard.press("Enter");
  await expect(readout).toHaveText("Step 1 of 4");
  await expect(marker(0)).toBeFocused();

  await marker(1).focus();
  await page.keyboard.press(" ");
  await expect(readout).toHaveText("Step 2 of 4");

  // The step past the high-water mark is offered because Next goes there; the
  // one after it is not, which is what `reach: "visited"` means.
  await expect(marker(2)).toBeEnabled();
  await expect(marker(3)).toBeDisabled();

  // Next, twice, to the end. Focus is in the panel each time — including the
  // press that disables Next itself.
  await next.focus();
  await page.keyboard.press("Enter");
  await expect(readout).toHaveText("Step 3 of 4");
  await expect(panel).toBeFocused();

  await next.focus();
  await page.keyboard.press("Enter");
  await expect(readout).toHaveText("Step 4 of 4");
  await expect(next).toBeDisabled();
  await expect(panel).toBeFocused();

  // Having been to the end, every marker is reachable — the mark only grows,
  // so walking back through the wizard costs nothing.
  for (const index of [0, 1, 2]) await expect(marker(index)).toBeEnabled();
  // Including the one being stood on, which is deliberate: pressing it is a
  // no-op, but a control a keyboard cannot land on is a step nobody can find
  // by tabbing, and `aria-current="step"` is on it.
  await expect(marker(3)).toBeEnabled();
  await expect(marker(3)).toHaveAttribute("aria-current", "step");
  await marker(3).focus();
  await page.keyboard.press("Enter");
  await expect(readout).toHaveText("Step 4 of 4");
});

/**
 * The mask, driven with a real keyboard against a real caret.
 *
 * `tests/components/masked-input-mask.test.ts` decides what should happen and
 * `tests/components/masked-input.test.tsx` proves the wiring, and neither can
 * prove the part that matters: **jsdom does not edit.** A Backspace there is a
 * string this repo wrote and handed to the component, so a test can only ever
 * agree with its own idea of what the browser would have done. Both defects
 * below are defects of the browser's own editing behaviour meeting a
 * controlled value, and both are invisible in every image ever taken of the
 * component.
 *
 * **The caret goes back to the end.** Assigning a reformatted `value` resets
 * the selection, so with format-on-change — which is what the source blocks
 * did — nothing but the tail of the value can be edited at all.
 *
 * **Backspace over a separator does nothing.** The separator is not stored, so
 * removing it leaves the value untouched, the formatter puts it straight back,
 * and the field looks frozen.
 */
test("the mask keeps the caret where the operator left it, and Backspace still deletes", async ({
  page,
}) => {
  await page.goto("/catalog/MaskedInput");

  const box = page.locator("figure[data-catalog-state='default'] input");
  await box.click();
  await page.keyboard.type("12345678");
  await expect(box).toHaveValue("1234 5678");

  // Typed into the middle: two characters precede the caret before, and two
  // still do afterwards, one separator later.
  await box.evaluate((node: HTMLInputElement) => node.setSelectionRange(2, 2));
  await page.keyboard.type("9");
  await expect(box).toHaveValue("1293 4567 8");
  expect(await box.evaluate((node: HTMLInputElement) => node.selectionStart)).toBe(3);

  // Backspace with the caret just past a separator. The separator is what the
  // browser removes; the character in front of it is what has to go.
  await box.evaluate((node: HTMLInputElement) => node.setSelectionRange(5, 5));
  await page.keyboard.press("Backspace");
  await expect(box).toHaveValue("1294 5678");
  expect(await box.evaluate((node: HTMLInputElement) => node.selectionStart)).toBe(3);

  // And a Persian keyboard fills it, where `\D` — which both source blocks
  // used to strip the separators — matches every one of these digits.
  await box.evaluate((node: HTMLInputElement) => {
    node.setSelectionRange(0, node.value.length);
  });
  await page.keyboard.type("۱۲۳۴۵");
  await expect(box).toHaveValue("1234 5");
});

/**
 * `OneTimeCodeInput`, and the three things about it no other gate can reach.
 *
 * The unit tests hold the value rules and jsdom holds what a screen reader is
 * handed. Neither can press a key: **a refused character is only refused if
 * the browser's own box gives it back up**, and that is a real edit to a real
 * `<input>` that React has decided not to re-render, because the value it
 * would render is the value already there. It is the defect `MaskedInput`
 * records one control over, arriving through a package this time.
 *
 * The other two are the reasons the component exists at all: a Persian keypad
 * fills it, where `input-otp`'s own `REGEXP_ONLY_DIGITS` — `^\d+$`, ASCII —
 * would leave the field empty and say nothing; and the caret is drawn, because
 * `caret-color` is transparent by construction and a focused field with no
 * caret says nothing about where the next character lands.
 */
test("a one-time code takes a Persian keypad, refuses everything else, and draws its own caret", async ({
  page,
}) => {
  await page.goto("/catalog/OneTimeCodeInput");

  const cell = page.locator("figure[data-catalog-state='default']").first();
  const box = cell.locator("input");
  const slots = cell.locator('[aria-hidden="true"] > div');

  await box.click();
  await page.keyboard.type("۱۲۳");
  await expect(box).toHaveValue("123");
  await expect(slots.nth(2)).toHaveText("3");

  // The refusal, and the half that needs a browser: the letter never reaches
  // the value, *and* it does not sit in the box waiting for a render that is
  // never coming.
  await page.keyboard.type("a");
  await expect(box).toHaveValue("123");
  await expect(slots.nth(3)).toHaveText("");

  // The caret is in the next empty box, and it is an element rather than a
  // platform caret — the input's own is transparent.
  await expect(slots.nth(3).locator("span")).toBeAttached();
  await expect(slots.nth(2).locator("span")).toHaveCount(0);

  await page.keyboard.type("456");
  await expect(box).toHaveValue("123456");
  await expect(slots.nth(5)).toHaveText("6");

  await page.keyboard.press("Backspace");
  await expect(box).toHaveValue("12345");
  await expect(slots.nth(5)).toHaveText("");
});

/**
 * The one coarse-pointer target this suite measures, and why it is one and not
 * ninety-eight.
 *
 * `responsive` asks for 44 × 44 and nothing in the browser was checking it. The
 * blanket rule was written and run before it was refused: over all 98 entries
 * under `hasTouch`, **3,578 controls are visible and 2,193 of them are under
 * 44px in at least one axis, across 41 entries** — a breadcrumb link, a table
 * row's checkbox, a toolbar's icon button, most of a permission matrix. A gate
 * that reports two thousand things reports nothing, which is the reasoning
 * an earlier issue dropped two rules on and an earlier issue dropped a third.
 *
 * Worse than useless, in fact: a bounding box cannot see the answer this repo
 * already shipped. `Checkbox` grows its target with an invisible sibling span
 * on negative insets, so the button's own rect is still 20px and the blanket
 * rule counted **40 of Checkbox's 56 controls** — it would have reported the
 * component that solved this problem as failing to solve it.
 *
 * So what is measured is the claim rather than the population, and it is
 * measured the way a finger meets it: `elementFromPoint` at the block extremes
 * of the required target. That is the only form that credits an expander and a
 * padded row alike, and it catches what the arithmetic in
 * `tests/components/hit-slop.test.ts` cannot — a class Tailwind never emitted,
 * or one `cn()` dropped on the way past.
 *
 * `Slider` and not `Checkbox`, because the slider is where the geometry is
 * load-bearing: the row is the target, the knob is out of flow, and the whole
 * decision is a number in a class string.
 */
test.describe("a coarse pointer", () => {
  test.use({ hasTouch: true });

  test("finds the whole slider row, in both directions, and the knob stays on the track", async ({
    page,
  }) => {
    await page.goto("/catalog/Slider");
    await settle(page);
    // Flipping the page's direction re-resolves the shell's own
    // `lg:ms-[290px]` against the fixed sidebar, and the wrapper carries
    // `transition-all duration-300` — so for a third of a second afterwards
    // the content column is genuinely underneath the navigation, and the first
    // version of this test hit-tested a menu item and reported the slider as
    // unreachable. Two frames is not enough; killing the transition is exact.
    await addTestStyle(page, STILL_CSS);

    // Both, because the padding is on the block axis and a physical `py` that
    // had crept in would be equally wrong in each — what would differ is the
    // inline axis, and nothing here touches it.
    for (const direction of ["ltr", "rtl"] as const) {
      await setPageDirection(page, direction);

      const rows = await page.locator("figure[data-catalog-state]").evaluateAll((figures) =>
        figures.map((figure) => {
          const thumb = figure.querySelector('[role="slider"]') as HTMLElement;
          const root = thumb.parentElement!.parentElement!;
          root.scrollIntoView({ block: "center" });
          const box = root.getBoundingClientRect();
          const knob = thumb.getBoundingClientRect();
          const middle = box.top + box.height / 2;
          const centre = Math.round(box.left + box.width / 2);
          // One pixel inside each edge of the 44 a finger is promised. Under a
          // fine pointer these land on the caption above and the description
          // below — which is what the 6px row cost.
          //
          // What is *found* rather than whether it was the row: a boolean here
          // reports "the finger missed" and names nothing, which is the failure
          // message an earlier issue rewrote for the sideways rule.
          const found = [middle - 21, middle + 21].map((y) => {
            const hit = document.elementFromPoint(centre, Math.round(y));
            if (hit === null) return "nothing — the point is off screen";
            if (hit === root || root.contains(hit)) return "the row";
            const marks = [hit.tagName.toLowerCase(), hit.className.toString().slice(0, 40)];
            return marks.filter(Boolean).join(" ");
          });
          return {
            state: figure.getAttribute("data-catalog-state"),
            height: Math.round(box.height),
            // The knob is absolutely positioned, so padding on the row could
            // have left it clinging to an edge instead of centred on the track.
            offCentre: Math.round(knob.top + knob.height / 2 - middle),
            above: found[0],
            below: found[1],
          };
        }),
      );

      expect(rows.length).toBeGreaterThan(0);
      for (const row of rows) {
        expect(
          row,
          `${direction} · ${row.state}: the row a finger has to hit is ${row.height}px`,
        ).toMatchObject({ height: 44, offCentre: 0, above: "the row", below: "the row" });
      }
    }

    await setPageDirection(page, "ltr");
  });

  /**
   * And the second one, on the same terms and with a different instrument
   *.
   *
   * `Button` had no coarse-pointer floor at all, and an icon-only
   * `size="sm"` measured 48 × 40. The fix is two classes on the primitive's
   * base, which is exactly the shape of thing that can be deleted with every
   * gate still green — the failure mode the `disabled:opacity-*` sweep found on
   * 23 components. `tests/components/hit-slop.test.ts` cannot see it either:
   * there is no arithmetic here to check, only whether Tailwind emitted the
   * rule and `cn()` let it through.
   *
   * **Six entries, not 101, and the cap is stated rather than silent.** These
   * are the five where a sweep under `hasTouch` found a `Button` below the
   * floor — 3,121 visible controls across every entry, of which 80 `Button`
   * primitives in five entries were under 44 in an axis — plus the primitive's
   * own page, which is where the `icon` size lives. The blanket version is
   * refused for the reason above: it reports two thousand controls that are not
   * `Button`s and names the components that already solved this.
   *
   * **The box, not `elementFromPoint`**, which is where this parts company with
   * the slider above, and the difference is in what each fix actually is. The
   * slider keeps its drawn size and grows padding around it, so only a hit test
   * can tell a real 44px row from a 6px one with a caption above it. `Button`'s
   * floor grows the **box**, so the box is the claim — and a hit test at the
   * block and inline extremes was written first and refused on its own output:
   * it reported 192 controls in `ButtonGroup` alone, every one of them a
   * correctly-sized 44px segment whose shared edge its joined neighbour paints
   * over by a pixel. The centre is still hit-tested, so a button under an
   * overlay is still a failure.
   *
   * Both axes, because the failures were in both and a block-size floor alone
   * would have left half of them: `Item` and `Card` were too short,
   * `DashboardGrid` and `SavedViews` too narrow. One direction, because
   * `min-height` and `min-width` are symmetric and nothing in the floor is
   * direction-dependent.
   */
  const FLOOR_ENTRIES = ["Button", "Item", "Card", "ButtonGroup", "DashboardGrid", "SavedViews"];

  for (const entry of FLOOR_ENTRIES) {
    test(`every Button on /catalog/${entry} is 44 across on a finger`, async ({ page }) => {
      await page.goto(`/catalog/${entry}`);
      await settle(page);
      await addTestStyle(page, STILL_CSS);

      const measured = await page.evaluate(() => {
        // The primitive by its own base class rather than by tag: a catalogue
        // page is full of buttons this rule says nothing about — the copy
        // control on a code sample, the theme switch in the shell.
        // The fingerprint carries a corner role, so the earlier migration broke it —
        // loudly, which is the whole point of the `measured.length > 0`
        // assertion below. Six entries reported "no Button primitive found"
        // rather than passing on an empty set.
        const BASE = "inline-flex items-center justify-center gap-2 rounded-control font-medium";
        const seen: {
          state: string | null;
          width: number;
          height: number;
          size: string;
          centre: string;
        }[] = [];

        for (const node of document.querySelectorAll("figure[data-catalog-state] button")) {
          if (!node.className.toString().includes(BASE)) continue;
          const control = node as HTMLElement;
          control.scrollIntoView({ block: "center" });
          const box = control.getBoundingClientRect();
          if (box.width === 0 || box.height === 0) continue;

          const hit = document.elementFromPoint(
            Math.round(box.left + box.width / 2),
            Math.round(box.top + box.height / 2),
          );
          // What is *found*, not whether it was the button — a boolean names
          // nothing, which is the failure message an earlier issue rewrote.
          const centre =
            hit === null
              ? "nothing — the point is off screen"
              : hit === control || control.contains(hit)
                ? "the button"
                : [hit.tagName.toLowerCase(), hit.className.toString().slice(0, 40)]
                    .filter(Boolean)
                    .join(" ");

          seen.push({
            state: control.closest("figure")!.getAttribute("data-catalog-state"),
            width: Math.round(box.width),
            height: Math.round(box.height),
            size: `${Math.round(box.width)} × ${Math.round(box.height)}`,
            centre,
          });
        }
        return seen;
      });

      // A page whose buttons this rule cannot find is a rule that has stopped
      // reaching, not a page that passes — the earlier lesson about the twenty-one
      // empty snapshots.
      expect(measured.length, `no Button primitive found on /catalog/${entry}`).toBeGreaterThan(0);

      const short = measured.filter(
        (one) => one.width < 44 || one.height < 44 || one.centre !== "the button",
      );

      expect(
        short,
        short
          .map((one) => `${one.state}: a ${one.size} button, and its centre is ${one.centre}`)
          .join("\n"),
      ).toEqual([]);
    });
  }
});

/**
 * The drag that shuts a `Sheet`, which is the one thing in this file no other
 * gate can reach.
 *
 * Every browser gate here measures a surface once it is open: `judgeEntry`
 * compares shapes, the visual project photographs a grid, axe walks the page as
 * loaded. None of them performs a *gesture with a threshold in it*, and until
 * then there was nothing to perform — the handle was drawn from the day the
 * component was written and had never been attached to anything, which is
 * precisely the class of defect a still image cannot report.
 *
 * **Both directions of the assertion, and that is the point.** A test that only
 * proves the sheet closes passes just as well on a sheet that closes on any
 * touch of the handle — which would make the panel unusable rather than
 * dismissible. So a short pull must leave it open, an inward pull must leave it
 * open, and only a pull past the threshold may close it.
 *
 * `tests/components/sheet-dismiss.test.ts` holds the arithmetic; this holds the
 * wiring between the arithmetic and a pointer, which is the half jsdom cannot
 * have: it lays nothing out, so it cannot say how tall the panel was, and the
 * threshold is a fraction of exactly that.
 */
test.describe("a sheet's drag handle", () => {
  test.use({ hasTouch: true });

  /** Opens one combination's `long` cell and returns its panel. */
  async function openSheet(page: Page, side: string) {
    await page.goto("/catalog/Sheet");
    await settle(page);
    await addTestStyle(page, STILL_CSS);

    // The heading names the combination and the grid under it is the one to
    // click — the same walk `judgeEntry` does, spelled out because this wants
    // one combination rather than all of them.
    //
    // `long` rather than `default`, and that is load-bearing: see
    // `dragHandleBy` for what a short panel costs this test.
    const grid = page
      .locator("section")
      .filter({ has: page.getByRole("heading", { name: `side: ${side}` }) })
      .first();
    await grid.locator('figure[data-catalog-state="long"] button').first().click();

    const panel = page.locator('[role="dialog"][data-state="open"]');
    await expect(panel).toBeVisible();
    // Frames, before any gesture. motion runs its drag on its own
    // `requestAnimationFrame` loop, and headless WebKit delivers no frames to a
    // surface it has just opened for about a second: two frames measured
    // 1,095–1,224ms there, against ~33ms in Chromium. A drag in that window
    // moves nothing, so the first side of the test below failed in WebKit, and
    // only in WebKit. Waiting for the frames waits on the actual condition, where
    // a sleep would only bet on how long it lasts.
    await paint(page);
    return panel;
  }

  /**
   * Drags the handle by `(dx, dy)` in eight steps.
   *
   * Stepped rather than one jump, because a pointer that teleports has a
   * velocity no gesture library can compute, and the velocity clause is half of
   * what is being tested. Eight steps at 24ms is a drag and not a flick, so the
   * distance clause is the one deciding.
   */
  async function dragHandleBy(page: Page, handle: Locator, dx: number, dy: number) {
    const box = (await handle.boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (let step = 1; step <= 8; step += 1) {
      await page.mouse.move(x + (dx * step) / 8, y + (dy * step) / 8);
      await page.waitForTimeout(24);
    }
    await page.mouse.up();
  }

  /**
   * **The first version of these tests passed with the gesture switched off**,
   * and the reason is worth more than the tests are.
   *
   * They dragged 300px from the `default` cell, whose panel is 202px tall. The
   * press lands on the handle and the release lands on the overlay, and a
   * `click` fires on the nearest common ancestor of the two — which is outside
   * the panel, so Radix dismisses it as an outside click. The sheet closed, the
   * assertion passed, and nothing had dragged anything. Probed directly with
   * `drag={false}`: still open after the press, still open after 150px, still
   * open after 300px, gone on release.
   *
   * With the gesture on it never arises, because motion captures the pointer
   * and the release retargets to the panel. That is exactly the shape of thing
   * this repo keeps finding: a check that passes because of something that
   * usually does not complete.
   *
   * So every distance below is chosen to **release inside the panel**, which
   * needs the `long` cell — a 612px bottom sheet against a 202px one.
   *
   * And the fix is proved by mutation rather than asserted, because the obvious
   * mutation is the wrong one: `drag={false}` also removes motion's pointer
   * capture, so it re-creates the outside-click and all four still pass. What
   * isolates the decision is mutating `sheetDismissed` itself, with the gesture
   * left alone —
   *
   * | mutation | what fails |
   * |---|---|
   * | always `false` | *closes on every side*, and only that |
   * | always `true`  | both *leaves it open*, and only those |
   */
  test("a pull past the threshold closes the sheet, on every side", async ({ page }) => {
    // Outward, far enough to beat `sheetDismissDistance` and near enough to
    // land inside the panel. The block sides are 612px deep and the inline ones
    // 320px wide, so the two axes take different numbers; the thresholds they
    // have to clear are 153 and 80.
    const outward: Record<string, [number, number]> = {
      bottom: [0, 200],
      top: [0, -200],
      // A left-to-right page: `start` is the left edge and `end` the right.
      start: [-120, 0],
      end: [120, 0],
    };

    for (const [side, [dx, dy]] of Object.entries(outward)) {
      const panel = await openSheet(page, side);
      const before = (await panel.boundingBox())!;
      await dragHandleBy(page, panel.locator("span").first(), dx, dy);
      await expect(
        panel,
        `${side}: dragged ${dx || dy}px outward inside a ${Math.round(before.width)}x${Math.round(before.height)} panel and it stayed open`,
      ).toBeHidden();
    }
  });

  test("a short pull leaves it open", async ({ page }) => {
    // Under `DISMISS_MINIMUM`. A sheet that goes at 20px is a sheet that goes
    // when somebody rests a thumb on it reaching for the close button — and it
    // is the assertion the whole threshold exists for, since a component that
    // dismissed on any drag would pass the test above.
    const panel = await openSheet(page, "bottom");
    await dragHandleBy(page, panel.locator("span").first(), 0, 20);
    await expect(panel, "a 20px pull closed it").toBeVisible();
  });

  test("a pull away from the edge leaves it open", async ({ page }) => {
    // The guard `sheetDismissed` exists for: a bare speed test reads a fast
    // inward pull as a flick and closes the panel the operator was holding
    // open. `sheetDragConstraints` is the other half — the panel cannot move
    // inward at all, so this asks both of them at once.
    //
    // This one *does* release over the overlay, and it cannot not: the handle
    // sits on the panel's free edge, so inward leaves the panel immediately.
    // It is meaningful anyway, and for the reason the block above explains — a
    // dragging panel captures the pointer, so if the release still dismissed
    // the sheet that would be the finding.
    const panel = await openSheet(page, "bottom");
    await dragHandleBy(page, panel.locator("span").first(), 0, -200);
    await expect(panel, "a pull away from the edge closed it").toBeVisible();
  });

  /**
   * And the thing that makes the handle worth having at all: the body still
   * scrolls. `dragListener` is off on the panel precisely so a pull inside the
   * content is a scroll and not a dismissal.
   */
  test("a pull inside the body scrolls it instead of dismissing the sheet", async ({ page }) => {
    const panel = await openSheet(page, "bottom");

    const body = panel.locator(".overflow-y-auto").first();
    await expect(body).toBeVisible();

    const box = (await body.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.wheel(0, 240);
    await page.waitForTimeout(200);

    expect(await body.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
    await expect(panel, "scrolling the body closed the sheet").toBeVisible();
  });
});

/**
 * The **+N** an overflow draws, operated with nothing but a keyboard.
 *
 * `OverflowGroup` exists because a row cannot grow, and the thing that makes
 * the trimming honest rather than a lie is that the hidden items stay
 * reachable. A count rendered as a `<span>` — which is what a source snippet
 * usually hands over, and what a screenshot cannot tell apart from this — is
 * unreachable by Tab, inert to Enter and Space, and looks finished.
 *
 * Asserted here rather than in jsdom because two of the four claims are
 * browser behaviour: `:focus-visible` needs a real modality, and focus
 * returning to the trigger on Escape is the positioner's, not ours.
 */
test("an overflow count opens with a keyboard, and hands focus back", async ({ page }) => {
  await page.goto("/catalog/OverflowGroup");

  const cell = page
    .locator('section[data-catalog-variant="item=tag"]')
    .locator("figure[data-catalog-state='overflow']");
  const trigger = cell.locator("button");

  // What is on the page before anything is opened: the items that fit, and a
  // count for the ones that do not. The hidden ones are nowhere yet — the
  // point of the component is that the row is not carrying them.
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(cell.getByText("Duplicate")).toHaveCount(0);

  await trigger.focus();
  await expect(trigger, "the count is not focusable").toBeFocused();
  // A real ring, not merely an outline property: a control a keyboard can
  // reach and cannot be seen to have reached is not reachable in practice.
  expect(await trigger.evaluate((node) => node.matches(":focus-visible"))).toBe(true);

  await page.keyboard.press("Enter");

  const panel = page.getByRole("dialog", { name: /2/ });
  await expect(panel, "Enter on the count opened nothing").toBeVisible();
  await expect(panel.getByText("Duplicate")).toBeVisible();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");

  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  // Not merely closed: focus back where the operator left it, or Escape has
  // dropped them at the top of the document.
  await expect(trigger).toBeFocused();

  // Space, because a button takes both and a `role="button"` on a div takes
  // neither — and the two failures look identical from outside.
  await page.keyboard.press(" ");
  await expect(panel, "Space on the count opened nothing").toBeVisible();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
});
