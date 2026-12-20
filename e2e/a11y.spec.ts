import { readFileSync } from "node:fs";

import { coversCombination } from "../src/catalog/states";

import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import type { Result } from "axe-core";

import {
  addTestStyle,
  STILL_CSS,
  expect,
  paint,
  settle,
  test,
  useLocale,
  watchPage,
} from "./fixtures";
import { ROUTE_EXCLUSIONS, ROUTE_SUPPRESSIONS, SUPPRESSIONS } from "./a11y-suppressions";
import { absentRoutes, appRoutes } from "./app-routes";
import {
  LAYER_ROOT,
  type SurfaceGesture,
  closeEverything,
  markResidents,
  openSurfaceGesture,
} from "./surfaces";

/**
 * The mechanical half of accessibility, swept across every component.
 *
 * This base started from a template with **zero `aria-*` attributes and zero
 * keyboard handlers across 35 interactive files**, so accessibility here is a
 * regression risk on every component rather than a polish pass. The catalogue
 * renders each one in every declared variant and state, which makes it the one
 * surface where a sweep sees everything at once.
 *
 * ## What this gate does not catch
 *
 * Said here because a green gate is the easiest thing in this repo to mistake
 * for an accessible panel. Automated checks find **missing names, bad
 * contrast, broken roles and invalid ARIA**. They do not find:
 *
 * - a focus order that jumps around the screen,
 * - a keyboard trap, or focus that never returns from a dialog,
 * - an announcement that is technically present and useless in practice,
 * - a control reachable only by hover,
 * - motion that ignores `prefers-reduced-motion`.
 *
 * Those are the manual keyboard walkthrough in `qa-qc`, and the gate's output
 * says so on failure. Roughly half of what matters is on that list.
 */

type Combo = { theme: "light" | "dark"; direction: "ltr" | "rtl" };

/** Dark is where contrast fails, and RTL is where layout does. */
/**
 * The sweep never leaves this origin.
 *
 * `YouTubeEmbed` rendered a real YouTube iframe until then, and axe walks into
 * every frame it can reach — so the sweep was loading a third-party page four
 * times per run, taking two minutes and depending on somebody else's uptime. `testing`
 * is explicit that tests reach no network, and an audit of YouTube's markup
 * would not be a fact about this panel anyway.
 */
/**
 * Which rules run, and only on this origin.
 *
 * The tags and `iframes: false` have to travel together. `AxeBuilder.withTags()`
 * is implemented by writing `runOnly` into the options object, so a later
 * `.options({ iframes: false })` **replaces it** — which once silently switched
 * `best-practice` on for every cell. So each set is one options object, built
 * here, and nothing sets tags anywhere else.
 *
 * WCAG 2.2 at A and AA everywhere. `target-size` arrived first, and it is
 * the only rule axe files under `wcag22aa`; `wcag22a` has none today, and is
 * listed so the day axe adds one it runs here without anybody remembering to.
 *
 * **`best-practice` too**, because everything the route sweep missed was
 * there: no `<main>` on any page, no `<h1>` on nine, two banners on three.
 * WCAG says what must hold; best-practice is most of what makes a page
 * navigable by landmark and heading, which is how a screen-reader user reads
 * one.
 *
 * **Not `experimental`.** Three of its rules found real defects in the audit
 *, and each of those issues switches its own rule on by name
 * when it lands. A whole tag of rules axe itself calls unsettled is a gate
 * whose verdicts can change under an upgrade nobody made for that reason.
 */
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22a", "wcag22aa", "best-practice"];

/**
 * The rules that are about a *page*, off for a catalogue cell, by name.
 *
 * A cell is a component with no page around it, ~296px wide inside a figure:
 * it has no `<main>` to be in, no `<h1>` to sit under, no landmarks to be
 * unique among. Measured before deciding: with
 * `best-practice` on and nothing off, three rules fired on cells —
 * `landmark-unique`, `heading-order`, and `empty-table-header` on `ChartCanvas`,
 * which was a real defect and was fixed. `region`, `landmark-one-main` and
 * `page-has-heading-one` never fired, because the sweep includes `figure` and
 * axe asks those of a whole document. On a route all of them run, because
 * there the page is the subject.
 *
 * **`heading-order` is back on for cells.** It was off because a cell
 * had no outline to sit in, and `Alert` wrote an `<h4>` whatever it sat under.
 * Now a title takes the level where it sits (`heading-level.ts`) and
 * `PreviewFrame` hands a cell the catalogue's own — 3, under the combination's
 * `<h2>` — so a component that writes a level of its own is the thing this rule
 * reports, in the one place every component is rendered.
 */
export const PAGE_ONLY_RULES: { rule: string; reason: string }[] = [
  {
    rule: "landmark-unique",
    reason:
      "A catalogue page draws one component in every state and combination, so a component " +
      "that is a landmark — Breadcrumb's nav, Pagination's, a shell's region — appears there " +
      "four to thirty times with the same name. On a page it appears once; the route sweep " +
      "holds it there. 56 nodes over eight entries, every one of them a copy of itself.",
  },
];

/**
 * The `experimental` rules that run anyway, each switched on by name by the
 * issue that fixed what it found (see "Not `experimental`" above). A rule named
 * in `rules` runs alongside `runOnly`'s tags — measured, not assumed: with it
 * here and the tag absent, axe reported the same 164 nodes on `Stepper` as with
 * the whole `experimental` tag.
 */
const EXPERIMENTAL_RULES = [
  // WCAG 2.5.3, Label in Name: a control's name contains the words it shows.
  "label-content-name-mismatch",
  // A title drawn like a heading is one, at the level where it sits.
  "p-as-heading",
  // A tab stop has a role that says what it is.
  "focus-order-semantics",
];
const EXPERIMENTAL_ON = Object.fromEntries(
  EXPERIMENTAL_RULES.map((rule) => [rule, { enabled: true }]),
);

const ROUTE_AXE = {
  runOnly: { type: "tag" as const, values: TAGS },
  rules: EXPERIMENTAL_ON,
  iframes: false,
};
const CELL_AXE = {
  runOnly: { type: "tag" as const, values: TAGS },
  rules: {
    ...EXPERIMENTAL_ON,
    ...Object.fromEntries(PAGE_ONLY_RULES.map(({ rule }) => [rule, { enabled: false }])),
  },
  iframes: false,
};

/**
 * Axe over one subtree, on this suite's own terms.
 *
 * Shared by the sweeps here — the entry's cells, the surfaces those cells
 * open, and the routes — because they differ only in what they include and in
 * which of the two option sets applies, and a second builder is a second place
 * for the options to be dropped.
 */
async function violationsOn(page: Page, include?: string, options: object = CELL_AXE) {
  const builder = new AxeBuilder({ page });
  if (include) builder.include(include);
  const results = await builder.exclude("iframe").options(options).analyze();
  return results.violations;
}

const COMBOS: Combo[] = [
  { theme: "light", direction: "ltr" },
  { theme: "dark", direction: "ltr" },
  { theme: "light", direction: "rtl" },
  { theme: "dark", direction: "rtl" },
];

/**
 * The combinations a **surface** is swept in: both themes, one direction.
 *
 * Not a saving taken on a guess. `applyCombo` flips `dir` on `figure > div`,
 * because a cell has no locale of its own — and every surface in this panel
 * portals to `#layer-root`, which is not inside a figure. Radix stamps its own
 * `dir` from the application's `DirectionProvider`, so the catalogue's switch
 * never reaches an open menu at all. Measured on `/catalog/DropdownMenu`: the
 * open surface reads `dir="ltr"`, `direction: ltr` and the same
 * `getBoundingClientRect().left` under both settings of the switch, which is
 * the fact [[radix-direction-vs-catalogue-switch]] already records from the
 * other side.
 *
 * So the two rtl passes would sweep a byte-identical subtree twice, at about
 * six seconds a gesture. Halving them is 47 gestures per entry-sweep rather
 * than 94.
 *
 * **And the refusal is asserted rather than trusted**, by the test at the foot
 * of this block: the day a surface does vary by direction — a `DirectionProvider`
 * the catalogue drives, a portal that lands inside the frame — that test fails
 * and says to sweep both.
 */
const SURFACE_COMBOS: Combo[] = [
  { theme: "light", direction: "ltr" },
  { theme: "dark", direction: "ltr" },
];

interface CatalogEntry {
  name: string;
  variants?: Record<string, string[]>;
  /** The earlier declaration: which states live behind the trigger, and how it opens. */
  overlay?: SurfaceGesture & {
    states?: string[];
    variantBorne?: string;
    only?: Record<string, string[]>;
  };
}

const ENTRIES: CatalogEntry[] = JSON.parse(readFileSync("public/catalog.json", "utf8")).entries;

/**
 * Put the page into one theme and direction.
 *
 * Set on the document rather than by clicking the catalogue's own switches:
 * the switches are what a *reader* uses, and driving them would make every
 * sweep depend on those two controls still working. The class on `<html>` and
 * the `dir` on the preview are what the components actually read.
 */
async function applyCombo(page: Page, combo: Combo) {
  await page.evaluate(({ theme, direction }) => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    for (const frame of document.querySelectorAll("figure > div")) {
      frame.setAttribute("dir", direction);
    }
  }, combo);
  /**
   * A painted frame, rather than fifty milliseconds and hope.
   *
   * This was `waitForTimeout(50)`, and the comment above it said "one frame,
   * so the class change is painted" — which was the right intent measured with
   * the wrong instrument. Toggling the theme class re-cascades colour across
   * everything carrying Tailwind's `transition`, and that runs for **150ms**.
   * Fifty of them in, axe was reading a third of the way through a fade.
   *
   * It failed about one run in three, on a *different* entry each time —
   * `TourProvider`, the catalogue's own chrome, whichever happened to be
   * sampled mid-transition — which is the signature that separates a race from
   * a real contrast defect. A real one names the same component every run.
   *
   * `STILL_CSS` is what actually fixes it, by leaving nothing to interpolate.
   * This waits for the frame the old line was asking for.
   */
  await paint(page);
}

/** Which cell a violating node sits in, so a failure names the state. */
const CELL_LABEL = `
(node) => {
  const figure = node.closest("figure");
  return figure?.querySelector("figcaption")?.textContent?.trim() ?? "(page chrome)";
}`;

/**
 * The surfaces an entry declares, opened and swept.
 *
 * This was the one browser gate that never opened anything. `catalogue.spec.ts`
 * performs the earlier gestures and the second axis; `visual.spec.ts` photographs
 * the open surface and records its computed styles; and this sweep measured a
 * closed button and filed the verdict under the component behind it. So every
 * accessibility claim about a menu, a popover, a dialog, a sheet, a toast or the
 * command palette was a claim about a trigger.
 *
 * **The evidence is a colour two gates already had between them.** An earlier issue found
 * `DatePicker`'s out-of-month day at 2.35:1, inside the popup, and
 * `visual.spec.ts` has been recording that exact `oklab(…)` in four committed
 * baselines since the entry was written. One gate could see the colour and had
 * no opinion about it; the other had the opinion and could not see it. It was
 * found by the earlier *route* sweep opening the picker from `/form-elements` — by
 * accident, from a page rather than from the component's own entry.
 *
 * The gesture comes from `e2e/surfaces.ts`, which is where an earlier issue moved it so that
 * the two gates that had it could stop being two implementations. The issue
 * predicted a choice between calling, extracting and reimplementing the earlier
 * machinery; the extraction had already happened, so this is a third caller and
 * not a third copy.
 */
const SURFACE_ENTRIES = ENTRIES.filter(
  (entry) => (entry.overlay?.states?.length ?? 0) > 0 || entry.overlay?.variantBorne,
);

/** How many grids an entry renders. One, when it declares no variants. */
const combinationCount = (entry: CatalogEntry) =>
  Object.values(entry.variants ?? {}).reduce((n, values) => n * values.length, 1);

/**
 * Which (grid, state) pairs this entry's declaration asks to be opened.
 *
 * The same split `visual.spec.ts` makes, and for the earlier reason: `states` names
 * states whose surface differs by *state*, so one grid answers for all of them;
 * `variantBorne` names the one state whose surface differs by *variant*, and a
 * variant axis is routinely nothing but colour — which is the half of an
 * accessibility verdict axe is best at. `Toast`'s four tones are four fills
 * behind one identical trigger.
 *
 * The grid names are read off the page rather than composed from the
 * declaration, because the order and spelling of a `data-catalog-variant`
 * belong to `CatalogEntryView.tsx` and a second implementation here is a second
 * thing to keep in step.
 */
async function surfaceTargets(page: Page, entry: CatalogEntry) {
  const gesture = entry.overlay;
  if (!gesture) return [];
  const variants = await page
    .locator("section[data-catalog-variant]")
    .evaluateAll((sections) =>
      sections.map((section) => section.getAttribute("data-catalog-variant") ?? ""),
    );
  // A combination the overlay does not cover has no surface, so it is not a
  // grid to open — `TimePicker`'s `mode=input` is typed where it stands and
  // opens nothing. It matters twice
  // here: the `states` pass takes the **last** grid, which is exactly the one
  // an axis like `["picker", "input"]` puts the surfaceless combination in.
  const covered = variants.filter((variant) => coversCombination(gesture, variant));
  if (covered.length === 0) return [];
  return [
    ...(gesture.states ?? []).map((state) => ({ state, variant: covered[covered.length - 1] })),
    ...(gesture.variantBorne
      ? covered.map((variant) => ({ state: gesture.variantBorne!, variant }))
      : []),
  ];
}

/**
 * Axe over the layer root, which is where every surface in this panel lands.
 *
 * Scoped for the reason the entry sweep scopes to `figure` and the route sweep
 * scopes to `[role="dialog"]`: a verdict on a menu has to be about the menu.
 * Radix puts `aria-hidden="true"` on everything behind a modal, so a sweep of
 * the whole page while one is open is a sweep of a subtree the reader has been
 * told is not there — and axe would then report the page's own chrome under the
 * component's name, which is the first thing an earlier issue had to fix.
 */
async function sweepSurfaces(
  swept: Page,
  entry: CatalogEntry,
  combo: Combo,
  record: (where: string, combo: string, violation: Result) => void,
) {
  const gesture = entry.overlay;
  if (!gesture) return;
  const targets = await surfaceTargets(swept, entry);
  if (targets.length === 0) return;

  // Once before the first gesture, so `closeEverything` can tell an empty layer
  // root from one holding only the toast viewport; each gesture marks again.
  await markResidents(swept);

  for (const { state, variant } of targets) {
    const section = swept.locator(`section[data-catalog-variant="${variant}"]`).first();
    const cell = section.locator(`figure[data-catalog-state="${state}"]`).first();
    if ((await cell.count()) === 0) continue;
    const label = `${variant === "" ? state : `${variant} · ${state}`} (open)`;

    await openSurfaceGesture(swept, cell, gesture);

    /**
     * That something actually opened, asserted rather than assumed.
     *
     * No violations is the *expected* result here, so a trigger that opened
     * nothing produces exactly the output a clean surface produces — which is
     * the earlier zero-byte baseline in a gate that has no baseline to be empty.
     * The count of what the gesture added to the layer root is the only thing
     * that separates the two.
     */
    const opened = await swept.locator(`${LAYER_ROOT} *:not([data-catalog-resident])`).count();
    expect(
      opened,
      `${entry.name}: the ${label} surface opened nothing — the declaration names a ` +
        `trigger that does not open, or it closed again before axe reached it.`,
    ).toBeGreaterThan(0);

    for (const violation of await violationsOn(swept, LAYER_ROOT)) {
      record(label, `${combo.theme}/${combo.direction}`, violation);
    }

    await closeEverything(swept, gesture.open);
  }

  /**
   * The pointer, off whatever the last gesture pressed.
   *
   * An earlier issue measured `/calendar`'s *Add event* at 2.87:1 by leaving it — Playwright
   * keeps the mouse where the click put it, so the trigger stays `:hover` and
   * the next measurement reads a hover fill as a resting one. The entry sweep
   * gets a fresh page per combination and so cannot carry it *between* them,
   * but it can carry it within one, and a rule that only holds by accident is
   * a rule that stops holding when the accident does.
   */
  await swept.mouse.move(0, 0);
}

/**
 * A page per combination, because four sweeps in one renderer is a crash.
 *
 * `npm run e2e:a11y` reported *96 passed, 3 failed* on CI and none of the three
 * was an accessibility finding: `Progress`, `Stepper` and `DetailShell` died on
 * `frame.evaluate: Target crashed` while axe was walking the page. A sweep that
 * cannot finish says nothing about the components, and the suppression file is
 * for a known finding with a reason rather than for a gate that fell over.
 *
 * ## Measured rather than guessed, and the first answer was already applied
 *
 * The obvious first move — `--disable-dev-shm-usage`, or a larger `/dev/shm` in
 * the image — is what Playwright **already passes** to Chromium by default, so
 * there was nothing to try. What is left is the renderer's own memory, and it
 * is measurable: the largest renderer process in the browser tree, sampled
 * after loading the entry and again after each of the four sweeps.
 *
 * | entry | after load | 1 | 2 | 3 | 4 |
 * |---|---|---|---|---|---|
 * | `Progress` | 161 MB | 295 | 379 | 430 | **443** |
 * | `Stepper` | 173 MB | 364 | 491 | 448 | **456** |
 * | `DetailShell` | 150 MB | 194 | 215 | 251 | **273** |
 * | `PermissionMatrix` | 217 MB | 410 | 497 | 595 | **717** |
 *
 * The renderer roughly triples over four sweeps of a page it never navigates
 * away from. The JS heap oscillates across the same window — 40 MB to 257 MB,
 * garbage collected — so this is memory the renderer has taken from the system
 * and not given back, not a leak a `gc()` would reach.
 *
 * ## Three candidates, and the two that do nothing
 *
 * | between combinations | `Progress` | `Stepper` | `DetailShell` | `PermissionMatrix` |
 * |---|---|---|---|---|
 * | nothing (before) | 443 | 491 | 273 | 717 |
 * | `resultTypes: ["violations"]` | 448 | 550 | 274 | 689 |
 * | `page.reload()` | 411 | 581 | 275 | 552 |
 * | **a fresh page** | **316** | **386** | **204** | **428** |
 *
 * `resultTypes` was the strongest-looking of the three and it is the one to
 * record as refused, because it *does* do what it claims: this spec reads only
 * `results.violations`, and limiting axe to that collapses the result payload
 * crossing CDP from **55.9 MB to 0.7 MB** across those four entries. It moves
 * the renderer's RSS by nothing at all. The payload was never the problem.
 *
 * `page.reload()` is the one that looks equivalent to a fresh page and is not:
 * Chromium keeps the renderer process across a same-origin reload, so the page
 * is new and the process carrying the growth is the one it was already in.
 * `Stepper` came out *worse* than doing nothing.
 *
 * Only a new page gets a new renderer, and that is the whole mechanism. A new
 * *context* was measured too and is indistinguishable from a new page (316/386/
 * 204/428 against 310/397/203/419); the page is chosen because it inherits the
 * project's `use` block — locale, viewport, `storageState` — instead of
 * restating it here, where a second copy would drift.
 *
 * Why this rather than a bigger runner: the sweep is what grew, and it is the
 * sweep that should stop growing. Which entry crashes is otherwise decided by
 * whichever worker was holding the biggest page when the container hit its
 * ceiling — `DetailShell`, the *smallest* of the four by peak, was one of the
 * three that died while `PermissionMatrix`, the largest, passed.
 *
 * The cost is three extra page loads per entry.
 */
for (const entry of ENTRIES) {
  test(`${entry.name} has no mechanical accessibility failures`, async ({
    page,
    consoleErrors,
  }) => {
    // The page currently being swept. It starts as the one Playwright hands
    // the test and is replaced before each later combination; `watchPage`
    // gives every replacement the same console and off-origin guards, writing
    // into the array the fixture asserts on, so all four are covered.
    let swept = page;
    let first = true;

    const openEntry = async () => {
      if (!first) {
        const previous = swept;
        swept = await page.context().newPage();
        await watchPage(swept, consoleErrors);
        // Closed *after* its replacement exists, so the context is never
        // momentarily empty — Playwright closes a context with no pages.
        await previous.close();
      }
      first = false;
      // `domcontentloaded`, not `load`: a third-party iframe's request is
      // blocked, and waiting for a load event that will never fire is two
      // minutes of nothing. `YouTubeEmbed` was that frame until then.
      await swept.goto(`/catalog/${entry.name}`, { waitUntil: "domcontentloaded" });
      // The first preview cell, rather than a heading: it is the thing whose
      // presence means the matrix rendered, and an entry with no renderer would
      // otherwise be swept as a clean page.
      await expect(swept.locator("figure").first()).toBeVisible();
      // Nothing measured until the page has stopped arriving. `DetailShell`
      // reported a scrollable region only under load, because its tab list
      // overflows an `overflow-x-auto` box while the fallback font is still the
      // one being measured.
      await addTestStyle(swept, STILL_CSS);
      await settle(swept);
    };

    const suppressed = SUPPRESSIONS.filter((s) => s.entry === entry.name);
    const used = new Set<string>();
    const failures: string[] = [];

    /**
     * A finding, recorded against wherever it was found.
     *
     * One suppression list covers the cells and the surfaces they open, because
     * `SUPPRESSIONS` is keyed on the entry and the rule and a surface belongs to
     * the component whose entry opened it. Splitting it would let the same rule
     * be excused twice under two spellings of one component.
     */
    const record = (where: string, combo: string, violation: Result) => {
      if (suppressed.some((s) => s.rule === violation.id)) {
        used.add(violation.id);
        return;
      }
      for (const node of violation.nodes) {
        failures.push(
          `${entry.name} · ${where} · ${combo} · ${violation.id}\n` +
            `    ${violation.help}\n` +
            `    at ${node.target.join(" ")}\n` +
            `    ${node.failureSummary?.split("\n").slice(0, 3).join(" ") ?? ""}`,
        );
      }
    };

    /**
     * The budget grows with the gestures, and only for the entries that have
     * any.
     *
     * `catalogue.spec.ts` measured a gesture at about four seconds and axe over
     * one small surface is another one or two. The 21 entries that declare an
     * overlay are disjoint from the four this project's timeout has been argued
     * over — `Progress`, `Stepper`, `PermissionMatrix`, `DataTable` are large
     * grids rather than open surfaces — so nothing that was already on the
     * budget is being pushed by this.
     */
    if (entry.overlay) {
      const perCombo =
        (entry.overlay.states?.length ?? 0) +
        (entry.overlay.variantBorne ? combinationCount(entry) : 0);
      test.setTimeout(
        (process.env.CI ? 750_000 : 300_000) + perCombo * SURFACE_COMBOS.length * 12_000,
      );
    }

    for (const combo of COMBOS) {
      await openEntry();
      await applyCombo(swept, combo);

      const results = await new AxeBuilder({ page: swept })
        /**
         * Only the preview cells.
         *
         * The first version swept the whole entry page, and 77 of 79 entries
         * reported the same violation — the catalogue's own "related" links,
         * which are `text-primary` on the page background. One finding in the
         * catalogue's markup, wearing the name of every component in turn.
         *
         * A verdict on `Button` has to be about the button. The page around it
         * is the catalogue's own UI and is swept once, by the chrome test
         * below.
         */
        .include("figure")
        /**
         * Never into an iframe.
         *
         * `iframes: false` stops axe *running* in a frame; it does not stop
         * `AxeBuilder` injecting itself into one, and injecting into a
         * third-party frame that will never load is where the sweep hung for
         * two minutes on `YouTubeEmbed`. Excluding the element is what
         * actually keeps this on our own origin — and an audit of somebody
         * else's player would not be a fact about this panel anyway.
         */
        .exclude("iframe")
        .options(CELL_AXE)
        .analyze();

      for (const violation of results.violations) {
        if (suppressed.some((s) => s.rule === violation.id)) {
          used.add(violation.id);
          continue;
        }

        for (const node of violation.nodes) {
          const label = await swept
            .locator(node.target.join(" "))
            .first()
            .evaluate(new Function("node", `return (${CELL_LABEL})(node)`) as never)
            .catch(() => "(unknown cell)");

          failures.push(
            `${entry.name} · ${label} · ${combo.theme}/${combo.direction} · ${violation.id}\n` +
              `    ${violation.help}\n` +
              `    ${node.failureSummary?.split("\n").slice(0, 3).join(" ") ?? ""}`,
          );
        }
      }

      if (
        SURFACE_COMBOS.some(
          (only) => only.theme === combo.theme && only.direction === combo.direction,
        )
      ) {
        await sweepSurfaces(swept, entry, combo, record);
      }
    }

    // An exception that no longer applies is a hole nobody knows is open.
    const stale = suppressed.filter((s) => !used.has(s.rule));
    expect(
      stale.map(
        (s) =>
          `${s.entry} lists "${s.rule}" as known (${s.reason ?? s.issue}) and it no longer fires — ` +
          `remove the entry, and close the issue if it has one`,
      ),
      "a known finding outlived the defect it recorded",
    ).toEqual([]);

    expect(
      failures,
      failures.length === 0
        ? ""
        : `\n${failures.join("\n")}\n\n` +
            `This gate finds missing names, contrast, roles and invalid ARIA. It does not find ` +
            `focus order, keyboard traps, hover-only controls or useless announcements — those ` +
            `are the manual walkthrough in .claude/skills/qa-qc/SKILL.md.\n` +
            `If one of these is genuinely not a defect, add it to e2e/a11y-suppressions.ts with ` +
            `a written reason.`,
    ).toEqual([]);
  });
}

/**
 * The saving `SURFACE_COMBOS` takes, held true.
 *
 * A gate that sweeps half the combinations because the other half is a copy
 * owes a check that they are still a copy. This opens one surface under both
 * settings of the catalogue's direction switch and compares what a reader would
 * get: the direction the surface computes, and where it is on the screen.
 *
 * `DropdownMenu` because it is the plainest of the twenty-one — a click, one
 * state, a Radix popper — so a failure here is about the portal rather than
 * about whatever else the entry was doing.
 */
/**
 * What this sweep reaches, said out loud.
 *
 * The gate spent three years measuring closed triggers and nothing said so —
 * which is the same shape as the twenty-one zero-byte baselines and the earlier
 * eleven unopened routes, and the same answer: a gate that bounds its own
 * coverage has to state the bound.
 */
test("this suite says how much of the panel it opens", () => {
  const gestures = SURFACE_ENTRIES.reduce(
    (n, entry) =>
      n +
      (entry.overlay?.states?.length ?? 0) +
      (entry.overlay?.variantBorne ? combinationCount(entry) : 0),
    0,
  );

  expect(ENTRIES.length).toBeGreaterThan(80);
  expect(SURFACE_ENTRIES.length).toBeGreaterThan(10);
  expect(gestures).toBeGreaterThanOrEqual(SURFACE_ENTRIES.length);

  console.log(
    `a11y: ${ENTRIES.length} entries × ${COMBOS.length} theme/direction pairs, ` +
      `${SWEPT.length} routes × 4 theme/locale pairs.\n` +
      `  surfaces: ${gestures} gestures over ${SURFACE_ENTRIES.length} entries that declare an ` +
      `overlay, in ${SURFACE_COMBOS.length} of the ${COMBOS.length} combinations — a portalled ` +
      `surface does not follow the catalogue's direction switch, which the test above holds.\n` +
      `  what it still does not open: a surface below \`lg\` (\`BottomNav\`'s More is a ` +
      `dialog trigger this viewport never shows), and a hover state anywhere. axe walks a page ` +
      `as loaded, so every colour here is a resting one.`,
  );
});

test("a portalled surface does not follow the catalogue's direction switch", async ({ page }) => {
  const read = async (direction: "ltr" | "rtl") => {
    await page.goto("/catalog/DropdownMenu", { waitUntil: "domcontentloaded" });
    await expect(page.locator("figure").first()).toBeVisible();
    await addTestStyle(page, STILL_CSS);
    await settle(page);
    await applyCombo(page, { theme: "light", direction });
    await markResidents(page);
    const cell = page.locator("figure[data-catalog-state]").first();
    await openSurfaceGesture(page, cell, { open: "click" });
    return page.evaluate((selector) => {
      const surface = document
        .querySelector(selector)
        ?.querySelector<HTMLElement>("*:not([data-catalog-resident])");
      if (!surface) return null;
      const box = surface.getBoundingClientRect();
      return {
        direction: getComputedStyle(surface).direction,
        left: Math.round(box.left),
        width: Math.round(box.width),
      };
    }, LAYER_ROOT);
  };

  const ltr = await read("ltr");
  expect(ltr, "the surface did not open, so this proves nothing").not.toBeNull();
  const rtl = await read("rtl");

  expect(
    rtl,
    "an open surface now differs between the catalogue's two directions, so SURFACE_COMBOS " +
      "is sweeping half of what it should — restore the two rtl combinations there",
  ).toEqual(ltr);
});

/**
 * The other half of the panel: the routes a reader actually visits.
 *
 * Thirteen violations — nine of them critical — sat on `/profile` through every
 * green pipeline this repository has run. Not because a rule was missing: the
 * sweep above has walked the whole catalogue in four combinations since then. It
 * had simply never opened the page.
 *
 * ## Why the catalogue sweep does not stand in for this
 *
 * A cell renders a component in isolation, ~296px wide, with no page around it.
 * Both rules that fired on `/profile` are about things a cell cannot contain: a
 * dialog opened by a page's own control, and a link whose accessible name was
 * supposed to come from the composition. The earlier lesson, one floor up — the gap
 * was never the count, it was what the rule reaches.
 *
 * ## The combinations, and why they are not the ones above
 *
 * The entry sweep flips a `dir` attribute on the preview frames, because a cell
 * has no locale of its own. A route does: direction here derives from the
 * `locale` cookie the way it does for a reader, so the four combinations are
 * **light/dark × en/fa** rather than light/dark × ltr/rtl. That costs one extra
 * page load per route and buys the half a `dir` flip cannot reach — Persian is
 * where text length breaks, and text length is what pushes a label out of a
 * button.
 *
 * ## What is swept, and what is not
 *
 * The route list is derived in `app-routes.ts` and the session each route needs
 * is derived from `src/proxy.ts`. Nothing here is typed, so a new `page.tsx` is
 * swept without anybody remembering — and a route with no derivable address
 * must be excluded **by name with a reason** in `a11y-suppressions.ts`, where an
 * exclusion that has stopped applying fails the build.
 *
 * Getting the session backwards is the failure mode worth naming: `proxy.ts`
 * redirects a signed-in visitor away from `/signin` and `/signup`, so a sweep
 * that held the operator's session on those two would report a clean page it had
 * never loaded. That is not a hypothetical — this project's `a11y` project
 * carries `storageState`, and it is why those two routes could not have been
 * added to the sweep above without this.
 */
const ROUTES = appRoutes(process.cwd());
const EXCLUDED = new Set(ROUTE_EXCLUSIONS.map((exclusion) => exclusion.file));

/**
 * A route the application has and a switch has turned off answers 404 rather
 * than being swept as the page it would have been. `/signup` is the one
 * today, off until `src/config/auth.ts` switches registration on;
 * `e2e/auth.spec.ts` holds the rest of what "off" means.
 */
for (const route of absentRoutes(process.cwd())) {
  const path = route.path as string;
  test(`${path} is switched off, and answers 404`, async ({ page }) => {
    await page.context().clearCookies();
    const response = await page.goto(path, { waitUntil: "domcontentloaded" });
    expect(response?.status()).toBe(404);
  });
}

/**
 * Every route with an address, real or standing in for one.
 *
 * `not-found.tsx` has no address of its own and is reached by every address
 * that matches nothing, so `app-routes.ts` gives it a **probe** — measured:
 * requesting one answers 404, stays on that pathname, and renders that file.
 * It used to be excluded here and covered by `/error-404`, a specimen route
 * whose written excuse said the two component trees were the same. They stopped
 * being the same the moment one of them was fixed, and nothing checks that a
 * suppression's reason is still true. An earlier issue deleted the specimen and swept the
 * page directly.
 */
const SWEPT = ROUTES.filter(
  (route) => (route.path ?? route.probe) !== undefined && !EXCLUDED.has(route.file),
);

/**
 * A surface the page opens, opened.
 *
 * The nine critical violations this issue was filed over were **behind a
 * button**, and a sweep of the page as loaded finds none of them — the same
 * blind spot an earlier issue found in the catalogue, where thirteen declared states lived
 * inside a menu nothing had ever opened.
 *
 * The set is derived rather than listed, and the thing it derives from is the
 * page's own accessibility declaration: `aria-haspopup="dialog"` is what a
 * control that opens a dialog owes a screen reader, and it is therefore
 * something these triggers should carry whether or not a gate reads it. Four
 * of them did not, across `/profile` and `/calendar`, and they do now. That is
 * the same bargain in a second place: the page and the gate cannot describe
 * different sets, because there is only one declaration.
 *
 * Axe is scoped to the dialog while one is open, for the reason the entry sweep
 * scopes to `figure`: a verdict on a dialog has to be about the dialog. Radix
 * puts `aria-hidden="true"` on everything behind it, and auditing that would be
 * auditing a subtree the reader has been told is not there.
 */
const DIALOG_TRIGGER = '[aria-haspopup="dialog"]';

for (const route of SWEPT) {
  // The address to request. For every route but one it is the route's own.
  const path = (route.path ?? route.probe) as string;

  test(`${path} has no mechanical accessibility failures`, async ({ page, consoleErrors }) => {
    // A route the guard calls public is a route the guard redirects a
    // *signed-in* visitor away from. The project hands every test the
    // operator's session, so the public ones give it back — per test, which
    // Playwright isolates, so this reaches no other route's sweep.
    if (route.session === "out") await page.context().clearCookies();

    const suppressed = ROUTE_SUPPRESSIONS.filter((known) => known.route === path);
    const used = new Set<string>();
    const failures: string[] = [];

    const record = (where: string, combo: string, violation: Result) => {
      if (suppressed.some((known) => known.rule === violation.id)) {
        used.add(violation.id);
        return;
      }
      for (const node of violation.nodes) {
        failures.push(
          `${path} · ${where} · ${combo} · ${violation.id}\n` +
            `    ${violation.help}\n` +
            `    at ${node.target.join(" ")}\n` +
            `    ${node.failureSummary?.split("\n").slice(0, 3).join(" ") ?? ""}`,
        );
      }
    };

    for (const locale of ["en", "fa"] as const) {
      await useLocale(page, locale);
      // `domcontentloaded` for the same reason the entry sweep uses it, and
      // `landed` because the guard answers some of these with a redirect: a
      // sweep of `/signin` that silently measured `/` would be the exact
      // failure this test exists to remove.
      const response = await page.goto(path, { waitUntil: "domcontentloaded" });
      expect(new URL(page.url()).pathname, `${path} redirected — the session is wrong`).toBe(path);
      // A route that answers 404 renders `not-found.tsx` under its own name,
      // and axe would pass that page off as this one. Only the probe is
      // meant to; a switched-off route belongs in `absentRoutes`.
      expect(
        response?.status(),
        `${path} answered ${response?.status()}. If a switch in src/config/ turned it off, ` +
          `e2e/app-routes.ts should know that switch`,
      ).toBe(route.probe ? 404 : 200);
      await addTestStyle(page, STILL_CSS);
      await settle(page);

      for (const theme of ["light", "dark"] as const) {
        const combo = `${theme}/${locale}`;
        await page.evaluate(
          (dark) => document.documentElement.classList.toggle("dark", dark),
          theme === "dark",
        );
        await paint(page);

        for (const violation of await violationsOn(page, undefined, ROUTE_AXE)) {
          record("page", combo, violation);
        }

        /**
         * Visible ones only, and the filter is not a convenience.
         *
         * `BottomNav`'s *More* is a dialog trigger that is `lg:hidden`, so at
         * the 1280 this project runs at it is in the tree and not on the
         * screen. Clicking it spent a whole 300s budget retrying — which is
         * the right behaviour from Playwright and the wrong question from the
         * sweep. A surface reachable only below `lg` needs a viewport, not a
         * click, and that is the earlier subject rather than this one's.
         */
        const triggers = await page.locator(DIALOG_TRIGGER).all();
        for (const [index, trigger] of triggers.entries()) {
          if (!(await trigger.isVisible())) continue;
          const name =
            (await trigger.getAttribute("aria-label")) ||
            (await trigger.innerText()).trim() ||
            `dialog ${index + 1}`;
          await trigger.click();
          const dialog = page.locator('[role="dialog"]').first();
          await expect(dialog, `${name} declares a dialog and opened none`).toBeVisible();
          await settle(page);

          for (const violation of await violationsOn(page, '[role="dialog"]', ROUTE_AXE)) {
            record(name, combo, violation);
          }

          // Escape rather than the surface's own close control: every layer
          // here owes a reader that key, and a sweep that clicked a button
          // labelled *Close* would be testing the button.
          await page.keyboard.press("Escape");
          await expect(dialog, `${name} did not close on Escape`).toBeHidden();
          await settle(page);
        }

        /**
         * The pointer, taken off whatever it last clicked.
         *
         * Playwright leaves the mouse where the click put it, so the trigger
         * stays `:hover` — and the *next* combination's page sweep then
         * measures a hover colour as if it were the resting one. It reported
         * `/calendar`'s *Add event* button at 2.87:1 in dark, which is
         * `--app-primary-hover`; at rest it is 4.84:1 and correct. The earlier rule
         * one floor up: a comparison between combinations is worth nothing
         * unless every combination starts from the same page.
         *
         * The hover colour failing is a real finding, and it is a finding
         * about every primary button in the dark theme rather than about this
         * one — recorded on the issue instead of caught here by accident.
         */
        if (triggers.length > 0) await page.mouse.move(0, 0);
      }
    }

    /**
     * And once at a phone's width.
     *
     * Below `lg` a page is laid out again rather than shrunk — a table becomes
     * cards, the sidebar a drawer, the navigation a bottom bar — and none of
     * that markup exists at 1280. The shell's own chrome at 375 is the test
     * further down; this is every page under it. The page only, in the light
     * theme: the theme's half is colour, which the four passes above already
     * measured on the same tokens, and a phone does not change what a dialog
     * contains.
     */
    await page.setViewportSize({ width: 375, height: 812 });
    for (const locale of ["en", "fa"] as const) {
      await useLocale(page, locale);
      await page.goto(path, { waitUntil: "domcontentloaded" });
      await addTestStyle(page, STILL_CSS);
      await settle(page);
      for (const violation of await violationsOn(page, undefined, ROUTE_AXE)) {
        record("page at 375", `light/${locale}`, violation);
      }
    }

    const stale = suppressed.filter((known) => !used.has(known.rule));
    expect(
      stale.map(
        (known) =>
          `${known.route} lists "${known.rule}" as known (${known.reason ?? known.issue}) and it ` +
          `no longer fires — remove the entry, and close the issue if it has one`,
      ),
      "a known finding outlived the defect it recorded",
    ).toEqual([]);

    expect(
      failures,
      failures.length === 0
        ? ""
        : `\n${failures.join("\n")}\n\n` +
            `This is a page rather than a component, so the composition and the app chrome are ` +
            `in scope. If one of these is genuinely not a defect, add it to ` +
            `e2e/a11y-suppressions.ts as a ROUTE_SUPPRESSIONS entry with a written reason.`,
      // The console assertion rides along: a route is the only place this
      // suite loads the application's own pages, and rule 8 is the reason.
    ).toEqual([]);
    expect(consoleErrors, "the route logged errors").toEqual([]);
  });
}

/**
 * The admin shell on a phone.
 *
 * Every sweep above runs at 1280, where the header's two icon buttons and the
 * bottom bar are `lg:hidden` — `display: none`, so axe never meets them. The
 * header's application-menu button had no name at all, `button-name` on every
 * admin route, and no gate could say so. This is the shell at 375 with a
 * touch pointer, in both locales and both themes, with each thing a phone
 * opens from the chrome opened: the header's menu, the drawer, and the bottom
 * bar's *More*. One route, because the chrome is the same on every one; the
 * pages under it are what the sweep above is for. Widening the sweep itself to
 * a phone width is the earlier question.
 *
 * The whole page, not only the header: the closed drawer is the half of the
 * shell a phone never sees, and it was 308 unnamed buttons, 132 unnamed links,
 * 132 empty headings and 32 `aria-controls` naming nothing across the admin
 * routes.
 *
 * `/catalog` rather than the dashboard, because a fork keeps it. And the
 * page under the chrome has to fit the phone, or the phone zooms the whole
 * layout out and every coordinate here is in a viewport nobody has: the
 * dashboard's date picker was 25px too wide at 375, which put the bottom
 * bar's *More* at x = 376, one pixel off a 375px screen.
 */

test("the admin shell at a phone width has no mechanical accessibility failures", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 375, height: 812 },
    hasTouch: true,
    isMobile: true,
    storageState: "e2e/.auth/operator.json",
  });
  const page = await context.newPage();
  const errors: string[] = [];
  await watchPage(page, errors);
  const failures: string[] = [];
  // The route's own records, so this test and the route sweep agree on what is
  // known. Whether a record is still used is the route sweep's to say.
  const known = ROUTE_SUPPRESSIONS.filter((finding) => finding.route === "/catalog");
  const record = (where: string, combo: string, violations: Result[]) => {
    for (const violation of violations) {
      if (known.some((finding) => finding.rule === violation.id)) continue;
      for (const node of violation.nodes) {
        failures.push(`${where} · ${combo} · ${violation.id} at ${node.target.join(" ")}`);
      }
    }
  };

  try {
    for (const locale of ["en", "fa"] as const) {
      await useLocale(page, locale);
      await page.goto("/catalog", { waitUntil: "domcontentloaded" });
      await addTestStyle(page, STILL_CSS);
      await settle(page);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        "the page is wider than the phone, so the phone has zoomed it out",
      ).toBeLessThanOrEqual(375);

      const header = page.locator("[data-app-header]");
      const sidebarToggle = header.locator('button[aria-controls="app-sidebar"]');
      const menuToggle = header.locator("button[aria-controls]").nth(1);

      // Criterion 2: a finger's width, on the pointer that needs it.
      const tap = await page.evaluate(() =>
        parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--tap-target")),
      );
      const rem = await page.evaluate(() =>
        parseFloat(getComputedStyle(document.documentElement).fontSize),
      );
      for (const button of [sidebarToggle, menuToggle]) {
        const box = (await button.boundingBox())!;
        expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(tap * rem - 0.5);
      }

      for (const theme of ["light", "dark"] as const) {
        const combo = `${theme}/${locale}`;
        await page.evaluate(
          (dark) => document.documentElement.classList.toggle("dark", dark),
          theme === "dark",
        );
        await paint(page);
        record("page", combo, await violationsOn(page, undefined, ROUTE_AXE));

        for (const [name, toggle] of [
          ["application menu", menuToggle],
          ["drawer", sidebarToggle],
        ] as const) {
          await expect(toggle).toHaveAttribute("aria-expanded", "false");
          await toggle.tap();
          await expect(toggle, `${name} does not say it opened`).toHaveAttribute(
            "aria-expanded",
            "true",
          );
          await settle(page);
          record(name, combo, await violationsOn(page, undefined, ROUTE_AXE));
          if (name === "drawer") {
            // Shut the way a finger shuts it: the scrim beside the drawer,
            // on whichever side the drawer is not.
            const drawer = (await page.locator("#app-sidebar").boundingBox())!;
            const x = drawer.x > 0 ? drawer.x / 2 : drawer.x + drawer.width + 20;
            await page.touchscreen.tap(x, 400);
          } else {
            await toggle.tap();
          }
          await expect(toggle).toHaveAttribute("aria-expanded", "false");
          await settle(page);
        }

        const more = page.locator('[data-bottom-nav] [aria-haspopup="dialog"]');
        await more.tap();
        const dialog = page.locator('[role="dialog"]').first();
        await expect(dialog).toBeVisible();
        await settle(page);
        record("bottom bar's More", combo, await violationsOn(page, '[role="dialog"]', ROUTE_AXE));
        await page.keyboard.press("Escape");
        await expect(dialog).toBeHidden();
        await settle(page);
      }
    }
  } finally {
    await context.close();
  }

  expect(failures, `\n${failures.join("\n")}`).toEqual([]);
  expect(errors, "the shell logged errors at a phone width").toEqual([]);
});
