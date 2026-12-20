/**
 * Whether a catalogue cell demonstrates the state it is labelled with.
 *
 * Split from `catalogue.spec.ts` for the reason `status-readout-side.ts` and
 * `toolbar-hint.ts` were split from their components: the measuring needs a
 * browser and the *deciding* does not, and a decision left inside a Playwright
 * test is a decision no test can hold. Everything here is a function of
 * numbers a page reported, so `tests/gates/state-demonstration.test.ts` can
 * feed it every way of being wrong without starting a server.
 *
 * The rule it decides, in one sentence: **no two cells in an entry's matrix
 * may be indistinguishable**, and the two states that name a size must be that
 * size.
 *
 * ## What a variant combination is owed
 *
 * An entry's matrix is not one grid. `CatalogEntryView.tsx` renders the
 * cross-product of `variants`, one grid per combination — 325 grids across 91
 * entries — and until then the rule above was applied to **one** of them, the
 * first, because that is what `.first()` selects. Thirty entries have more
 * than two; `Progress` has thirty-six.
 *
 * The decision, which `component-catalog` carries in full: **every combination
 * is judged, and each is judged on its own.** It costs no page loads — every
 * combination is already in the page the gate already loads — so the cap that
 * existed was a property of a selector rather than of a budget.
 *
 * **Each on its own** is the load-bearing half. A cell is never compared with
 * a cell from another combination, because two combinations may legitimately
 * render alike: `NumberValue` with `compact: auto` and `compact: never` are
 * the same text for a small number, and `ScrollArea` with `type: auto` and
 * `type: hover` are the same DOM with no pointer in the room. That was
 * measured before it was decided, not assumed — the figure is on an earlier issue.
 *
 * ## And the surfaces, in every combination too
 *
 * The two halves arrived as separate branches and are composed here rather
 * than chosen between, because each is unfinished without the other. An earlier issue
 * opens the menu, panel, dialog or window a state lives inside — 23 of the 37
 * states an earlier issue found undemonstrated were that one shape — and an earlier issue says every
 * combination is judged, not the first one a selector reached.
 *
 * The question neither answered alone: **is a surface opened in every
 * combination?** It is, and the cost was measured before deciding rather than
 * feared: thirteen entries declare an overlay, and opening every declared
 * state in every one of their combinations is **64 gestures across the whole
 * catalogue** — `Popover` is the worst at eighteen and `Modal` next at sixteen.
 * The other 81 entries pay nothing and keep the single `page.evaluate`.
 *
 * Opening only the first combination was the alternative, and it fails on
 * the evidence found earlier: a `Popover`'s `long` under `size: sm` is exactly where
 * a height cap gives way, and "sound in the first combination, broken in one
 * nothing rendered" is the shape of both defects an earlier issue found.
 *
 * ## And the surface that varies by combination rather than by state
 *
 * `judgeEntry` below judges each grid on its own, which is right for states
 * and blind to an entry whose surface is the *same* in every state and differs
 * between grids. `Toast` is that entry: one state, four tones, four identical
 * *Open* buttons, and nothing in this repository had rendered any of the four
 * since the day they were declared. `judgeVariantSurfaces` is that comparison,
 * and it is opt-in — `overlay.variantBorne` — because the blanket version was
 * measured and dropped.
 */
import { LIVE_ONLY_STATES } from "../src/catalog/states";

/**
 * States the catalogue labels *try it* rather than rendering into.
 *
 * Read from `src/catalog/states.ts` rather than written out again: the list
 * was declared three times, and an earlier issue is the record of what that costs when one
 * copy moves and the others do not.
 */
export const LIVE_ONLY = new Set<string>(LIVE_ONLY_STATES);

/**
 * The attributes a cell's controls are described by — what makes two of them
 * two controls rather than one.
 *
 * The last two are here because the first run found them missing, and the
 * find is worth keeping: under `readout: none`, `Progress` drew `default`
 * (62 %), `loading` (indeterminate) and `zero` (0 %) as three cells this gate
 * could not tell apart. All three are a `div[role=progressbar]` with one span
 * inside it and no text — the difference is the fill width, which is a class,
 * and `aria-valuenow` / `aria-valuetext`, which nothing here read.
 *
 * That is the same omission as leaving `value` off an `<input>`, one role
 * over: for a progressbar, a meter, a slider or a spinbutton, the value **is**
 * the state, and it is what a screen reader is given. It could not be found
 * before then because the first combination prints the figure as text, and the
 * first combination was the only one any gate rendered.
 *
 * Data rather than a literal in `measureCell`, so the decision lives in the
 * module that holds the decisions and `tests/gates/` can hold it to its list.
 */
export const CONTROL_ATTRIBUTES = [
  "role",
  "aria-invalid",
  "aria-required",
  "aria-checked",
  "aria-valuenow",
  "aria-valuetext",
] as const;

/** One cell, reduced to the things a reader could tell apart. */
export interface CellShape {
  /** Everything visible, trimmed. */
  text: string;
  /** Tag, role, and the value-carrying attributes, one entry per control. */
  controls: string;
  /** Which tags it is made of — an `IMG` where a skeleton's `DIV` was. */
  tags: string;
  elements: number;
  height: number;
  /** How many descendants are cut off by a box that hides its overflow. */
  clipped: number;
  /** How many are cut off *and* say so with an ellipsis. */
  ellipsised: number;
  /** The widest single overflow in the cell, in pixels. */
  overflowing: number;
  /** How many elements carry each state attribute, in a fixed order. */
  markers: string;
  /**
   * What the box is painted with — one line per element that decides
   * something, deduplicated and sorted.
   *
   * Measured for every box and read by exactly one comparison, which is the
   * whole of the reasoning. **A state differs in what is said; a
   * variant very often differs only in how it is drawn** — that is what a
   * variant prop is usually *for* — so the two comparisons legitimately look
   * at different things, and this is the half `signature` deliberately leaves
   * out.
   *
   * `Toast` is the proof rather than the excuse: its four tones are one
   * `<li>`, eleven elements, the same two sentences and the same close button
   * in all four, identical to the last field of the shape above. What differs
   * is `bg-success-subtle` against `bg-danger-subtle`, and an icon whose
   * `<path d>` nothing here reads. Keying the earlier gesture pass on the
   * combination and comparing shapes — the smaller change, and the one the
   * issue proposed — would have reported a component that works.
   *
   * The rule for which elements earn a line is defined elsewhere, and it moves when
   * that rule does: an element earns one when it **paints** (a background that is
   * not transparent, or a border with width *and* colour), **rewrites the
   * text** (`color`, `font-size` or `font-weight` differing from its
   * parent's), or **fades** (an `opacity` other than 1, added by an earlier issue because
   * opacity composites rather than inheriting, so the element carrying a fade
   * is routinely one that paints nothing and no other clause reaches it).
   * That rule was measured over the whole catalogue before each clause was
   * chosen, and this comparison has no better ground to pick a different
   * one.
   */
  paint: string;
}

/**
 * What two cells are compared on.
 *
 * `ellipsised` and `overflowing` are deliberately **not** in here. They are
 * evidence for the `overflow` rule below and they are also unstable at the
 * pixel — two cells whose only difference is one pixel of scroll width are not
 * two states, and treating them as such would make this gate pass by accident.
 *
 * Neither is `paint`, and that omission is a decision rather than an oversight
 *. Two *states* that differ only in colour are two states this gate
 * should still report: a `disabled` cell that is nothing but a paler `default`
 * has lost the attribute a screen reader needs, and the whole finding was
 * cells that look plausible and prove nothing. Colour is read where colour is
 * the axis, which is `appearance` below.
 */
export const signature = (cell: CellShape) =>
  JSON.stringify([
    cell.text,
    cell.controls,
    cell.tags,
    cell.elements,
    // Rounded: a sub-pixel difference in height is not something anybody can
    // see, and two cells that differ only by one are not two states.
    Math.round(cell.height / 4),
    cell.clipped,
    cell.markers,
  ]);

/**
 * One cell and the surface its trigger opens, as one shape.
 *
 * The half of an earlier issue that needs no browser. **23 of the 37 states an earlier issue found
 * undemonstrated were one shape** — the state is real, the cell sets it, and
 * it is inside a menu, panel, dialog or window that nothing ever opened. The
 * answer is not to flatten the surface into the page (an open `Modal` puts
 * `aria-hidden` on the application root; an open popper is `position: fixed`
 * and lands on its neighbours) but to open it while measuring, and to compare
 * what came out on exactly the same terms as any other cell.
 *
 * Added rather than replaced, and that is the point: a state may differ on the
 * trigger *and* inside the panel — `NotificationCentre`'s bell carries an
 * unread count while its panel carries the inbox — so a rule that looked only
 * at the surface would stop seeing the half that already worked.
 *
 * `overflowing` and `ellipsised` take the larger of the two rather than the
 * sum, because they are the widest single overflow and a count of things
 * saying so; adding a panel's to a trigger's would invent a number neither
 * measured.
 */
export function combine(cell: CellShape, surface: CellShape): CellShape {
  const markers = (shape: CellShape) => shape.markers.split(",").map(Number);
  const [own, theirs] = [markers(cell), markers(surface)];

  return {
    text: `${cell.text}\u241E${surface.text}`,
    controls: `${cell.controls}\u241E${surface.controls}`,
    tags: [...new Set([...cell.tags.split(","), ...surface.tags.split(",")])]
      .filter(Boolean)
      .sort()
      .join(","),
    elements: cell.elements + surface.elements,
    height: cell.height + surface.height,
    clipped: cell.clipped + surface.clipped,
    ellipsised: Math.max(cell.ellipsised, surface.ellipsised),
    overflowing: Math.max(cell.overflowing, surface.overflowing),
    markers: own.map((count, index) => count + (theirs[index] ?? 0)).join(","),
    // Merged the way `tags` is, and for the same reason: both are already
    // deduplicated sets of lines, so a union keeps the property the field is
    // built on. Concatenating would make the same trigger paint appear twice
    // in a combined shape and once in a plain one.
    paint: [...new Set([...cell.paint.split("\n"), ...surface.paint.split("\n")])]
      .filter(Boolean)
      .sort()
      .join("\n"),
  };
}

/**
 * What two **combinations** of one entry are compared on.
 *
 * The shape, plus what it is painted with. A variant axis is very often
 * nothing but paint — `Badge` declares three of them and twenty-four
 * combinations, and what separates them is colour and size — so a comparison
 * that read the shape alone would report every one of those as a duplicate.
 * Both halves, because a variant may equally change the content: neither is
 * sufficient and the union is what `variantBorne` is claiming about itself.
 */
export const appearance = (cell: CellShape) => `${signature(cell)}\n${cell.paint}`;

/** One combination's opened surface, as the page reported it. */
export interface SurfaceMeasurement {
  /** `variant=success`, the key the gate addresses a grid by. */
  variant: string;
  /** What came out of the trigger, or `null` when nothing did. */
  surface: CellShape | null;
}

/**
 * The surfaces one entry opens in each of its combinations, held apart.
 *
 * The other axis of an earlier issue, and a separate function rather than a branch inside
 * `judgeEntry` because it is a separate comparison: `judgeEntry` asks whether
 * an entry's *states* differ within one grid, and this asks whether one
 * state's *surface* differs between grids. Folding a variant-borne surface
 * into a grid would spoil the baseline the `long` and `overflow` rules measure
 * against, which is exactly why `overlay.states` may not name `default` and
 * why this one may.
 *
 * Deliberately narrow. An earlier issue measured the blanket version of this rule — *no
 * two combinations may render alike* — over the whole catalogue and found 169
 * combinations across 25 entries, naming components that work; it was dropped
 * on that evidence and stays dropped. What is checked here is a claim an entry
 * made on purpose.
 */
export function judgeVariantSurfaces(state: string, measured: SurfaceMeasurement[]): string[] {
  const problems: string[] = [];

  for (const { variant, surface } of measured) {
    if (surface === null) {
      problems.push(
        `${state} in ${variant}: is declared behind a trigger, and opening it produced no ` +
          `surface`,
      );
    }
  }

  // All-pairs, as everywhere else in this file, and reported against the later
  // of the two: an entry declaring four tones wants to know which of them is
  // not pulling its weight, not that "one pair matched".
  const seen = new Map<string, string>();
  for (const { variant, surface } of measured) {
    if (surface === null) continue;
    const key = appearance(surface);
    const twin = seen.get(key);
    if (twin === undefined) {
      seen.set(key, variant);
      continue;
    }
    problems.push(
      `${state} in ${variant}: opens exactly the surface ${twin} opens. The cell reads the ` +
        `variant, so either the component does not, or the two values are the same thing`,
    );
  }

  return problems;
}

export interface DemonstrationInput {
  /** States the entry has already admitted its cell cannot show. */
  undemonstrated?: Record<string, string>;
  /** One shape per rendered cell, keyed by state. */
  shapes: Map<string, CellShape>;
  /** States whose cell drew nothing at all. */
  blank: string[];
  /**
   * States the entry declared behind a trigger, whose trigger opened nothing.
   *
   * The guard that stops `overlay` becoming a way to pass by accident. A
   * combined shape carries the cell's own content, so a state whose surface
   * never opened still differs from every closed cell in the matrix by the
   * separator alone — it would sail through the all-pairs rule while proving
   * precisely nothing. A trigger that opens nothing is either a broken cell or
   * a declaration that is no longer true, and both are failures.
   */
  unopened?: string[];
}

export interface Demonstration {
  /** A state that does not demonstrate itself and has not said so. */
  problems: string[];
  /** A record whose defect has been fixed, and which now says nothing true. */
  stale: string[];
}

/**
 * One combination's grid, decided on its own, with nothing excused yet.
 *
 * Separated from `judge` so `judgeEntry` can run it once per combination and
 * decide staleness across all of them — a record excuses a state everywhere,
 * and is spent by a failure anywhere.
 */
function inspect(
  shapes: Map<string, CellShape>,
  blank: string[],
  unopened: string[],
  excused: Set<string>,
): [string, string][] {
  const failures: [string, string][] = [];
  const report = (state: string, message: string) => failures.push([state, message]);

  // An earlier issue's own warning, and the one worth checking first: "a declaration with
  // no rendering produces an empty cell, which is worse than not declaring
  // it." A screenshot diff will not report it either — an empty box that was
  // always an empty box matches its baseline perfectly.
  for (const state of blank) report(state, "draws nothing at all");

  // And its counterpart one layer out: the cell drew a trigger and the trigger
  // opened nothing, so the state it was declared to hold was never on screen.
  for (const state of unopened) {
    report(state, "is declared behind a trigger, and opening it produced no surface");
  }

  /**
   * All-pairs, not each-against-`default`, and the difference is not academic.
   *
   * `EmptyState` declares four states and no `default`, so a baseline-relative
   * rule cannot check it at all; and the three field controls that render
   * `read-only` byte-for-byte as `filled` are invisible to anything that only
   * looks at `default`.
   */
  const seen = new Map<string, string>();
  // `default` first, so a duplicate is reported against the state that failed
  // to differ rather than against the baseline it happens to match.
  const order = [...shapes.keys()].sort(
    (a, b) => Number(b === "default") - Number(a === "default"),
  );
  for (const state of order) {
    const key = signature(shapes.get(state)!);
    const twin = seen.get(key);
    if (twin === undefined) {
      seen.set(key, state);
      continue;
    }
    if (state === "default") continue;
    /**
     * The side that has not already admitted the problem is reported too.
     *
     * A pair whose *later* cell carries a record and whose earlier one does
     * not would otherwise be silenced by an excuse written about the other
     * half — the record is spent, the duplicate is reported once, and the
     * un-excused cell is never named. That is not hypothetical: it is how
     * `NotificationCentre`'s `loading` stayed out of the earlier count of 37 while
     * being byte-for-byte identical to its `empty`, down to the `aria-label`.
     * It surfaced the moment an earlier issue removed the two records beside it.
     *
     * Only when the later cell is excused, so the ordinary case is unchanged.
     * `judgeEntry` is what decides whether either becomes a problem or merely
     * spends a record, so a pair both sides excused stays quiet and neither
     * record goes stale.
     */
    if (excused.has(state) && twin !== "default") {
      report(twin, `renders exactly what "${state}" renders`);
    }
    report(state, `renders exactly what "${twin}" renders`);
  }

  const base = shapes.get("default");
  if (base) {
    for (const [state, cell] of shapes) {
      if (state === "default") continue;
      // `overflow` is the rule an earlier issue turned on: a fixture long enough to look
      // convincing that never actually reaches the control it is meant to
      // stress. A component may cope by clipping, by wrapping, or by growing a
      // control that absorbs the excess — all three count, and coping in none
      // of them means nothing overflowed.
      if (
        state === "overflow" &&
        !(
          cell.ellipsised > 0 ||
          cell.overflowing > base.overflowing ||
          cell.clipped > base.clipped ||
          cell.height > base.height + 2 ||
          cell.elements !== base.elements
        )
      ) {
        report(state, "nothing in the cell exceeds its box, so nothing overflows");
      }
      if (
        state === "long" &&
        !(
          cell.height > base.height + 2 ||
          cell.text.length > base.text.length ||
          cell.elements > base.elements ||
          cell.clipped > base.clipped
        )
      ) {
        report(state, "is no larger than default, so nothing about it is long");
      }
    }
  }

  return failures;
}

/** One grid, judged on its own. The unit `judgeEntry` is built from. */
export function judge({
  undemonstrated,
  shapes,
  blank,
  unopened,
}: DemonstrationInput): Demonstration {
  return judgeEntry({
    undemonstrated,
    combinations: [{ variant: "", shapes, blank, unopened: unopened ?? [] }],
  });
}

/** One combination's grid, as the page reported it. */
export interface CombinationMeasurement {
  /** `tone=danger,size=sm`, or the empty string for an entry with no variants. */
  variant: string;
  /** One shape per rendered cell, keyed by state. */
  shapes: Map<string, CellShape>;
  /** States whose cell drew nothing at all. */
  blank: string[];
  /**
   * States declared behind a trigger whose trigger opened nothing, **in this
   * combination**.
   *
   * Per combination rather than per entry, and that is the whole reason an earlier issue
   * and an earlier issue had to be composed rather than picked between: a surface can open
   * in `size: md` and fail to in `size: sm`, and an entry-level list could not
   * say which.
   */
  unopened: string[];
}

export interface EntryInput {
  /** States the entry has already admitted its cell cannot show. */
  undemonstrated?: Record<string, string>;
  combinations: CombinationMeasurement[];
}

/**
 * Every grid an entry renders, judged.
 *
 * Two things here are decisions rather than mechanics, and both follow from
 * `undemonstrated` being declared **per state** while a state now has one cell
 * per combination:
 *
 * 1. **A record excuses the state in every combination.** The entry declares
 *    its states once; a reason that holds for `long` holds for `long` under
 *    every value of `size`.
 * 2. **A failure anywhere spends the record.** The alternative makes a record
 *    simultaneously required (by the combination that fails) and stale (by the
 *    combination that does not), which is a build nobody can make green.
 *
 * Identical failures are collapsed and counted rather than repeated, because
 * `Progress` failing in all thirty-six combinations is one defect, and *which*
 * combinations failed is the diagnosis this issue exists to make possible: a
 * state that demonstrates itself under `readout: value` and not under
 * `readout: none` is a different bug from one that never demonstrates itself.
 */
export function judgeEntry({ undemonstrated, combinations }: EntryInput): Demonstration {
  const excused = new Set(Object.keys(undemonstrated ?? {}));
  /** Each distinct failure, and the combinations it happened in. */
  const where = new Map<string, string[]>();
  /**
   * Which records were spent by a failure they explain.
   *
   * `e2e/a11y-suppressions.ts` strikes the same bargain and for the same
   * reason: an exemption that outlives its defect is a lie the build helps
   * maintain. So a record that explains nothing is itself a failure.
   */
  const spent = new Set<string>();
  const rendered = new Set<string>();

  for (const { variant, shapes, blank, unopened } of combinations) {
    for (const state of shapes.keys()) rendered.add(state);
    for (const state of blank) rendered.add(state);
    for (const state of unopened) rendered.add(state);

    for (const [state, message] of inspect(shapes, blank, unopened, excused)) {
      spent.add(state);
      if (excused.has(state)) continue;
      const failure = `${state}: ${message}`;
      const at = where.get(failure);
      if (at) at.push(variant);
      else where.set(failure, [variant]);
    }
  }

  const problems = [...where].map(([failure, at]) => failure + locate(at, combinations.length));

  // A record for a state the entry does not declare is caught at lint time by
  // `checkUndemonstrated`; what can only be caught here is a record for a
  // state that has started demonstrating itself.
  const stale = [...excused].filter((state) => rendered.has(state) && !spent.has(state));

  return { problems, stale };
}

/**
 * Where a failure happened, appended to its message.
 *
 * Silent for an entry with a single grid, so the fifty entries that declare no
 * variants read exactly as they did before then — a suffix saying "1 of 1"
 * is noise on the majority of the catalogue.
 */
function locate(at: string[], total: number) {
  if (total <= 1) return "";
  if (at.length === total) return ` (in all ${total} combinations)`;
  const named = at.slice(0, 3).join("; ");
  return ` (in ${at.length} of ${total}: ${named}${at.length > 3 ? "; …" : ""})`;
}
