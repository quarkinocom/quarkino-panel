/**
 * The catalogue's data model, and the format phase 6's MCP surface reads.
 *
 * The issue's Notes are right that this is the part that matters most:
 * changing the index shape later means changing the catalogue *and* whatever
 * consumes it. So the split here is deliberate —
 *
 * - `CatalogMeta` is **pure data**. No React, no imports beyond these types.
 *   `scripts/generate-catalog.mjs` imports it directly and serialises it, which
 *   is what "generated, never hand-maintained" means in practice: there is no
 *   second description of a component to keep in step.
 * - `CatalogRender` is the JSX half, kept in a separate module so the data half
 *   stays importable by tooling that cannot resolve a path alias or render a
 *   component.
 *
 * An entry is therefore a declaration, not a page. The catalogue renders the
 * matrix by walking `states` and `variants` and calling the render function per
 * cell — so every entry covers the same axes, which is the whole point of
 * declaring rather than hand-building.
 */

export type CatalogKind = "primitive" | "composed" | "layout";

/**
 * The state matrix from `component-catalog`.
 *
 * `empty` and `zero` are separate on purpose: "No orders yet" and "0 orders
 * this week" are different facts, and a component that renders them the same
 * makes a working system look broken.
 */
export type CatalogState =
  // any interactive component
  | "default"
  | "hover"
  | "focus-visible"
  | "active"
  | "disabled"
  | "read-only"
  /**
   * A transient "it worked", drawn inside the control that did it.
   *
   * Not called `success`: `component-standards`' five states already use that
   * word for **the normal case**, which is the opposite of an event that
   * reverts after a second. An entry that had both would be ambiguous about
   * which it meant.
   */
  | "confirmed"
  // anything that renders data
  | "loading"
  | "empty"
  | "zero"
  | "error"
  | "partial"
  // any form control
  | "filled"
  | "invalid"
  | "required"
  | "overflow"
  // any container
  | "minimal"
  | "long";

/**
 * The four states `component-catalog` requires of a form control, on top of
 * the interactive ones.
 */
export type FormControlState = Extract<
  CatalogState,
  "filled" | "invalid" | "required" | "overflow"
>;

/**
 * Marks an entry as a form control, and is the reason `npm run lint` can hold
 * it to the four states above.
 *
 * **This field exists because the count could not be measured.** Three passes
 * over this repo produced three answers — 12 controls, then 27, then 19 —
 * because each pass guessed differently at which entries were form controls,
 * and one of them decided `Button` was missing `required`. A heuristic over
 * `skills` or over a name ending in "Field" is a fourth guess. So the fact is
 * declared once, here, beside the entry it is about.
 *
 * A **form control** is an entry that holds a value a person enters or
 * chooses, and that could be the control behind a field in a form. By that
 * test `Toggle` is not one — its own `whenNotToUse` says a Switch is the thing
 * that gets saved — and `FormField` is, because the states this is about are
 * the whole of its job.
 */
export interface CatalogFormControl {
  /**
   * A required state this control genuinely does not have, and why.
   *
   * The same bargain `e2e/a11y-suppressions.ts` strikes: an exemption carries
   * a written reason, and an exemption for a state the entry *does* declare
   * fails the build — so this cannot quietly become a way to opt out.
   */
  notApplicable?: Partial<Record<FormControlState, string>>;
}

/**
 * How a reader — and the gate — reaches the surface a component's states live
 * inside.
 *
 * ## The gap this closes, and the four answers that were weighed
 *
 * The sweep found that **23 of the 37 undemonstrated states were one
 * shape**: the state exists, the cell sets it correctly, and it is inside a
 * menu, panel, dialog or window that the catalogue never opens.
 * `/catalog/Popover` drew the same "Open" button under four headings.
 *
 * Four answers were on the table and three of them are refused here, for
 * reasons that were measured rather than argued:
 *
 * - **Open it on the page**, with `defaultOpen`. Refused. It turns the
 *   component into something else. An open `Modal` puts `aria-hidden="true"`
 *   on the application root and `overflow: hidden` on `<body>` — three of them
 *   in one grid is three focus traps over a page the reader has been told is
 *   not there. The anchored surfaces fare no better: Radix positions with
 *   `position: fixed`, so an open panel is not in the cell's flow at all. It
 *   floats over its neighbours and flips side according to where the page
 *   happens to be scrolled, which would make the screenshot baseline a
 *   function of scroll position.
 * - **Render the panel's content inline**, as a still. Refused. It stops
 *   showing the component. The width cap, the
 *   `max-h-(--radix-*-available-height)` ceiling, the collision padding, the
 *   focus return and the Escape are most of what these entries *are*, and
 *   every one of them belongs to the positioner that a still leaves out. It is
 *   the "picture of a state rather than the state" the catalogue already
 *   refuses for `hover`.
 * - **Stop declaring the state.** Refused for all but one: every one of these
 *   is a real state of a surface the base owns, and a reader who cannot find
 *   out whether `Combobox` has an empty listbox is the reader who builds a
 *   second one.
 * - **Label it**, the way `hover` is labelled *try it*. Taken — and it is only
 *   half an answer, because a label closes nothing. One case was a `Modal` whose
 *   `long` cell was a 188px dialog that could not show the defect it was named
 *   after, and no label would have caught it.
 *
 * So the other half: **the gate opens it.** The cell keeps its trigger,
 * because a modal that is not modal is not a modal and a popover with no
 * anchor is a card; `e2e/catalogue.spec.ts` performs the interaction a reader
 * would perform, measures the surface wherever it portalled to, and holds the
 * result to exactly the same all-pairs rule as any other cell.
 *
 * `default` is deliberately never listed. Every entry keeps one cell that
 * shows the component at rest, and a closed trigger is a state worth looking
 * at in its own right — the first component ported under `component-port`
 * lost its glyph entirely while shut, and every gate passed.
 */
export interface CatalogOverlay {
  /**
   * What a reader does to the cell to reach the surface.
   *
   * `hover` is the third, and it closed the fifth instance of the gap this
   * whole interface exists for. The two gestures above reach every
   * surface a *press* opens — fourteen entries declare one — and no surface a
   * pointer merely resting opens, which is `Tooltip`, `HoverCard`,
   * `Toolbar`'s sliding hint and `StatusReadout`'s panel. `/catalog/Tooltip`
   * was one button in one grid with nothing in this repository having ever
   * rendered what is behind it: the same picture `/catalog/Toast` drew before
   * the earlier rule and `/catalog/Popover` drew before it, surviving on the one axis
   * neither of them reached.
   *
   * It is a gesture rather than a *try it* label for the reason given in
   * full: a label closes nothing, and everything these components are — the
   * width cap, the arrow, the side the bubble chose, the ink on the fill — is
   * inside the surface a label would leave shut.
   */
  open: "click" | "right-click" | "hover";
  /**
   * A term to type into the surface once it is open, where the states are
   * about a *search* rather than about the surface.
   *
   * One entry needs it and the reason is worth keeping: `CommandPalette` makes
   * no request until something is typed — `if (!search || !query) return` —
   * so an opened palette with an empty box is the same palette whether the
   * search seam is pending, empty or absent. Opening it proved nothing, and
   * the gate said so on the first run. `Combobox` needs none of this: its
   * fetcher runs on open.
   */
  query?: string;
  /**
   * The states that live inside that surface rather than on the trigger.
   *
   * Declared rather than inferred, for the reason `formControl` is declared:
   * a heuristic over "the cell holds one button" is a guess, and the earlier attempt is the
   * record of what guessing at a catalogue-wide category costs — three passes,
   * three different numbers. This drives both the *open it* hint on the page
   * and what the gate opens, so the page and the gate cannot describe
   * different sets.
   *
   * Optional only because `variantBorne` below is the other half of the same
   * declaration, and an entry may need one without the other. An overlay that
   * declares neither opens nothing and fails at lint time.
   */
  states?: CatalogState[];
  /**
   * The one state whose surface differs by **variant combination** rather than
   * by state — opened in every combination, and the combinations then held
   * apart from each other.
   *
   * ## The hole this closes
   *
   * `states` above is keyed on the state axis, and that is the axis it was
   * built for: `default` is deliberately never listed there because it is the
   * baseline `long` and `overflow` are measured against. `Toast` varies on the
   * other axis. Its cell is a `<Button>` that raises a toast in the declared
   * tone, it has exactly **one** state, and `/catalog/Toast` therefore drew
   * four identical *Open* buttons under four headings — the same picture
   * `/catalog/Popover` drew before the overlay rule, surviving on the one axis it does
   * not reach.
   *
   * Nothing saw it, and the list of what did not is the argument for a
   * declaration rather than a heuristic: the screenshot half shoots a closed
   * trigger, the computed-style half records that trigger, the all-pairs rule
   * judges each grid on its own and a grid of one state has no pair, the overlay
   * gesture pass is driven by `states`, and axe walks the page as loaded.
   *
   * ## Why it is a second field rather than `default` in `states`
   *
   * Because the two drive different comparisons, and folding one into the
   * other would break the older one. A state's surface is *combined* with its
   * closed cell and compared against the entry's other states — which is why
   * `default` may not be listed, a baseline with a panel folded into it makes
   * `long` and `overflow` true by accident for every cell that is not opened.
   * A variant-borne surface is compared **only against the same surface in the
   * other combinations**, and never folded into any grid, so naming `default`
   * here spoils no baseline: there is no baseline in this comparison.
   *
   * ## And why it is opt-in
   *
   * A blanket *"no two combinations may render alike"* rule over
   * the whole catalogue: 169 combinations across 25 entries, naming components
   * that work — `ScrollArea` with `type: auto` and `type: hover` are the same
   * DOM with no pointer in the room. It was dropped on that evidence and stays
   * dropped. An entry saying *my surface is behind this trigger and it is my
   * variants that differ* is a claim somebody made on purpose, and only that
   * claim is checked.
   */
  /**
   * The combinations that have a surface at all, where a variant axis decides
   * whether there is one — axis name to the values that carry it.
   *
   * ## The sixth instance of the same gap, and the first pointing the other way
   *
   * `states` and `variantBorne` both answer *which* surface to open. Neither
   * can say **that one of the combinations has none**, and until `TimePicker`
   * nothing in the catalogue had that shape: every entry declaring an overlay
   * drew a trigger in all of its grids. `TimePicker` does not. Its `mode` axis
   * is `picker` — a button over a popover — against `input`, which is the
   * platform's own `<input type="time">`; the wheel that mode opens belongs to
   * the browser and is not in this page's DOM to be measured.
   *
   * Without this the gate looks for a trigger in the `mode=input` grid, finds
   * none, and **spends the whole 42-second budget waiting for one** — then
   * reports a timeout, which is a worse sentence than the truth. Declaring it
   * is `unopened`'s own move at the next axis out: this made `unopened`
   * per-combination because a surface can open under `size: md` and fail under
   * `size: sm`, and this is the case where failing is correct.
   *
   * ## Declared, not inferred
   *
   * The heuristic — *"skip a grid whose cells hold no button"* — is available
   * and is refused for `formControl`'s reason: it cannot tell a combination
   * that has no surface from one whose trigger has gone missing, and the second
   * is a defect this gate exists to report. `catalog-rules.mjs` holds it to the
   * usual bargain: every axis must be one the entry declares, every value must
   * be one that axis offers, and **a clause that excludes nothing fails the
   * build** — otherwise this becomes the quiet way out of opening anything.
   *
   * It drives the *open it* hint on the page as well as the gate, so the two
   * cannot describe different sets. That is the whole bargain and the reason
   * the declaration lives on the entry rather than in the spec.
   */
  only?: Record<string, string[]>;
  variantBorne?: CatalogState;
}

export interface CatalogProp {
  name: string;
  type: string;
  required?: boolean;
  default?: string;
  description: string;
}

export interface CatalogMeta {
  /**
   * Its states are drawn one to a row. For what fills a page and lays itself out
   * by the window's width: in a third of the row it has the wide layout and no
   * room for it.
   */
  fullWidth?: true;
  /** The exported name a consumer writes. */
  name: string;
  /** The import a consumer copies. */
  importPath: string;
  /** Where it lives, for someone who wants to read it. */
  sourcePath: string;
  kind: CatalogKind;
  /** One sentence: what it is for. */
  summary: string;
  /**
   * The boundary that prevents duplication.
   *
   * `component-catalog` calls this the field that matters: a component nobody
   * knows the limits of gets forked the first time someone hits one. It must
   * say something real, not restate the summary.
   */
  whenNotToUse: string;
  /**
   * How someone who does not know the name would search for it — "a way to
   * pick one of several options" should find Select, Combobox and RadioGroup.
   */
  keywords: string[];
  /** The skills that govern it, so an entry links back to its rules. */
  skills: string[];
  /** Components someone comparing options should also look at. */
  related: string[];
  /**
   * Every value of every variant prop. Empty when it has none.
   *
   * The matrix renders one grid per combination, so **the cell must read the
   * axis** — `scripts/catalog-rules.mjs` fails the build otherwise. A cell that
   * ignores `variant` draws the identical grid under every heading, which is
   * how `Combobox` documented a `range` mode it has never had: nothing
   * could see it, because two identical grids match their own screenshot
   * baseline and the state gate only measures the first combination.
   */
  variants: Record<string, string[]>;
  /** Only the states this component genuinely has. Absence is a decision. */
  states: CatalogState[];
  /**
   * Present when this entry is a form control. Its presence is what subjects
   * the entry to the four-state rule in `scripts/catalog.mjs`.
   */
  formControl?: CatalogFormControl;
  /**
   * Present when this entry's states live inside a surface the cell only opens
   * on demand — a menu, a panel, a dialog, a window.
   *
   * Its presence is what gives those cells the *open it* hint on the page and
   * what makes `e2e/catalogue.spec.ts` open them before measuring, so the two
   * cannot describe different sets.
   *
   * Or when the surface is the same in every state and it is the **variants**
   * that differ inside it, which is `variantBorne` and one entry today.
   */
  overlay?: CatalogOverlay;
  /**
   * A state this entry declares whose cell does not show it, and why.
   *
   * **The gap this closes was measured, not suspected.** The matrix is
   * rendered from the declaration, so no entry can skip an axis — and nothing
   * checked that a cell labelled `overflow` overflows, or that a cell labelled
   * `long` is long. Across the 90 entries, **37 of the 291 checkable
   * declarations rendered something indistinguishable from another cell in
   * their own matrix**: an `empty` popover that is a closed button, a
   * `read-only` field that is byte-for-byte its `filled` one, a `zero` section
   * whose branch was written and never reachable.
   *
   * So a state either demonstrates itself in the browser or it says here that
   * it cannot. Same bargain as `formControl.notApplicable` and
   * `e2e/a11y-suppressions.ts`: a written reason of real length, only for a
   * state the entry actually declares, and **a record for a state that does
   * demonstrate itself fails the build** — otherwise this becomes the way
   * every entry opts out, quietly, one at a time.
   *
   * Enforced in two places, because neither can do the other's half:
   * `scripts/catalog-rules.mjs` checks the shape of the record, and
   * `e2e/catalogue.spec.ts` is the only thing in this repo that can see a
   * rendered cell.
   *
   * **A state that is merely behind a closed trigger does not belong here.**
   * That was 23 of the original 37, and the overlay answered it with `overlay`
   * instead: the gate opens the surface and measures what is inside it. A
   * record and an `overlay` entry for the same state is a contradiction and
   * fails at lint time.
   */
  undemonstrated?: Partial<Record<CatalogState, string>>;
  props: CatalogProp[];
  /** Copy-pasteable, and it must actually compile as written. */
  example: string;
}

/** What the generator writes, and what an MCP surface reads. */
export interface CatalogIndex {
  /** So a consumer can say "this index is from an old build". */
  generatedAt: string;
  /** Bumped when the entry shape changes in a way a consumer must handle. */
  formatVersion: 1;
  entries: CatalogMeta[];
}
