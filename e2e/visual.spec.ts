import { readFileSync } from "node:fs";

import type { Page } from "@playwright/test";

import { coversCombination } from "../src/catalog/states";
import { PORTAL_ROOT_ID } from "../src/components/ui/portal-container";
import { addTestStyle, expect, paint, settle, test } from "./fixtures";
import {
  closeEverything,
  LAYER_ROOT,
  markResidents,
  openSurfaceGesture,
  type SurfaceGesture,
} from "./surfaces";

/**
 * What every component looks like, and what it is made of.
 *
 * The token layer is shared by every component, so one change to it can shift
 * forty screens at once — which is more than review by eye can hold. The
 * catalogue already renders each component in every declared variant and
 * state, so it is the surface a visual diff wants.
 *
 * ## The objection this design answers
 *
 * `testing` is blunt about snapshots: *"they are re-approved without reading,
 * so they detect nothing."* A pixel baseline is that failure in image form,
 * and the weakness is not false positives — it is **approval fatigue**. So
 * every entry produces two artefacts, and the pairing is the point:
 *
 * - **A screenshot** of the matrix region, which catches what only pixels can:
 *   overlap, spacing, a border that vanished, a layout that did not mirror.
 * - **A computed-style snapshot** — colour, background, border, size, padding,
 *   radius, and the two fields a disabled control is made of, per cell — as
 *   text.
 *
 * A token change then arrives as a readable line naming the component, the
 * combination and the state, *beside* the image. The picture says something
 * moved; the text says what. That is what `__snapshots__/palette.txt` already
 * does for the token layer, and why it caught a contrast figure that had been
 * wrong for four issues.
 *
 * ## What the picture half cannot see, and why it also cannot be told
 *
 * The sentence above is a division of labour and not two overlapping copies of
 * one check, and until then that was implied rather than written — so a
 * reader could reasonably take the pair to cover everything between them. It
 * does not, and the gap has a second half nastier than the first.
 *
 * `maxDiffPixelRatio: 0.01` is the tolerance that stops this suite failing on
 * font rasterisation, which differs by a pixel or two between machines. Its
 * other consequence is that **a change smaller than the tolerance never
 * rewrites its baseline either**: `--update-snapshots`, in its default
 * `changed` mode, writes only a file whose assertion failed. A sub-tolerance
 * change is therefore not merely tolerated, it is *frozen out* — the image
 * goes on depicting a component the base has stopped drawing, and no amount of
 * re-recording touches it.
 *
 * Measured rather than reasoned about, and the measurement was larger than the
 * issue that asked for it. An earlier issue made `READ_ONLY_SURFACE` `bg-surface-sunken
 * border-dashed`; turning a 1px border from solid to dashed on one control
 * moves **148 pixels** of a 942×502 image — 0.03%, thirty times under the
 * budget — so of the 30 entries declaring a `read-only` state, 112 of their
 * 120 desktop baselines still showed the solid border, and `9f19ab5`, the
 * re-record inside an earlier issue's own branch, rewrote none of them.
 *
 * Then the same question was asked of the whole catalogue rather than of
 * read-only, by running this suite with `maxDiffPixelRatio: 0` against the
 * committed images. **49 of the 98 entries had at least one baseline that no
 * longer matched what the application draws**, and every one of them was
 * green at the real tolerance. The other 49 matched to the pixel, which is
 * also the check that says this is a fact about the components and not about
 * the machine: a browser or a font difference would have moved all 98.
 *
 * | | pixels | what the frozen image showed |
 * |---|---|---|
 * | `SchemaForm` | 8,249 | a form 4px shorter than the one the earlier read-only mark now builds |
 * | `Toolbar` | 1,493 | a bordered, centred button group, where `8b8fc60` gave it the editor's flush toolbar and a separator |
 * | seven field entries | 148 each | the read-only dash and the lock beside the label, identical to the pixel in all seven |
 *
 * And one shape nobody had predicted, which is the sharpest illustration of
 * the mechanism: **an entry whose own baselines disagreed with each other.**
 * `HoldToConfirmButton`'s committed light image drew the button from x=100 to
 * x=841 and its committed *dark* image, written by the same run of the same
 * commit, drew it from x=93 to x=848. The page measures 107px in both themes
 * and stable over time, so the light capture was taken before the cell had
 * settled — and it froze there, because a picture half that cannot fail
 * cannot correct itself either. 9 of the 98 entries have their five shots
 * frozen at different commits for the same reason.
 *
 * So the bound, stated here so nobody measures it a third time:
 *
 * | | |
 * |---|---|
 * | the picture answers | *did the geometry move?* — overlap, spacing, a border that vanished, a layout that did not mirror, a cell that grew. All large, all things no text tuple describes well |
 * | the picture does **not** answer | *is every pixel right?* A dash, a fade, a hairline, a one-step colour on a small control are all under 1% of a full matrix, and each of them freezes its own baseline as described above |
 * | the text answers the second | which is what an earlier issue (`border-style`, `border-width`), an earlier issue (`opacity`, `cursor`) and an earlier issue (which elements contribute at all) were each for |
 *
 * Two answers were refused, and both on measurement rather than taste.
 * **Lowering the tolerance** trades the ability to see a 250px change for a
 * suite that fails on which machine ran it, and `testing` is explicit that a
 * gate people switch off is worse than no gate. **Screenshotting the cell
 * rather than the matrix** would make that same change 20% of its image, and
 * would also multiply 490 committed images by the catalogue's 451 declared
 * states — an earlier issue refused per-cell round trips on cost, and this refuses per-cell
 * *images* on the objection at the top of this file, which is about approval
 * and not about runtime. A suite of several thousand pictures is one nobody
 * reads, and one nobody reads detects nothing.
 *
 * What is left is upkeep, and it is a real obligation rather than a caveat:
 * **a change the text half reports and the picture half does not must be
 * re-recorded with `--update-snapshots=all`**, because nothing else will move
 * those files. An earlier issue's own commit did that for all 490 rather than for the 112
 * it was opened about — the mechanism has no reason to stop at `read-only`,
 * and the measurement above is what it stopped at instead.
 *
 * Two runs of `=all`, not one. **49 of the 490 images are byte-different
 * between two runs of the same build**, almost all of them `mobile`, so a
 * `git status` after one re-record overstates what moved; the text half was
 * byte-identical across the same two runs, all 392 of them, which is the
 * pairing at the top of this file arriving as a fact about determinism.
 *
 * ## What this gate owes a variant combination
 *
 * An entry renders one grid per combination of its `variants` — 340 grids
 * across 94 entries, thirty of the entries with more than two. The two halves
 * of this file answer that differently, on purpose:
 *
 * | half | combinations | why |
 * |---|---|---|
 * | the style snapshot | **all of them** | text, so breadth is free to read |
 * | the screenshot | **one**, the last | 340 × 5 is 1,700 images nobody reads |
 *
 * The screenshot's bound is the whole of `testing`'s objection to snapshots
 * arriving as arithmetic: the cost of a pixel baseline is not the run, it is
 * the approval, and a suite nobody reads detects nothing. So breadth goes to
 * the half that can carry it, and the narrow half **says** it is narrow — the
 * coverage test below prints the count every run, because a gate that bounds
 * its own coverage silently is the one answer an earlier issue ruled out.
 *
 * That breadth was worth nothing to a quarter of the catalogue until then.
 * A combination that differs from another *only* in colour, and only in an
 * element the style snapshot did not look at, was checked by neither half —
 * and `Badge`'s twenty-four were exactly that: **21 entries holding 171 of
 * the 340 combinations produced a zero-byte text file**, so the pairing above
 * was one artefact for all of them. Which elements a cell contributes is
 * therefore a decision in its own right, and it is written out over
 * `styleSnapshot` below.
 *
 * ## Updating a baseline
 *
 *   npm run e2e:visual -- --update-snapshots
 *
 * Deliberate, and reviewable: the text snapshot changes in the same commit, so
 * the merge request carries a diff a person can read next to every image they
 * are being asked to accept.
 */

interface CatalogEntry {
  name: string;
  variants: Record<string, string[]>;
  /** The earlier declaration: which states live behind the trigger, and how it opens. */
  overlay?: SurfaceGesture & {
    states?: string[];
    variantBorne?: string;
    only?: Record<string, string[]>;
  };
}

const ENTRIES: CatalogEntry[] = JSON.parse(readFileSync("public/catalog.json", "utf8")).entries;

/** How many grids an entry renders. One, when it declares no variants. */
const combinationCount = (entry: CatalogEntry) =>
  Object.values(entry.variants ?? {}).reduce((n, values) => n * values.length, 1);

interface Shot {
  id: string;
  width: number;
  height: number;
  theme: "light" | "dark";
  direction: "ltr" | "rtl";
  /**
   * Whether this combination is *photographed*, as opposed to merely read.
   *
   * Every shot is still prepared and still contributes a computed-style
   * snapshot; this is the picture half alone.
   */
  picture: boolean;
}

/**
 * The first of `SHOTS`, by name, because the tests below that need one
 * configuration rather than all five take this one — and so does the surface
 * pass, which needs the first desktop shot.
 */
const DESKTOP_LIGHT_LTR: Shot = {
  id: "desktop-light-ltr",
  width: 1280,
  height: 900,
  theme: "light",
  direction: "ltr",
  picture: true,
};

/**
 * Five combinations per entry, and **three** of them photographed.
 *
 * Direction is what changes layout and theme is what changes colour. That
 * sentence has been in this file since then and it is right — which is exactly
 * why the two dark pictures were removed in an earlier issue: they vary from the two light
 * ones on the one axis the *text* half records exhaustively. `X-desktop-dark-ltr`
 * had the same geometry as `X-desktop-light-ltr` element for element, and its
 * colours are in `X-desktop-dark-ltr.txt` already, eight columns per element
 * on the earlier rule.
 *
 * The numbers are the argument, measured across the whole history rather than
 * across this file:
 *
 *     png baselines   1,646 blobs   59.4 MB packed   85% of the repository
 *     txt baselines   1,424 blobs    0.7 MB packed
 *     everything else               10.2 MB packed   all source, all history
 *
 * — and one commit, `c197c37`, was 467 images and 18.0 MB of that, more than a
 * quarter of the repository's whole history. The text half costs 1.2% of the
 * picture half and is the one that caught every defect on the branch that
 * produced those figures: two of three deliberate changes moved **zero**
 * images.
 *
 * **What this gives up, said out loud.** A picture catches what the eight style
 * columns do not record — how a shadow or a gradient rasterises, and an image
 * asset. In dark, those now stand on the light picture plus the dark colour
 * values. That is the trade; it is not a free saving.
 *
 * **Mobile is not in that category and keeps its picture.** `styleSnapshot`
 * runs only where `width === 1280`, so the mobile shot is the one combination
 * with no text half at all — it is the sole evidence of everything it covers,
 * and `responsive` is explicit that below `lg` the panel reshapes rather than
 * scales.
 *
 * Not multiplied by locale: `fa` at the same direction re-photographs the same
 * geometry with different glyphs, which is a font test rather than a layout
 * one.
 */
const SHOTS: Shot[] = [
  DESKTOP_LIGHT_LTR,
  {
    id: "desktop-dark-ltr",
    width: 1280,
    height: 900,
    theme: "dark",
    direction: "ltr",
    picture: false,
  },
  {
    id: "desktop-light-rtl",
    width: 1280,
    height: 900,
    theme: "light",
    direction: "rtl",
    picture: true,
  },
  {
    id: "desktop-dark-rtl",
    width: 1280,
    height: 900,
    theme: "dark",
    direction: "rtl",
    picture: false,
  },
  {
    id: "mobile-light-ltr",
    width: 375,
    height: 812,
    theme: "light",
    direction: "ltr",
    picture: true,
  },
];

/**
 * What this suite covers, said out loud on every run.
 *
 * Two numbers rather than one, because the two halves cover different amounts
 * and a single figure would have to be the smaller of them — which is how a
 * gate ends up describing itself as narrower than it is, and then nobody
 * bothers reading the wide half.
 */
test("this suite says how much of the catalogue it photographs", () => {
  const combinations = ENTRIES.reduce((n, entry) => n + combinationCount(entry), 0);
  const desktop = SHOTS.filter((shot) => shot.width === 1280).length;
  const photographed = SHOTS.filter((shot) => shot.picture).length;

  expect(ENTRIES.length).toBeGreaterThan(80);
  expect(combinations).toBeGreaterThanOrEqual(ENTRIES.length);

  // An earlier issue removed two pictures, and the thing that makes that safe rather than
  // merely cheaper is that every unphotographed shot is still *read*. A shot
  // that is neither would be a combination this suite has stopped covering
  // while still listing it, which is the earlier zero-byte file in a new shape.
  for (const shot of SHOTS) {
    expect(shot.picture || shot.width === 1280, `${shot.id} is neither photographed nor read`).toBe(
      true,
    );
  }
  expect(SHOTS.filter((shot) => shot.picture).length).toBeGreaterThan(0);

  // The third number, since then. Stated for the same reason as the second:
  // this suite bounds what it photographs and what it opens, and a gate that
  // bounds its own coverage silently is the answer an earlier issue ruled out.
  const overlays = ENTRIES.filter((entry) => entry.overlay);
  const gestures = overlays.reduce(
    (n, entry) =>
      n +
      (entry.overlay?.states?.length ?? 0) +
      (entry.overlay?.variantBorne ? combinationCount(entry) : 0),
    0,
  );

  expect(overlays.length).toBeGreaterThan(10);
  expect(gestures).toBeGreaterThanOrEqual(overlays.length);

  console.log(
    `visual: ${ENTRIES.length} entries, ${combinations} variant combinations.\n` +
      `  computed styles: ${combinations}/${combinations} combinations × ${desktop} ` +
      `theme/direction pairs.\n` +
      `  screenshots: ${ENTRIES.length}/${combinations} combinations × ${photographed} of ` +
      `${SHOTS.length} viewports — the two dark desktop ones are read and not ` +
      `photographed, because their geometry is the light pair's and their ` +
      `colour is in the styles above. One grid per entry, the last one it declares. The other ` +
      `${combinations - ENTRIES.length} are covered by the styles above and by ` +
      `e2e/catalogue.spec.ts, which measures every one of them.\n` +
      `  surfaces: ${gestures} gestures over ${overlays.length} entries that declare one — ` +
      `each declared state in the last grid, and a variant-borne state in every grid — ` +
      `read in ${desktop} theme/direction pairs each, styles only. No screenshot ` +
      `opens anything: a portalled popper's side is a function of scroll position, ` +
      `which is the baseline this was about.`,
  );
});

/**
 * The instant every capture happens at — and half a pin, which is the part
 * this comment used to have wrong.
 *
 * `page.clock.setFixedTime` replaces `Date` **in the browser**. The pages
 * being photographed are rendered by Next on the server first, with the real
 * clock, so a component that reads the clock during render produced one string
 * in the HTML and a different one on hydration. The baseline held still
 * anyway — because React threw the server's tree away and re-rendered — and
 * `/catalog/AuditTimeline` and `/catalog/DashboardGrid` logged *"Hydration
 * failed because the server rendered text didn't match the client"* on every
 * run of this suite for it. The two were 2 of 111 entries, measured; this was
 * the only suite that pins a clock, and until the `consoleErrors` fixture
 * below was declared, the only one that was not listening.
 *
 * What holds those cells still now is `CATALOG_NOW` in `src/catalog/fixtures`,
 * handed to the cell's subtree through `ClockProvider`, which the server has
 * too. The paragraph that used to be here argued the opposite — freezing an
 * instant into the fixtures "would make the catalogue lie about what the
 * component does" — and the trade is real but the other way round: the page a
 * reader opens and the image committed beside it now say the same thing, where
 * before the image showed a reading no visitor to that page has ever seen.
 *
 * Kept, and no longer load-bearing for those three. It is what makes the
 * *next* cell that reads a clock fail loudly instead of drifting: the pin
 * creates the disagreement, the console fixture reports it.
 */
const FIXED_TIME = new Date("2026-08-31T12:00:00.000Z");

/** Everything that would make two runs of the same build differ. */
const PINNED_CSS = `
  *, *::before, *::after {
    animation: none !important;
    transition: none !important;
    caret-color: transparent !important;
  }
  /* The scrollbar is drawn by the platform and differs between machines. */
  *::-webkit-scrollbar { display: none !important; }

  /*
    A stream has no settled state to photograph.

    LogTail's catalogue cell emits a line every 400ms and never stops, so how
    many lines are on screen is decided by when the shutter opened. Playwright
    retries a screenshot until two consecutive captures agree, and two never
    do — it failed on *every* loaded run rather than occasionally.

    Hidden the way the iframe above is, and for the same reason: visibility
    keeps the box, so the frame, the header, the search field and the height
    the lines occupy are all still compared. What stops being compared is the
    one thing that differs every run anyway.

    Selected by role rather than by a test-only class, because the component
    already carries it — that is what a streaming region is.

    (No backticks in this comment. It lives inside a template literal, and a
    stray one ends the string three sections early. That has happened here.)
  */
  [role="log"] > * { visibility: hidden !important; }

  /*
    A third party's page is not a fact about this panel.

    The suite blocks off-origin requests, so a third-party frame renders
    whatever the browser puts in a frame whose request was refused — and
    whether that lands before or after paint varied by run: **18% of the image
    differed** between two runs of the same build. Hidden rather than skipped,
    so the frame's box, aspect ratio and position are still checked, which is
    what the component actually contributes.
  */
  iframe { visibility: hidden !important; }
`;

/**
 * The panel's own chrome, taken out of the picture.
 *
 * A locator screenshot captures whatever is *painted over* the element, and
 * the shell paints two things over it. Measured at 375x812 across all 119
 * entries, after the same `scrollIntoViewIfNeeded` the shot performs:
 *
 *     83 entries carry shell chrome on the shot, and 82 carry both of them
 *     nav    `BottomNav`, position: fixed    59px on 72 of them
 *     header `AppHeader`, position: sticky   69px on 71 of them
 *
 * So up to 128px of navigation on a photograph of a component, and for a short
 * matrix that is most of it — `InlineRefresh`'s section is 294px tall and 59 of
 * them are the bottom bar. An earlier issue was opened about the nav alone; the header is
 * the half nobody had looked for, and it is the larger of the two.
 *
 * It has already cost a real signal. `c7083f6` changed `Hint`'s glyph and its
 * own subject line records that the picture half did not notice: the only shot
 * that would have shown it is the mobile one, and the nav was on top of it.
 *
 * **Hidden rather than padded away or scrolled around**, and the two rejected
 * answers are worth writing down because one of them is already in the tree:
 *
 * - `(admin)/layout.tsx:78` **already** pads for the bar —
 *   `pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pb-6` — and it does not
 *   help, because the suite photographs a section in the middle of a page.
 *   Padding protects the end of the document, not an element scrolled to.
 * - Scrolling the section to a stated offset does not help either: Playwright
 *   captures a locator taller than the viewport by going beyond it, and a
 *   fixed or stuck element is painted once wherever it was. Position is not
 *   what decides whether the nav is in the frame.
 *
 * `visibility`, not `display`: the header is `sticky` and therefore *in flow*,
 * so removing its box would reflow the document and move every offset on the
 * page — which is the failure this is fixing, rebuilt one layer down.
 *
 * And the test is on `position` rather than on a selector or a test-only
 * attribute, with two exemptions that are the whole point. **Anything inside
 * `#layer-root` is left alone**: every overlay in this panel portals there, so
 * that one line separates the shell's chrome from a component's own surface,
 * which an earlier issue is about to start photographing on purpose. **And anything inside
 * the matrix being photographed is left alone**, which the first draft was not
 * — `TableScroll` pins its identifying column with `position: sticky` and a
 * table header row is stuck the same way, so `Table` and `DataTable` came back
 * with a style snapshot short of the pinned column. Sticky is not a property of
 * shells; it is a property of things that stay put while something scrolls, and
 * a component is entitled to use it.
 */
async function hideShellChrome(page: Page): Promise<number> {
  return page.evaluate((layerRootId) => {
    let hidden = 0;
    for (const element of document.querySelectorAll<HTMLElement>("body *")) {
      if (element.closest(`#${layerRootId}`)) continue;
      if (element.closest("[data-catalog-variant]")) continue;
      const { position } = getComputedStyle(element);
      if (position !== "fixed" && position !== "sticky") continue;
      element.style.setProperty("visibility", "hidden", "important");
      hidden += 1;
    }
    return hidden;
  }, PORTAL_ROOT_ID);
}

async function prepare(page: Page, shot: Shot) {
  await page.setViewportSize({ width: shot.width, height: shot.height });
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: shot.theme });
  await page.evaluate(({ theme, direction }) => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    for (const frame of document.querySelectorAll("figure > div")) {
      frame.setAttribute("dir", direction);
    }
  }, shot);
  await addTestStyle(page, PINNED_CSS);
  // Counted, because a sweep that silently matches nothing is how a gate goes
  // green covering nothing at all. There are at least two on every page of
  // this shell — the sticky header and the fixed bottom bar, which is in the
  // DOM at every width and merely `lg:hidden` — so zero means the selector
  // stopped reaching rather than that the chrome went away.
  const chrome = await hideShellChrome(page);
  expect(chrome, "no fixed or sticky shell chrome found to hide").toBeGreaterThan(0);
  // Fonts settle before anything is measured — a fallback face captured once
  // and the real face captured next time is a diff about nothing — and so does
  // everything else still arriving. `RichTextField`'s read-only preview is a
  // `dynamic(..., { ssr: false })` chunk, so the link it renders is simply not
  // in the DOM yet on a slow run: the style snapshot came out a row short, and
  // `--update-snapshots` wrote the absence down as the expectation.
  await settle(page);
}

/**
 * What each cell is made of, as text.
 *
 * Deliberately a small set of properties. Recording every computed style would
 * produce a diff nobody reads for the second time — which is the thing being
 * designed against — so this is what a token change actually moves.
 *
 * ## Which properties (an earlier issue, the border's other two thirds in an earlier issue, and the
 * two a fade is made of in an earlier issue)
 *
 * Colour, background, the border — its colour, its style, its width — the
 * type scale, spacing and radius, and then `opacity` and `cursor`. Style and
 * width arrived together in an earlier issue,
 * after an earlier issue made a border *style* load-bearing: `READ_ONLY_SURFACE` is
 * `bg-surface-sunken` plus `border-dashed`, the fill half vanishes wherever
 * `--app-surface-sunken` matches the background behind it, and forced-colors
 * mode keeps a border style where it replaces a background and an opacity
 * both — yet deleting the dash changed nothing in 388 committed baselines,
 * because the tuple recorded a border's colour alone.
 *
 * Width is the removal field rather than a companion: the preflight sets
 * `border: 0 solid` on every element, so a border removed entirely computes
 * as `1px → 0px` with the style reading `solid` throughout — a change
 * `border-style` cannot see. And `paints()` below requires width *and*
 * colour, so a control or a cell root that loses its border keeps its line,
 * which until then stayed identical wherever the colour matched.
 *
 * `outline-style` and `outline-color` are deliberately not here. The suite
 * never focuses anything, so both would hold their resting value on every
 * element in the catalogue — a column that cannot vary records nothing, and
 * widens every line to do it. The same two fields also went into the `paint`
 * tuple in `e2e/catalogue.spec.ts`, which cites this rule as its authority
 * and had copied its blindness.
 *
 * **`opacity` and `cursor` are the two halves of a disabled control**, and
 * The fade is the first of these four properties that arrived with a shipped
 * defect attached rather than as a gap somebody reasoned to. `slider.tsx`
 * faded its disabled state with `disabled:opacity-50` on a Radix thumb, which
 * is a `<span>`: `:disabled` matches form elements, so the rule emitted CSS
 * that could never apply, the `disabled` cell was painted byte-for-byte as
 * its `default` cell, and **both halves of this file reported a pass** — the
 * nine-field tuple because opacity was not in it, and the image because a
 * 224×6 track and a 16px knob are three orders of magnitude under
 * `maxDiffPixelRatio: 0.01`. `disabled:opacity-50` and its `-40` and `-30`
 * siblings appear on 23 components in `src/components/ui/`, and deleting any
 * one of them was a green build.
 *
 * Both were measured against this file's own test — *a column that cannot
 * vary records nothing* — over all 98 entries, light/ltr, before either was
 * added:
 *
 * | | distinct values | lines carrying a non-resting value | lines it splits that the eleven-field tuple collapsed |
 * |---|---|---|---|
 * | `opacity` | 7 — `1`, `0.6`, `0.55`, `0.5`, `0.45`, `0.4`, `0` | 380 | 57, over 7 entries |
 * | `cursor` | 5 — `auto`, `pointer`, `default`, `not-allowed`, `text` | 348 at `not-allowed` | 87, over 9 entries |
 *
 * `cursor` is in on that evidence rather than because it was nearby, which is
 * what an earlier issue asked for and what the earlier habit of dropping a rule on evidence
 * cuts both ways about. It is also load-bearing here in a way no other column
 * is: `globals.css` promises every enabled button `cursor: pointer` and
 * `switch.tsx` spends `aria-readonly:cursor-default` deliberately, so a
 * control that will refuse a click while still promising one is the exact
 * defect that treatment exists to prevent.
 *
 * ## Which elements, and why it is not a longer list of tags
 *
 * The first version of this asked for the elements a person *interacts with*:
 * `button, input, select, textarea, a` and three roles. That is a fine
 * question about a form and the wrong one about a `Badge`, and it showed:
 * **21 of the 94 entries produced a zero-byte file**, and those 21 hold
 * **171 of the catalogue's 340 variant combinations** between them. `Badge`'s
 * twenty-four differ only in colour and size, which is precisely what this
 * half exists to record, and not one of them was recorded. The pairing this
 * file is built on had quietly become one artefact for a quarter of the
 * catalogue.
 *
 * The fix is a rule about what an element *is*, not a longer list of what it
 * is called — a longer list only moves the next hole somewhere else. An
 * element earns a line when it makes a decision the token layer can move:
 *
 * | clause | what earns a line | why |
 * |---|---|---|
 * | **it paints** | a background that is not transparent, or a border with width and colour | this is where `--color-surface`, `--color-border` and every status tone land |
 * | **it rewrites the text** | `color`, `font-size` or `font-weight` differing from its parent's | `NumberValue` is nothing but text: it paints nothing at all, and without this clause its file records the box around it and says nothing about the component |
 * | **it is a control** | the selector above, painting or not | a control is where `:disabled` and `:focus-visible` land, and keeping it unconditional means every line the committed baselines already had is still there. A migration whose diff is additions only is one somebody can actually read |
 * | **it fades** | `opacity` other than 1, painting or not | `opacity` composites rather than inheriting, so a faded ancestor leaves every descendant reporting `1`. An element whose only decision is a fade is invisible to all three clauses above *and* to every line they produce |
 * | **it is the cell's own root** | always | so a cell can never be empty. `Spinner` is why this clause exists rather than being belt-and-braces: it is one element that paints nothing and inherits everything, and the two clauses above leave it with no line |
 *
 * **The fade clause is the half of an earlier issue the issue could not have known it
 * needed**, and finding it is the argument for measuring a rule before
 * writing it. That issue asks for `opacity` as a column, on the reasoning
 * that the fade is the single signal saying a control is disabled and neither
 * half of this gate can see it. Both true. But the column alone does not make
 * the case it was opened for fail, because the element the fade sits on is
 * one this rule refuses. Measured on `/catalog/Slider`, the `disabled` cell:
 *
 * ```
 * <div class="w-56">               opacity=1    <- the cell's root
 *   <span data-disabled>           opacity=0.5  <- SliderPrimitive.Root, where an earlier issue put the fade
 *     <span data-disabled>         opacity=1    <- the track, bg-surface-raised
 *       <span data-disabled>       opacity=1    <- the range, bg-primary
 *     <span>                       opacity=1
 *       <span role="slider">       opacity=1    <- the thumb, which paints
 * ```
 *
 * `SliderPrimitive.Root` paints nothing (`rgba(0, 0, 0, 0)`, `border-width:
 * 0px`), rewrites no text, is not in the control selector — `role="slider"`
 * is not one of the three roles, and this is not the thumb anyway — and is
 * not the cell's root, which is the `<div>` above it. So it earned no line,
 * and every element that *did* reported `opacity: 1` while rendering at half.
 * All thirteen recorded lines of `/catalog/Slider` read `1`. Adding the
 * column and re-recording would have produced 392 baselines in which the
 * defect this issue exists for still does not appear.
 *
 * Measured across all 98 entries: **435 visible elements are at an opacity
 * other than 1 and were recorded by none of the four clauses above** — 128 in
 * `HoldToConfirmButton`, 112 in `ToggleGroup`, 64 in `Button`, 48 in
 * `StatusReadout`, 30 in `CopyButton`, 24 in `ChartCanvas`, 18 in
 * `DataTable`, 5 in `LogTail`, 3 in `Spinner`, 2 in `InlineRefresh`, and the
 * one in `Slider`. They collapse to **237 distinct new lines**, about 3% on
 * top of 8,144 — the same order as an earlier issue's own additions.
 *
 * The clause is `opacity !== 1` rather than *strictly between 0 and 1*. 395
 * of the 435 sit at exactly `0` — `Button`'s label under its spinner,
 * `ToggleGroup`'s check marks — and carving them out to save 40 lines would
 * put a hole at exactly zero, which is an earlier issue's own lesson about longer lists
 * of exceptions arriving one clause later.
 *
 * **A `cursor` clause was measured beside it and refused.** *Its cursor
 * differs from its parent's* would add 879 elements, and **806 of them are
 * `<label>` at `default` under a parent at `auto`** — the user-agent
 * stylesheet, not a decision anybody in this repo made (`PermissionMatrix`
 * 756, `TaxonomyField` 36, `RadioField` 14). What remains is `DataTable`'s
 * `col-resize` ×36, `ChartCanvas`'s `move` and `pointer` ×36, and `Slider`'s
 * one — which the fade clause already picks up, since it is the same element.
 * A clause whose yield is 92% browser default is the `outline-*` argument
 * arriving one level up. `cursor` is a column here and nothing more.
 *
 * What is deliberately *not* recorded is the element that only positions its
 * children. Every value on such an element is its parent's, so its line can
 * only ever repeat what the parent's line already said — 43 % of the elements
 * in the catalogue's cells are that, and they are the reason "record
 * everything" and "record what decides something" are different rules rather
 * than the same rule with different arithmetic.
 *
 * **The frame is not part of the cell.** `PreviewFrame` draws a bordered box
 * with padding and a caption above it, identically in every cell of every
 * entry, so the walk starts inside it. Including it added one line per cell —
 * about three thousand of them — that named the catalogue rather than any
 * component, and for `NumberValue` that line was the *only* thing the rule
 * above would have found.
 *
 * Measured over all 94 entries before choosing, because the two candidates
 * the issue named both fail on their own: the cell's root alone gives
 * `Progress` 252 lines of the same transparent wrapper and never reaches the
 * bar, and naming the presentational roles leaves 76 entries at zero.
 *
 * | rule | lines | entries left empty |
 * |---|---|---|
 * | controls only (before) | 1,270 | **21** |
 * | the cell's root only | 1,484 | 0, and `Progress` learns nothing |
 * | presentational roles only | 569 | **76** |
 * | paints only | 2,449 | 5 |
 * | rewrites only | 3,437 | 3 |
 * | **this rule** | **5,911** | **0** |
 * | every element | 14,049 | 0 |
 *
 * An earlier issue adds one row to that table rather than rewriting it: **paints,
 * rewrites, is a control, fades, or is the root** reaches 237 distinct lines
 * more than the four-clause rule did, and still leaves 43% of the catalogue's
 * elements — the ones that only position their children — unrecorded, for the
 * reason the paragraph above gives.
 */
async function readStyles(
  page: Page,
  surface?: { label: string; layerRoot: string },
): Promise<string> {
  return page.evaluate((surface) => {
    const CONTROLS =
      "button, input, select, textarea, a, [role='option'], [role='tab'], [role='treeitem']";

    const transparent = (value: string) => value === "rgba(0, 0, 0, 0)" || value === "transparent";

    /** A background of its own, or a border that is actually drawn. */
    const paints = (style: CSSStyleDeclaration) =>
      !transparent(style.backgroundColor) ||
      (["top", "right", "bottom", "left"] as const).some(
        (side) =>
          Number.parseFloat(style.getPropertyValue(`border-${side}-width`)) > 0 &&
          !transparent(style.getPropertyValue(`border-${side}-color`)),
      );

    /** Text this element decided rather than inherited. */
    const rewritesText = (style: CSSStyleDeclaration, parent: CSSStyleDeclaration) =>
      style.color !== parent.color ||
      style.fontSize !== parent.fontSize ||
      style.fontWeight !== parent.fontWeight;

    /**
     * It is compositing everything under it, and no other clause can tell.
     *
     * `opacity` does not inherit — it composites — so a faded ancestor leaves
     * every descendant reporting `opacity: 1`. An element whose only decision
     * is a fade is therefore invisible to the three clauses above *and* to
     * every line they do produce. See the fourth row of the table overhead.
     */
    const fades = (style: CSSStyleDeclaration) => style.opacity !== "1";

    /**
     * What identifies an icon, which is none of the thirteen columns.
     *
     * A component's icon was replaced with a completely different one — a
     * filled 16-viewBox glyph for lucide's stroked 24 — and **both halves of
     * this suite reported a pass**. The picture missed it at 62 and 103 pixels
     * against a `maxDiffPixelRatio` of 0.01, and the styles missed it because
     * an `<svg>` with `fill: none` on `currentColor` neither paints nor
     * rewrites text and so earns no line at all. Worse, a change under the
     * tolerance never rewrites its baseline either, so the committed images go
     * on showing a glyph the base no longer draws.
     *
     * An earlier issue refused "or is an `<svg>`" and was right on its own terms: a line
     * per icon whose only varying column is `color` repeats what the parent
     * already said. That objection is about the *columns*, and it dissolves
     * once the line carries the one thing no other line does — **geometry**.
     *
     * Measured across all 116 entries before writing this, the way an earlier issue
     * measured its five candidates: **1,146 of 2,460 cells (46.6%) contain an
     * `<svg>`**, 3,301 elements in all, and they reduce to **134 distinct
     * geometries**. That is the test an earlier issue applied to a proposed `direction`
     * column and failed — there the value would have been the page's own on
     * nearly every one of 48,292 lines, a column that can only repeat its
     * parent. Here it varies, and it varies on exactly the axis nothing else
     * reads.
     *
     * Recorded as viewBox, shape census and a hash rather than the raw path
     * data. The first two are what a person reading a diff needs — a swap
     * changes `0 0 24 24 · path*3` to `0 0 16 16 · path*1` and says so in
     * words — and the hash catches an edit too small to move either. The raw
     * `d` strings would add roughly a megabyte to a 3 MB baseline to say the
     * same thing less legibly.
     *
     * **Proved by introducing the violation**, which is what this repo asks of
     * a new check. `Hint`'s trigger was changed from lucide's
     * `CircleQuestionMark` to its `Info` — the near case rather than the easy
     * one: same 24 viewBox, same stroke weight, same `circle*1 path*2` census.
     * The screenshot moved **6 pixels of 143,184**, against a tolerance of
     * 1,432, so the picture assertion ran first and went green; the digest
     * moved `b927f573` to `493b9b5b` and the run went red on that one line.
     * Reverted, green again.
     */
    const GEOMETRY = "path,circle,rect,line,polyline,polygon,ellipse";
    const GEOMETRY_ATTRS = [
      "d",
      "cx",
      "cy",
      "r",
      "x",
      "y",
      "width",
      "height",
      "x1",
      "y1",
      "x2",
      "y2",
      "points",
      "rx",
      "ry",
    ];

    /** FNV-1a, because a browser has no synchronous hash and this needs none. */
    const digest = (input: string) => {
      let hash = 0x811c9dc5;
      for (let i = 0; i < input.length; i++) {
        hash ^= input.charCodeAt(i);
        hash = Math.imul(hash, 0x01000193) >>> 0;
      }
      return hash.toString(16).padStart(8, "0");
    };

    const iconGeometry = (root: Element) => {
      const svgs = [...root.querySelectorAll("svg")].filter((svg) => {
        const style = getComputedStyle(svg);
        return style.display !== "none" && style.visibility !== "hidden";
      });
      if (svgs.length === 0) return null;
      const summaries: string[] = [];
      const raw: string[] = [];
      for (const svg of svgs) {
        const shapes = [...svg.querySelectorAll(GEOMETRY)];
        const census = new Map<string, number>();
        for (const shape of shapes) {
          const tag = shape.tagName.toLowerCase();
          census.set(tag, (census.get(tag) ?? 0) + 1);
          raw.push(tag);
          for (const attr of GEOMETRY_ATTRS) {
            const value = shape.getAttribute(attr);
            if (value !== null) raw.push(`${attr}=${value}`);
          }
        }
        const box = svg.getAttribute("viewBox") ?? "(no viewBox)";
        raw.push(box);
        const counted = [...census]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([tag, n]) => `${tag}*${n}`)
          .join(" ");
        summaries.push(`${box} · ${counted || "(empty)"}`);
      }
      // Sorted, so the line does not depend on document order — two icons
      // swapping places is not a change in what is drawn.
      return `${summaries.sort().join(" / ")} · ${digest(raw.sort().join("|"))}`;
    };

    const decides = (element: Element) => {
      const style = getComputedStyle(element);
      // A hidden element has no decision to read, and this is also what keeps
      // the file stable: `PINNED_CSS` hides `LogTail`'s streaming lines and
      // the embedded frame precisely because what they contain differs
      // between two runs of the same build.
      if (style.display === "none" || style.visibility === "hidden") return false;
      const parent = element.parentElement;
      return (
        paints(style) || fades(style) || !parent || rewritesText(style, getComputedStyle(parent))
      );
    };

    const lines: string[] = [];

    /**
     * What to walk, and what to call it.
     *
     * Two callers since then. Without a `surface` this is the matrix, walked
     * per grid rather than per figure so a line says which combination it came
     * from — without that the snapshot records the union of every combination
     * and can name none of them, and two combinations whose styles happen to
     * agree collapse into one line that reads as one combination. The prefix is
     * dropped for an entry that declares no variants, which is fifty of them:
     * `default | button | …` there means what it always did.
     *
     * With one, it is the surface a gesture has just opened, wherever it
     * portalled to — and **only what the gesture added**: `markResidents` has
     * already marked everything that was in the layer root beforehand, which is
     * what keeps the toast viewport that is mounted for the life of the page
     * from being read as a toast.
     */
    const roots: { label: string; frame: Element }[] = [];

    if (surface) {
      const layer = document.querySelector(surface.layerRoot);
      for (const node of layer?.children ?? []) {
        if (node.hasAttribute("data-catalog-resident")) continue;
        roots.push({ label: surface.label, frame: node });
      }
      // A resident that has *gained* an unmarked descendant is a surface that
      // landed inside furniture rather than beside it — a toast in its
      // viewport, which is the only shape this has today and the one an earlier issue was
      // written about.
      for (const node of layer?.querySelectorAll("[data-catalog-resident]") ?? []) {
        for (const child of node.children) {
          if (child.hasAttribute("data-catalog-resident")) continue;
          roots.push({ label: surface.label, frame: child });
        }
      }
    } else {
      for (const section of document.querySelectorAll("section[data-catalog-variant]")) {
        const variant = section.getAttribute("data-catalog-variant") ?? "";
        for (const figure of section.querySelectorAll("figure")) {
          const state = figure.querySelector("figcaption")?.textContent?.trim() ?? "(unlabelled)";
          const frame = figure.querySelector(":scope > div");
          if (frame) roots.push({ label: variant === "" ? state : `${variant} · ${state}`, frame });
        }
      }
    }

    for (const { label, frame } of roots) {
      // One line per cell that draws an icon, in the same `label | …`
      // shape so it sorts among that cell's element lines rather than into a
      // block of its own. Three fields rather than thirteen, which is what
      // makes it unmistakable for an element line at a glance and in a diff.
      // Sorting on the second field puts it after `figure`, `div` and
      // `button` and before `svg`, so five entries whose baseline used to end
      // on one of the former gained a trailing newline when this landed —
      // twenty lines git renders as deletions and no measurement lost.
      const geometry = iconGeometry(frame);
      if (geometry !== null) lines.push([label, "icon-geometry", geometry].join(" | "));

      const targets = new Set<Element>();
      for (const element of frame.querySelectorAll("*")) if (decides(element)) targets.add(element);
      for (const element of frame.querySelectorAll(CONTROLS)) targets.add(element);
      for (const element of frame.children) targets.add(element);

      for (const element of targets) {
        const style = getComputedStyle(element);
        lines.push(
          [
            label,
            element.tagName.toLowerCase(),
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
          ].join(" | "),
        );
      }
    }
    // Sorted and de-duplicated: a cell that renders three identical buttons
    // should not produce three identical lines, and DOM order is not stable
    // enough to be a signal on its own.
    return [...new Set(lines)].sort().join("\n");
  }, surface);
}

/**
 * The four desktop configurations, which is where the styles are recorded.
 *
 * Named once because the surface pass below reads them without re-entering the
 * shot loop: a gesture is about four seconds and there are 47 of them, so a
 * surface is opened **once** and read in all four rather than opened four
 * times. Theme and direction are applied by `prepare` without a reload, and no
 * surface in this base closes because `.dark` was toggled.
 */
const DESKTOP_SHOTS = SHOTS.filter((shot) => shot.width === 1280);

/**
 * The matrix's lines and its surfaces' lines, as one sorted file.
 *
 * A surface's lines carry a `(open)` in their label, so they sort into the
 * cell's own block rather than into a section of their own — the same argument
 * `icon-geometry` made for its three-field line.
 */
const merge = (cells: string, surfaces: string[] | undefined): string =>
  [...new Set([cells, ...(surfaces ?? [])].filter(Boolean).join("\n").split("\n"))]
    .filter(Boolean)
    .sort()
    .join("\n");

/**
 * What is behind the trigger, recorded.
 *
 * This suite performed **no gestures at all**, so for twenty-one entries
 * it snapshotted a closed button and filed it under the component behind it.
 * `CommandPalette`'s entire text baseline was four identical trigger lines
 * under four state headings; `Toast`'s was four identical ones under four
 * tones. The dialog, the menu, the popper and the palette's own list and
 * footer — the parts these components *are* — had never been recorded by the
 * suite whose job is recording what a component looks like.
 *
 * It was found by adopting `Kbd` in the palette footer: three borderless
 * spans became bordered monospaced key boxes, and `npm run e2e:visual` passed
 * with no baseline modified.
 *
 * **The style half only, and that is the decision rather than a first
 * instalment.** The issue put the picture half up for debate and three things
 * in this branch settle it. A portalled popper flips side by scroll position,
 * which is what made an earlier issue refuse opening surfaces on the page, and a picture
 * that is a function of scroll position is the earlier frozen baseline again. It
 * would add about a hundred images to a set nobody reads twice, which is
 * `testing`'s standing objection and the reason the screenshot half is bounded
 * to one grid. And it would not work: an earlier issue removed up to 128px of navigation
 * bar from 83 photographs in this same branch and the picture half registered
 * six of them. A hundred images that cannot see a change are not coverage.
 *
 * The thing that found the defect — a border, a padding and a font on three
 * `<kbd>` boxes — is a computed style, and this is the half that reads those.
 *
 * ## What it is bounded to, said here because the coverage test says it too
 *
 * `overlay.states` is opened in the **last grid**, which is the grid the
 * screenshot half already photographs, and `overlay.variantBorne` in **every**
 * grid, because a variant-borne surface is one whose *only* difference between
 * combinations is inside the surface — that is what an earlier issue named it for, and
 * `Toast`'s four tones are four colours behind one identical trigger. 35 + 12
 * gestures.
 */
async function recordSurfaces(
  page: Page,
  entry: CatalogEntry,
  into: Map<string, string[]>,
): Promise<void> {
  const gesture = entry.overlay;
  if (!gesture) return;
  const behind = gesture.states ?? [];
  const borne = gesture.variantBorne;
  if (behind.length === 0 && !borne) return;

  // Read off the page rather than composed from the declaration: the order and
  // the spelling of a grid's variant string belong to `CatalogEntryView.tsx`, and a
  // second implementation of them here is a second thing to keep in step.
  const variants = await page
    .locator("section[data-catalog-variant]")
    .evaluateAll((sections) =>
      sections.map((section) => section.getAttribute("data-catalog-variant") ?? ""),
    );
  // A combination the overlay does not cover has no surface to record —
  // `TimePicker`'s `mode=input` is typed where it stands and opens nothing.
  // It matters twice: the
  // `states` pass takes the **last** grid, which is exactly where an axis like
  // `["picker", "input"]` puts the surfaceless combination.
  const covered = variants.filter((variant) => coversCombination(gesture, variant));
  if (covered.length === 0) return;
  const targets = [
    ...behind.map((state) => ({ state, variant: covered[covered.length - 1] })),
    ...(borne ? covered.map((variant) => ({ state: borne, variant })) : []),
  ];

  // The budget grows with the work, on `catalogue.spec.ts`'s measurement: a
  // gesture is about four seconds, and four style reads on top of each. The
  // entries that declare no overlay never reach this line and keep the default.
  test.setTimeout((60_000 + targets.length * 10_000) * (process.env.CI ? 3 : 1));

  // Back to a desktop viewport before anything is opened.
  //
  // `SHOTS` ends with `mobile-light-ltr`, so without this the gestures happen
  // at 375px and the four reads then resize the page underneath whatever they
  // opened — which is not a hypothetical: `Select` and `HoverCard` both came
  // back with an empty surface until this line existed. Inside the loop the
  // four `prepare` calls share this width, so each is a theme and a direction
  // and not a resize.
  await prepare(page, DESKTOP_LIGHT_LTR);

  // Once before the first gesture, so `closeEverything` can tell an empty layer
  // root from one holding only its furniture; the gesture marks again each time.
  await markResidents(page);

  for (const { state, variant } of targets) {
    const section = page.locator(`section[data-catalog-variant="${variant}"]`).first();
    const cell = section.locator(`figure[data-catalog-state="${state}"]`).first();
    if ((await cell.count()) === 0) continue;

    await openSurfaceGesture(page, cell, gesture);

    for (const shot of DESKTOP_SHOTS) {
      await prepare(page, shot);
      const label = `${variant === "" ? state : `${variant} · ${state}`} (open)`;
      const lines = await styleSnapshot(page, entry.name, { label, layerRoot: LAYER_ROOT });
      // The earlier lesson, one gate over: an empty result matching an empty
      // expectation for ever is how twenty-one entries reported a pass on a
      // component nothing had looked at. A declared surface that records
      // nothing is a trigger that opened nothing, and that is a red build here
      // rather than a quietly shorter file.
      expect(
        lines,
        `${entry.name}: the ${label} surface recorded no computed styles — the trigger ` +
          `opened nothing, or it closed again before it was read.`,
      ).not.toBe("");
      into.set(shot.id, [...(into.get(shot.id) ?? []), lines]);
    }

    await closeEverything(page, gesture.open);
  }
}

/**
 * The one inline `display: none` in this catalogue that is furniture rather
 * than a component still arriving, and therefore the one thing the wait below
 * steps over.
 *
 * `@dnd-kit` renders a `#DndDescribedBy-N` per `useSortable` call — its
 * screen-reader instructions, hidden inline from the moment the lazy chunk
 * lands and never anything else. `/catalog/SortableList` holds **twelve** of
 * them, and **nothing on the page carries `aria-describedby`**: `sortable-
 * drag.tsx` gives the grip `listeners` and not `attributes` on purpose, so the
 * library's own reference is never applied and this is markup it insists on
 * regardless. It is not going to appear, so a snapshot taken beside it is not
 * short.
 *
 * One selector rather than a list, and **guarded** — the test below asserts it
 * still matches something, so if `@dnd-kit` renames the element the exemption
 * fails rather than quietly covering nothing. That is the earlier rule about a known
 * finding that has stopped being found, applied to a wait.
 */
const PERMANENTLY_HIDDEN = "[id^=DndDescribedBy-]";

/**
 * How long a cell gets to finish mounting before that is a failure rather than
 * a wait. `settle`'s own cap, for the same reason: a page still moving after
 * two seconds is a defect, not a slow machine.
 */
const MOUNT_CAP_MS = 2_000;

/**
 * Wait until nothing in the matrix is hidden by an inline style.
 *
 * **Two consecutive reads agreeing is a test for a value that is *settling*.
 * It is not a test for a subtree that has not *mounted*** — and the difference
 * is the whole of this bug. Measured on `/catalog/Slider`, polling every
 * animation frame from the moment the document commits:
 *
 *     +24ms   frame 1    display=none    inline style="display: none;"
 *     +296ms  frame 10   display=block   inline style=""
 *
 * Radix hides a slider thumb until a `ResizeObserver` has measured it, so for
 * roughly ten frames all thirty-six thumbs on that page carry an inline
 * `display: none`. `decides()` correctly skips a hidden element — that clause
 * is load-bearing, it is what stops `PINNED_CSS`'s hidden log lines from
 * varying between runs — so a read taken inside that window is short by one
 * line per cell, and **two such reads agree perfectly**. The loop returned a
 * snapshot of a page that was still arriving and nothing said so.
 *
 * It surfaced as the meta-test below reporting 24 lines *arriving* between its
 * two snapshots. Only that test compares two live reads, which is why this was
 * survivable: every other caller compares against a committed baseline that
 * does have the thumbs, so a short read there is a red build rather than a
 * quiet one.
 *
 * `settle()` does not cover it. Its `MutationObserver` would see the attribute
 * change — but it caps at two seconds, and under a full sweep a page can still
 * be arriving when the cap fires. Raising the cap was refused: ten reads of a
 * subtree that has not mounted still agree, and a longer wait is a slower suite
 * that is wrong less often rather than a correct one.
 *
 * **Inline styles only, and the matrix only.** A stylesheet rule that hides
 * something is a decision the page has already made — `PINNED_CSS` hides
 * `[role="log"]`'s lines deliberately — while an inline `display: none` on a
 * catalogue cell's own element is React mid-mount. `hideShellChrome` writes
 * inline `visibility: hidden`, and it skips everything inside
 * `[data-catalog-variant]`, so the two cannot collide. Surfaces are excluded
 * because a surface is only read *after* a gesture opened it, which is already
 * proof the component mounted and measured itself.
 */
async function awaitMounted(page: Page, name: string) {
  const deadline = Date.now() + MOUNT_CAP_MS;
  for (;;) {
    const hidden = await page.evaluate((exempt) => {
      for (const element of document.querySelectorAll("section[data-catalog-variant] *")) {
        if (!(element instanceof HTMLElement)) continue;
        if (element.matches(exempt)) continue;
        const { display, visibility } = element.style;
        if (display === "none" || visibility === "hidden") {
          return `${element.tagName.toLowerCase()}${element.getAttribute("role") ? `[role=${element.getAttribute("role")}]` : ""} style="${element.style.cssText}"`;
        }
      }
      return null;
    }, PERMANENTLY_HIDDEN);
    if (hidden === null) return;
    if (Date.now() > deadline) {
      throw new Error(
        `${name}: something in the matrix is still hidden by an inline style after ` +
          `${MOUNT_CAP_MS}ms — ${hidden}.\n\n` +
          `A cell that is still mounting reads short by the lines of whatever is ` +
          `hidden, and two reads taken inside that window agree with each other, so ` +
          `the snapshot would be written down as if the component had rendered. ` +
          `If this element is meant to stay hidden, hide it from a stylesheet — ` +
          `PINNED_CSS is where that belongs — rather than inline.`,
      );
    }
    await paint(page);
  }
}

/**
 * The same read, twice, until two agree — what `toHaveScreenshot` does for
 * pixels, done for the text.
 *
 * The rule above guarantees a cell contributes *something*. It does not
 * guarantee that something is the same on the next render, and a plausible
 * line baked into a 24,000-line baseline is worse than the zero-byte file it
 * replaced: a zero-byte file is visibly wrong and a plausible line is not.
 * Two have already been seen, and neither was reproducible on demand:
 *
 * - `LogTail`'s drop counter only exists while `dropped > 0`, and its
 *   `overflow` cell took four messages to get there — so the counter was in
 *   three of the four committed baselines and absent from the first. Fixed at
 *   the source instead, in the cell: one named `overflow` that has not
 *   overflowed for its first second and a half is also wrong for a reader.
 * - Radix's slider renders a `BubbleInput` on its first client render and
 *   removes it on the next, because its `thumb` state is null until a ref
 *   callback resolves. Caught once, on a branch that touches no component,
 *   and not reproduced in forty subsequent loads.
 *
 * `settle()` has already run; this is the belt to its braces, and it costs
 * one extra evaluate per capture on a quiet page — which is every capture with
 * no defect in it. Ten tries rather than an unbounded wait, because a page
 * whose computed styles never agree twice is a finding rather than something
 * to keep waiting for: it fails loudly and names the entry.
 */
async function styleSnapshot(
  page: Page,
  name: string,
  surface?: { label: string; layerRoot: string },
): Promise<string> {
  if (!surface) await awaitMounted(page, name);
  let previous = await readStyles(page, surface);
  for (let attempt = 0; attempt < 10; attempt++) {
    await paint(page);
    const next = await readStyles(page, surface);
    if (next === previous) return next;
    previous = next;
  }
  throw new Error(
    `${name}: computed styles never agreed twice in ten reads. Something in the cell is still ` +
      `changing after settle() — find it rather than baselining whichever frame won.`,
  );
}

/**
 * Every line with the border's style and width fields removed — the tuple as
 * it stood before then, reconstructed so the test below can assert what that
 * tuple could and could not see. De-duplicated and re-sorted the way
 * `readStyles` builds the real thing, because two lines a border field held
 * apart collapse back into one without it.
 */
const withoutBorderDecoration = (snapshot: string) =>
  [
    ...new Set(
      snapshot.split("\n").map((line) => {
        const fields = line.split(" | ");
        // label | tag | color | background | border-colour | [style | width]
        fields.splice(5, 2);
        return fields.join(" | ");
      }),
    ),
  ]
    .sort()
    .join("\n");

/**
 * The fixture an earlier issue asks for: the gate fails when a border changes style or
 * width and nothing else does.
 *
 * Both injections are defects this repo has already argued about, performed
 * on a live page. The first is that exactly — `READ_ONLY_SURFACE` losing
 * its dash — which until then changed nothing in any committed baseline. The
 * second is a control's border removed outright, which the preflight makes
 * invisible to `border-style` alone: `border: 0 solid` everywhere means
 * removal computes as width `1px → 0px` with the style reading `solid`
 * throughout.
 *
 * A moved snapshot string *is* the gate failing — `toMatchSnapshot` compares
 * exactly this text — so inequality proves the failure without committing a
 * defect as a baseline. The stripped comparison is the sharper half, in both
 * directions at once: fold the two new fields out of every line and the
 * before and after agree, which proves the injection moved nothing else the
 * tuple records *and* that the nine-field tuple this file had until then
 * reported both defects as no change at all.
 */
test("the style snapshot sees a border that changed only its style or width", async ({ page }) => {
  await page.clock.setFixedTime(FIXED_TIME);
  await page.goto("/catalog/TextField", { waitUntil: "domcontentloaded" });
  await prepare(page, DESKTOP_LIGHT_LTR);
  const before = await styleSnapshot(page, "TextField");
  expect(before).toContain("dashed");

  await addTestStyle(
    page,
    `figure[data-catalog-state="read-only"] input { border-style: solid !important; }`,
  );
  const dashless = await styleSnapshot(page, "TextField");
  expect(dashless).not.toBe(before);
  expect(dashless).not.toContain("dashed");

  await addTestStyle(
    page,
    `figure[data-catalog-state="default"] input { border-width: 0 !important; }`,
  );
  const borderless = await styleSnapshot(page, "TextField");
  expect(borderless).not.toBe(dashless);

  expect(withoutBorderDecoration(dashless)).toBe(withoutBorderDecoration(before));
  expect(withoutBorderDecoration(borderless)).toBe(withoutBorderDecoration(before));
});

/**
 * Every line with the trailing `opacity` and `cursor` fields removed — the
 * tuple as it stood before then. Built the way `withoutBorderDecoration` is,
 * and for the same reason: two lines the new fields held apart collapse back
 * into one without a de-duplication.
 *
 * It reconstructs the old *columns* and not the old *rule*. A line the fade
 * clause contributed has no counterpart to fold back into, because before
 * that clause the element carrying it earned no line at all — which is the whole of
 * that issue's second half, and the reason the test below asserts on the
 * vanished line itself rather than on a fold.
 */
const withoutFadeAndCursor = (snapshot: string) =>
  [
    ...new Set(
      snapshot.split("\n").map((line) => {
        const fields = line.split(" | ");
        return fields.slice(0, fields.length - 2).join(" | ");
      }),
    ),
  ]
    .sort()
    .join("\n");

test("the permanently-hidden exemption still covers something", async ({ page }) => {
  await page.clock.setFixedTime(FIXED_TIME);
  await page.goto("/catalog/SortableList", { waitUntil: "domcontentloaded" });
  await prepare(page, DESKTOP_LIGHT_LTR);

  // An exemption that has stopped matching is an exemption nobody will notice
  // is gone until the wait above starts failing on a page that is fine. Both
  // halves are asserted: it is there, and it is still the thing the exemption
  // claims — hidden inline, and hidden inline for good rather than for a
  // frame, which the wait itself has just spent up to two seconds proving.
  const exempt = page.locator(`section[data-catalog-variant] ${PERMANENTLY_HIDDEN}`);
  await expect(exempt.first()).toBeAttached();
  expect(await exempt.count()).toBeGreaterThan(0);

  const stillHidden = await exempt.evaluateAll((elements) =>
    elements.every((element) => (element as HTMLElement).style.display === "none"),
  );
  expect(stillHidden).toBe(true);
});

/**
 * Both directions, and deliberately rather than by luck.
 *
 * The flake it came from was a race between Radix's ~296ms measure delay and
 * the round-trip cost of two `page.evaluate` calls, which is not something to
 * reproduce by running the suite until it loses. So the window is *made* here
 * instead: an inline `display: none` on a real cell is exactly the state the
 * slider thumb is in for its first ten frames.
 */
test("a cell still hidden by an inline style is waited for, not snapshotted", async ({ page }) => {
  await page.clock.setFixedTime(FIXED_TIME);
  await page.goto("/catalog/Slider", { waitUntil: "domcontentloaded" });
  await prepare(page, DESKTOP_LIGHT_LTR);

  const thumbLine = (snapshot: string) =>
    snapshot.split("\n").filter((line) => line.includes(" | solid | 1px | ")).length;
  const complete = await styleSnapshot(page, "Slider");
  expect(thumbLine(complete)).toBeGreaterThan(0);

  // Put the page back into the state Radix leaves it in, then let it out again
  // on a timer the snapshot cannot see coming.
  await page.evaluate(() => {
    for (const thumb of document.querySelectorAll("section[data-catalog-variant] [role=slider]")) {
      (thumb as HTMLElement).style.display = "none";
    }
    window.setTimeout(() => {
      for (const thumb of document.querySelectorAll(
        "section[data-catalog-variant] [role=slider]",
      )) {
        (thumb as HTMLElement).style.removeProperty("display");
      }
    }, 500);
  });

  // Without the wait this returns the short read: two reads inside the window
  // agree with each other, which is the whole defect.
  const after = await styleSnapshot(page, "Slider");
  expect(after).toBe(complete);
});

test("a cell that never finishes mounting is a failure, not a short snapshot", async ({ page }) => {
  await page.clock.setFixedTime(FIXED_TIME);
  await page.goto("/catalog/Slider", { waitUntil: "domcontentloaded" });
  await prepare(page, DESKTOP_LIGHT_LTR);

  await page.evaluate(() => {
    const thumb = document.querySelector("section[data-catalog-variant] [role=slider]");
    (thumb as HTMLElement).style.display = "none";
  });

  // Named, and told where a deliberate hide belongs — the alternative is a
  // snapshot silently short by one line per cell, which is what the earlier
  // zero-byte files were in a different shape.
  await expect(styleSnapshot(page, "Slider")).rejects.toThrow(
    /still hidden by an inline style after 2000ms — span\[role=slider\]/,
  );
});

/**
 * The fixture an earlier issue asks for: the gate fails when a control does nothing but
 * fade, and again when it does nothing but change what it promises a pointer.
 *
 * This is the earlier defect performed on a live page — the `data-[disabled]` fade
 * deleted from `SliderPrimitive.Root` — and it is the one injection in this
 * file whose consequence is a **removed** line rather than a changed one.
 * That is not incidental. The element carries no background, no border and no
 * text of its own, so the only clause that reaches it is *it fades*; take the
 * fade away and the element stops qualifying, exactly as it did not qualify
 * before then. The assertion is therefore on the line's disappearance and on
 * what that line contains — a transparent background and a zero border prove
 * no other clause could have produced it — rather than on a fold, which
 * `withoutFadeAndCursor` cannot do here for the reason stated above it.
 *
 * The second injection is the other half of the disabled treatment, and it
 * *is* foldable: `cursor: pointer` on a disabled control changes the field
 * and nothing else, so stripping both trailing fields makes the before and
 * after agree — which proves the injection moved only what it claimed to, in
 * both directions at once.
 */
test("the style snapshot sees a control that only faded, and one that only lied about the pointer", async ({
  page,
}) => {
  await page.clock.setFixedTime(FIXED_TIME);
  await page.goto("/catalog/Slider", { waitUntil: "domcontentloaded" });
  await prepare(page, DESKTOP_LIGHT_LTR);

  const before = await styleSnapshot(page, "Slider");
  expect(before).toContain(" | 0.5 | not-allowed");

  await addTestStyle(
    page,
    `figure[data-catalog-state="disabled"] [data-disabled] { opacity: 1 !important; }`,
  );
  const unfaded = await styleSnapshot(page, "Slider");
  expect(unfaded).not.toBe(before);

  const lines = (snapshot: string) => new Set(snapshot.split("\n"));
  const gone = [...lines(before)].filter((line) => !lines(unfaded).has(line));
  const arrived = [...lines(unfaded)].filter((line) => !lines(before).has(line));

  // The entire visible consequence of the defect is one line **per grid**, and
  // it is a line no earlier version of this gate would have written down.
  //
  // Per grid rather than one outright: the count was `1` because `Slider`
  // declared no variants and drew one matrix, and an earlier issue gave it two axes — so a
  // literal here was a fixture about the gate that a change to its subject
  // could break, which is the same shape as the selector caps an earlier issue removed.
  // What is being asserted has not moved: the injection removes the disabled
  // root from the snapshot and adds nothing, in every combination on the page.
  const grids = await page.locator("section[data-catalog-variant]").count();
  expect(arrived).toEqual([]);
  expect(gone).toHaveLength(grids);
  for (const line of gone) {
    expect(line).toContain(" | 0.5 | not-allowed");
    expect(line).toContain(" | rgba(0, 0, 0, 0) | ");
    expect(line).toContain(" | 0px | ");
  }

  await addTestStyle(
    page,
    `figure[data-catalog-state="disabled"] [data-disabled] { cursor: pointer !important; }`,
  );
  const clickable = await styleSnapshot(page, "Slider");
  expect(clickable).not.toBe(unfaded);
  expect(clickable).not.toContain("not-allowed");
  expect(withoutFadeAndCursor(clickable)).toBe(withoutFadeAndCursor(unfaded));
});

for (const entry of ENTRIES) {
  // A Playwright fixture runs only for a test that names it, which is why this
  // suite had none: the console check has been available since then and two
  // specs declared it, neither of them this one. That mattered here more than
  // anywhere, because pinning a clock the *server* does not have is what makes
  // a component reading the clock during render disagree with its own HTML —
  // and two entries did, silently, from the day this file was written.
  test(`${entry.name} looks the way it did`, async ({ page, consoleErrors }) => {
    await page.clock.setFixedTime(FIXED_TIME);
    await page.goto(`/catalog/${entry.name}`, { waitUntil: "domcontentloaded" });

    // The last grid the entry declares, and one of however many it has. The
    // bound is stated in the coverage test above rather than left to be
    // inferred from a selector; `.last()` rather than `.first()` only because
    // that is what the committed baselines are of, and re-photographing 455 of
    // them to move the window by one grid would be churn with no signal in it.
    const matrix = page.locator("section[data-catalog-variant]").last();
    await expect(matrix).toBeVisible();

    /** Shot id → the matrix's own lines, and → the lines its surfaces added. */
    const cellStyles = new Map<string, string>();
    const surfaceStyles = new Map<string, string[]>();

    for (const shot of SHOTS) {
      await prepare(page, shot);

      // The dark pair is prepared and read, never photographed. The
      // picture would repeat the light one's geometry, and the colour it does
      // not repeat is what the style snapshot below records.
      if (shot.picture)
        await expect(matrix).toHaveScreenshot(`${entry.name}-${shot.id}.png`, {
          /**
           * A ratio for anti-aliasing, and a **cap** because a ratio scales the
           * wrong way.
           *
           * Font rasterisation differs between machines and a suite that fails on
           * that is a suite people switch off — that part of the original comment
           * still holds, and the ratio is still how it is absorbed, because
           * anti-aliasing scales with how much text is in the picture.
           *
           * What does *not* scale with the picture is a thing appearing or
           * disappearing in it, and a bare ratio excuses that in proportion to
           * the height of the grid. `DataTable`'s image is 2.28M pixels, so 1% of
           * it is **22,800** — and 59px of `BottomNav` across its width is
           * 20,237, which is why an earlier issue removed up to 128px of navigation from 83
           * photographs and this half registered six of them.
           *
           * The cap is measured rather than picked. Baselines recorded on a
           * developer machine were run in `mcr.microsoft.com/playwright:v1.62.1-noble`,
           * which is the image CI uses, at `maxDiffPixels: 0`:
           *
           *     120 of 123 entries          0 pixels different
           *     AuditTimeline, LogTail      46-900
           *     SchemaForm, the worst       1,448
           *
           * Two runs of the suite on one machine differ by **0** pixels, so the
           * whole of that is cross-machine. 3,000 is a little over twice the worst
           * of it, and still 7.6× tighter than the ratio alone on the largest
           * image in the set.
           *
           * Playwright takes the smaller of the two, so this reads as *"one
           * percent, but never more than three thousand pixels"*.
           *
           * It does not replace the other two halves and is not meant to. An icon
           * swap is 6 to 103 pixels and is caught by `icon-geometry`; a colour is
           * caught by the element line. This is the one that sees something
           * *move*.
           *
           * `VISUAL_EXACT=1` drops both to zero for a deliberate re-record, and
           * that is the only thing it can do — a knob that could *widen* a
           * measured budget is a knob somebody eventually sets in CI. An earlier issue
           * measured why the re-record needs it: a corner change is
           * sub-tolerance for the picture half, so 46 of 123 entries differ at
           * zero and none at the committed cap, and a baseline left alone is a
           * picture of a page nobody sees. An earlier issue used it and moved 152
           * text baselines against 4 images.
           */
          maxDiffPixelRatio: process.env.VISUAL_EXACT ? 0 : 0.01,
          maxDiffPixels: process.env.VISUAL_EXACT ? 0 : 3_000,
          /**
           * And the per-pixel half, because **`maxDiffPixels: 0` is not zero
           * tolerance on its own** — which is how the third pass caught this.
           *
           * `threshold` decides whether a pixel counts as different at all, and
           * Playwright's default of 0.2 is a YIQ distance. `--color-border` is
           * `rgb(228, 231, 236)`; against white that is about 0.11, so **every
           * pixel of a border on a panel is "the same colour" as the panel**.
           * `Pagination`'s tray went from 8px to 12px in all four combinations,
           * the style half recorded it, and the picture passed a re-record at a
           * budget of zero pixels because zero pixels were counted.
           *
           * Tightened only under `VISUAL_EXACT`, on the same terms as the two
           * above: it can only tighten. The default stays at 0.2 because that
           * is what absorbs cross-machine font rasterisation, and a suite that
           * fails on rasterisation is a suite people switch off.
           *
           * **0.05 rather than 0, and the number is measured.** A re-record has
           * to be idempotent or it bakes noise into the baseline, which is worse
           * than the stale picture it replaces. Two identical re-records
           * on one machine, back to back:
           *
           *     threshold 0     283 images rewritten, 22 of them again
           *     threshold 0.05  261 images rewritten,  2 of them again
           *
           * and the two are both `LogTail`, whose drop counter an earlier issue already
           * records as a transient. So 0.05 is below the border-against-panel
           * distance this exists to see (~0.11) and above the sub-pixel noise,
           * and what is left over is content that genuinely moves.
           */
          threshold: process.env.VISUAL_EXACT ? 0.05 : undefined,
          animations: "disabled",
        });

      // Only the four desktop combinations: the same components at 375px are
      // made of the same tokens, and a second copy of the same text would be
      // another baseline to re-approve for no extra signal.
      if (shot.width === 1280) {
        cellStyles.set(shot.id, await styleSnapshot(page, entry.name));
      }
    }

    await recordSurfaces(page, entry, surfaceStyles);

    for (const [id, cells] of cellStyles) {
      const styles = merge(cells, surfaceStyles.get(id));

      // The half of an earlier issue that is not a one-off correction. Twenty-one
      // entries had been emitting nothing for as long as this suite has
      // existed, and nothing said so — an empty expectation matches an
      // empty result forever, so the gate reported a pass on a component
      // it had not looked at. The rule above makes an empty file
      // impossible for a cell that renders anything at all, which means
      // this assertion can only fail two ways: an entry whose every cell
      // renders nothing, or a rule that stopped reaching. Both are worth
      // a red build, and neither is worth an escape hatch.
      expect(styles, `${entry.name} contributed no computed styles`).not.toBe("");

      expect(styles).toMatchSnapshot(`${entry.name}-${id}.txt`);
    }

    // The fixture asserts this at teardown as well; asserting it here too is
    // what names the entry in the failure rather than the fixture, and what
    // makes the check visible in the file that needs it most.
    expect(consoleErrors, `${entry.name} logged errors`).toEqual([]);
  });
}

/**
 * The one picture of a printed page.
 *
 * A route rather than a catalogue entry, because what printing changes is the
 * shell — the chrome that goes, the column that widens, the dark theme that
 * does not reach paper — and no catalogue cell has a shell. The operator has
 * dark chosen for the screen, so the picture is also the proof the tokens do
 * not follow them onto the page. `e2e/print.spec.ts` holds the same things as
 * computed styles; this is what they add up to.
 */
test("a printed route is its content alone, light, whatever the screen shows", async ({
  page,
  consoleErrors,
}) => {
  await page.clock.setFixedTime(FIXED_TIME);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.addInitScript(() => localStorage.setItem("theme", "dark"));
  await page.goto("/catalog/DataTable");
  await expect(page.getByRole("table").first()).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await settle(page);
  await expect(page).toHaveScreenshot("print-table.png", {
    fullPage: true,
    maxDiffPixelRatio: process.env.VISUAL_EXACT ? 0 : 0.01,
    maxDiffPixels: process.env.VISUAL_EXACT ? 0 : 3_000,
  });
  expect(consoleErrors).toEqual([]);
});
