/**
 * The state-demonstration rule, proved in both directions.
 *
 * `e2e/catalogue.spec.ts` measures 91 catalogue pages — 325 variant
 * combinations since then — and hands the numbers to `judgeEntry`. This file
 * is the half a browser is not needed for, and it is the half that can be
 * silently wrong: a rule that stopped reporting anything would show up as 91
 * green tests, which is exactly what the situation looked like before then
 * measured it — **37 of the 291 checkable declarations rendered something
 * indistinguishable from another cell in their own matrix**, and every page
 * was green throughout. An earlier issue is the same sentence one axis over: the rule ran
 * on one grid per entry and 193 of the 325 were rendered by nothing.
 *
 * The second list is the one that matters. A gate that cries wolf gets
 * switched off, so the rules that *were* tried and dropped — "the `empty` cell
 * must have less in it", which reports `Breadcrumb` collapsing correctly and
 * `Avatar` drawing initials — are asserted absent rather than merely not
 * written.
 */
import test from "node:test";
import assert from "node:assert/strict";

import { coversCombination } from "../../src/catalog/states.ts";

import {
  appearance,
  combine,
  CONTROL_ATTRIBUTES,
  judge,
  judgeEntry,
  judgeVariantSurfaces,
  signature,
  type CellShape,
} from "../../e2e/state-demonstration.ts";

const cell = (over: Partial<CellShape> = {}): CellShape => ({
  text: "Region",
  controls: "BUTTON:combobox::::",
  tags: "BUTTON,SPAN",
  elements: 7,
  height: 102,
  clipped: 0,
  ellipsised: 0,
  overflowing: 0,
  markers: "0,0,0,0,0,0",
  paint:
    "button | rgb(29, 41, 57) | rgba(0, 0, 0, 0) | rgb(228, 231, 236) | 14px | 500 | 8px | 8px",
  ...over,
});

const matrix = (entries: Record<string, CellShape>) => new Map(Object.entries(entries));

const REASON = "The panel is inside the panel. #125";

/* ---- What it must accept ---------------------------------------------- */

test("a matrix whose cells all differ passes", () => {
  const verdict = judge({
    shapes: matrix({
      default: cell(),
      disabled: cell({ markers: "1,0,0,0,0,0" }),
      invalid: cell({ markers: "0,1,0,0,0,0", text: "Region Required" }),
    }),
    blank: [],
  });
  assert.deepEqual(verdict, { problems: [], stale: [] });
});

test("a state that differs only in a state attribute is a different state", () => {
  // The whole point of carrying `markers`: a disabled button and an enabled
  // one have the same text, the same tags and the same height, and one of them
  // is unusable.
  const verdict = judge({
    shapes: matrix({ default: cell(), disabled: cell({ markers: "1,0,0,0,0,0" }) }),
    blank: [],
  });
  assert.deepEqual(verdict.problems, []);
});

test("a skeleton standing in for a photograph is a different cell", () => {
  // Same box, same height, no text either way — the difference is an IMG where
  // a DIV was, which is why the signature carries tag names at all.
  const photo = cell({ text: "", controls: "", tags: "DIV,IMG", elements: 4 });
  const skeleton = cell({ text: "", controls: "", tags: "DIV", elements: 4 });
  assert.notEqual(signature(photo), signature(skeleton));
});

test("a difference of one pixel is not a state", () => {
  // Deliberate: two cells whose only difference is sub-pixel layout noise
  // would let this gate pass by accident, which is worse than failing.
  assert.equal(signature(cell({ height: 102 })), signature(cell({ height: 103 })));
});

test("an entry with no default is still checked", () => {
  // `EmptyState` declares four states and no `default`. A baseline-relative
  // rule cannot check it at all, which is why this one is all-pairs.
  const verdict = judge({
    shapes: matrix({ empty: cell({ text: "None yet" }), zero: cell({ text: "None yet" }) }),
    blank: [],
  });
  assert.deepEqual(verdict.problems, ['zero: renders exactly what "empty" renders']);
});

test("a recorded state that fails is excused, and the record is spent", () => {
  const verdict = judge({
    undemonstrated: { long: REASON },
    shapes: matrix({ default: cell(), long: cell() }),
    blank: [],
  });
  assert.deepEqual(verdict, { problems: [], stale: [] });
});

/* ---- What it must catch ----------------------------------------------- */

test("catches a cell that renders exactly what default renders", () => {
  const verdict = judge({
    shapes: matrix({ default: cell(), disabled: cell() }),
    blank: [],
  });
  assert.deepEqual(verdict.problems, ['disabled: renders exactly what "default" renders']);
});

test("names the state that failed to differ, not the baseline it matches", () => {
  // Reported against `disabled` rather than against `default`, whichever order
  // the states arrive in — the entry's fault is the cell that did not change.
  const verdict = judge({
    shapes: matrix({ disabled: cell(), default: cell() }),
    blank: [],
  });
  assert.deepEqual(verdict.problems, ['disabled: renders exactly what "default" renders']);
});

test("catches two non-default cells that match each other", () => {
  // Three field controls shipped exactly this: `read-only` rendering
  // byte-for-byte what `filled` renders, because the control never read
  // `field.readOnly`. Nothing that only compares with `default` can see it.
  const filled = cell({ text: "Enabled", markers: "0,0,0,0,0,0" });
  const verdict = judge({
    shapes: matrix({ default: cell({ text: "Off" }), filled, "read-only": filled }),
    blank: [],
  });
  assert.deepEqual(verdict.problems, ['read-only: renders exactly what "filled" renders']);
});

test("catches a cell that draws nothing at all", () => {
  const verdict = judge({ shapes: matrix({ default: cell() }), blank: ["empty"] });
  assert.deepEqual(verdict.problems, ["empty: draws nothing at all"]);
});

test("catches an overflow cell that nothing overflows", () => {
  // The fixture was long, the catalogue column was 382px, the label fit,
  // and the defect the state exists to catch had shipped anyway.
  const verdict = judge({
    shapes: matrix({ default: cell(), overflow: cell({ text: "a much longer label here" }) }),
    blank: [],
  });
  assert.deepEqual(verdict.problems, [
    "overflow: nothing in the cell exceeds its box, so nothing overflows",
  ]);
});

test("catches a long cell that is no longer than default", () => {
  const verdict = judge({
    shapes: matrix({ default: cell({ text: "Ctrl+B" }), long: cell({ text: "Ctrl+B" }) }),
    blank: [],
  });
  // Both rules fire, and both are true of it.
  assert.deepEqual(verdict.problems, [
    'long: renders exactly what "default" renders',
    "long: is no larger than default, so nothing about it is long",
  ]);
});

test("catches a record whose defect has been fixed", () => {
  // An exemption that outlives its defect is a lie the build helps maintain,
  // and it is what a fix leaves behind when it edits the cell and forgets the
  // entry. `e2e/a11y-suppressions.ts` fails on the same thing.
  const verdict = judge({
    undemonstrated: { long: REASON },
    shapes: matrix({ default: cell(), long: cell({ height: 400, text: "much more" }) }),
    blank: [],
  });
  assert.deepEqual(verdict.stale, ["long"]);
});

/* ---- What it must not do ---------------------------------------------- */

test("a component that copes with overflow by coping is not a failure", () => {
  // Three ways of surviving a value too big for the box, all of which count:
  // clipping it, ellipsising it, and growing a control that absorbs it —
  // Breadcrumb collapses its trail into an overflow menu and overflows
  // nothing, which an earlier draft of this rule reported as a defect.
  // A longer fixture in every one of them, because that is what `overflow`
  // always is; what differs is only how the component survives it.
  const base = cell({ elements: 27, clipped: 1, overflowing: 61 });
  const long = { text: "a label long enough that the control has to decide" };
  for (const coping of [
    cell({ ...long, elements: 35, clipped: 1, overflowing: 61 }),
    cell({ ...long, elements: 27, clipped: 2, overflowing: 61 }),
    cell({ ...long, elements: 27, clipped: 1, overflowing: 61, ellipsised: 1 }),
    cell({ ...long, elements: 27, clipped: 1, overflowing: 61, height: 140 }),
    cell({ ...long, elements: 27, clipped: 1, overflowing: 240 }),
  ]) {
    const verdict = judge({
      shapes: matrix({ default: base, overflow: coping }),
      blank: [],
    });
    assert.deepEqual(verdict.problems, [], JSON.stringify(coping));
  }
});

test("nothing is asked of an empty cell beyond being different", () => {
  // The rule that was tried and dropped: *"the `empty` cell must have less in
  // it"*. `Avatar`'s empty state draws initials, so it has more; `Table`'s
  // draws a sentence where two rows were. Neither is a defect, and a gate that
  // cries wolf gets switched off.
  const verdict = judge({
    shapes: matrix({
      default: cell({ text: "", elements: 2 }),
      empty: cell({ text: "AL", elements: 4 }),
    }),
    blank: [],
  });
  assert.deepEqual(verdict.problems, []);
});

test("a record for a state with no cell is not reported as stale", () => {
  // A record for a state the entry does not declare is a lint failure, in
  // `checkUndemonstrated`. This one must not *also* report it here, where the
  // message would be the opposite of true.
  const verdict = judge({
    undemonstrated: { hover: REASON },
    shapes: matrix({ default: cell() }),
    blank: [],
  });
  assert.deepEqual(verdict.stale, []);
});

/* ---- Every combination, each on its own -------------------------- */

/**
 * An entry's matrix is one grid per variant combination, and until then the
 * rule above was applied to the first grid and no other — 193 of the 325 had
 * not been rendered by any gate since the day they were declared.
 *
 * The three decisions that needed writing down are the three tested here: a
 * grid is judged on its own and never against another grid; a record excuses a
 * state in every grid; and a failure in any grid spends the record. The last
 * two are not preference — a per-state record against a per-combination cell
 * is otherwise simultaneously required and stale, which is a build nobody can
 * make green.
 */
const grid = (
  variant: string,
  shapes: Record<string, CellShape>,
  blank: string[] = [],
  unopened: string[] = [],
) => ({
  variant,
  shapes: new Map(Object.entries(shapes)),
  blank,
  unopened,
});

test("an entry whose every grid is sound passes", () => {
  const verdict = judgeEntry({
    combinations: [
      grid("size=sm", { default: cell(), disabled: cell({ markers: "1,0,0,0,0,0" }) }),
      grid("size=md", {
        default: cell({ height: 200 }),
        disabled: cell({ height: 200, markers: "1,0,0,0,0,0" }),
      }),
    ],
  });
  assert.deepEqual(verdict, { problems: [], stale: [] });
});

test("a failure in a grid nothing used to look at is reported", () => {
  // The shape of both defects the first run found: sound in the first
  // combination, broken in a later one. `DiffViewer` rendered `partial` as
  // `default` under `kind: text` because the *variant* had baked in the state.
  const verdict = judgeEntry({
    combinations: [
      grid("kind=scalar", { default: cell(), partial: cell({ text: "…" }) }),
      grid("kind=text", { default: cell(), partial: cell() }),
    ],
  });
  assert.deepEqual(verdict.problems, [
    'partial: renders exactly what "default" renders (in 1 of 2: kind=text)',
  ]);
});

test("two grids may render alike, and that is never reported", () => {
  // Measured over the whole catalogue before it was decided: a rule of the
  // form "two combinations must not render alike" reports 169 combinations
  // across 25 entries, and it names components that work — `Spinner` at `sm`
  // and `md` is one span whose size is a class, and this signature carries no
  // classes. An earlier issue dropped two rules on the same evidence.
  const verdict = judgeEntry({
    combinations: [
      grid("size=sm", { default: cell(), empty: cell({ text: "" }) }),
      grid("size=md", { default: cell(), empty: cell({ text: "" }) }),
    ],
  });
  assert.deepEqual(verdict, { problems: [], stale: [] });
});

test("a failure in every grid is one problem, counted", () => {
  const verdict = judgeEntry({
    combinations: [
      grid("tone=neutral", { default: cell(), long: cell() }),
      grid("tone=danger", { default: cell(), long: cell() }),
      grid("tone=success", { default: cell(), long: cell() }),
    ],
  });
  assert.deepEqual(verdict.problems, [
    'long: renders exactly what "default" renders (in all 3 combinations)',
    "long: is no larger than default, so nothing about it is long (in all 3 combinations)",
  ]);
});

test("an entry with one grid reads exactly as it did before", () => {
  // Fifty of the ninety-one entries declare no variants. A suffix saying
  // "1 of 1" on the majority of the catalogue is noise, so there is none.
  const verdict = judgeEntry({
    combinations: [grid("", { default: cell(), disabled: cell() })],
  });
  assert.deepEqual(verdict.problems, ['disabled: renders exactly what "default" renders']);
});

test("a record excuses the state in every grid", () => {
  const verdict = judgeEntry({
    undemonstrated: { long: REASON },
    combinations: [
      grid("size=sm", { default: cell(), long: cell() }),
      grid("size=md", { default: cell(), long: cell() }),
    ],
  });
  assert.deepEqual(verdict, { problems: [], stale: [] });
});

test("a record spent by one grid is not stale because another grid is sound", () => {
  // The reconciliation `undemonstrated` needs once a state has one cell per
  // combination. Without it this record is required by the second grid and
  // reported as stale by the first, in the same run.
  const verdict = judgeEntry({
    undemonstrated: { long: REASON },
    combinations: [
      grid("size=sm", { default: cell(), long: cell({ height: 400, text: "much more" }) }),
      grid("size=md", { default: cell(), long: cell() }),
    ],
  });
  assert.deepEqual(verdict, { problems: [], stale: [] });
});

test("a record no grid spends is stale", () => {
  const verdict = judgeEntry({
    undemonstrated: { long: REASON },
    combinations: [
      grid("size=sm", { default: cell(), long: cell({ height: 400, text: "much more" }) }),
      grid("size=md", { default: cell(), long: cell({ height: 400, text: "much more" }) }),
    ],
  });
  assert.deepEqual(verdict.stale, ["long"]);
});

test("more failing grids than can be named are counted rather than listed", () => {
  const verdict = judgeEntry({
    combinations: ["a", "b", "c", "d", "e"].map((name) =>
      grid(
        `tone=${name}`,
        name === "e"
          ? { default: cell(), empty: cell({ text: "x" }) }
          : { default: cell(), empty: cell() },
      ),
    ),
  });
  assert.deepEqual(verdict.problems, [
    'empty: renders exactly what "default" renders (in 4 of 5: tone=a; tone=b; tone=c; …)',
  ]);
});

/* ---- What a cell is described by --------------------------------------- */

test("the value a control carries is part of what makes it a control", () => {
  // The earlier other find, and the one no earlier gate could have made: under
  // `readout: none`, `Progress` drew `default` (62 %), `loading`
  // (indeterminate) and `zero` (0 %) as three cells nothing could tell apart —
  // same tags, same element count, no text. What differs is `aria-valuenow`
  // and `aria-valuetext`, which the description did not read, and the fill
  // width, which is a class and deliberately not read. The first combination
  // prints the figure as text, so it was only ever visible in a combination no
  // gate rendered.
  for (const attribute of ["aria-valuenow", "aria-valuetext"]) {
    assert.ok(
      CONTROL_ATTRIBUTES.includes(attribute as (typeof CONTROL_ATTRIBUTES)[number]),
      `${attribute} is the state of a progressbar, a meter and a slider`,
    );
  }
  // And the description reaches the signature, which is what makes the two
  // cells two states rather than one.
  const bar = (valuenow: string) => cell({ text: "", controls: `DIV:progressbar::::${valuenow}:` });
  assert.notEqual(signature(bar("62")), signature(bar("0")));
  assert.notEqual(signature(bar("62")), signature(bar("")));
});

/* ---- The surface behind a trigger ------------------------------- */

const surface = (over: Partial<CellShape> = {}): CellShape => ({
  text: "A short piece of content.",
  controls: "BUTTON::::",
  tags: "BUTTON,DIV,P",
  elements: 9,
  height: 214,
  clipped: 0,
  ellipsised: 0,
  overflowing: 0,
  markers: "0,0,0,0,0,0",
  paint:
    "div | rgb(29, 41, 57) | rgb(255, 255, 255) | rgb(228, 231, 236) | 14px | 400 | 16px | 12px",
  ...over,
});

test("two panels behind identical triggers are two different cells", () => {
  // The whole of an earlier issue in one assertion. Before it, `minimal`, `long` and
  // `empty` on `/catalog/Popover` were the same button three times and the
  // gate had nothing to compare; the panel is what differs, and combining is
  // what lets it count.
  const trigger = cell({ text: "Open", elements: 2, height: 40 });
  const verdict = judge({
    shapes: matrix({
      default: trigger,
      long: combine(trigger, surface({ text: "A short piece of content.".repeat(12) })),
      empty: combine(trigger, surface({ text: "Nothing here yet", elements: 6 })),
    }),
    blank: [],
  });
  assert.deepEqual(verdict, { problems: [], stale: [] });
});

test("two states whose panels are the same panel are still caught", () => {
  // The failure that survives opening: the cell reads `state` for the trigger
  // and not for what it puts inside. `Sheet` did exactly this — its renderer
  // took `variant` and never `state`, so `long` and `default` were one panel.
  const trigger = cell({ text: "Open", elements: 2, height: 40 });
  const verdict = judge({
    shapes: matrix({
      default: trigger,
      long: combine(trigger, surface()),
      empty: combine(trigger, surface()),
    }),
    blank: [],
  });
  assert.deepEqual(verdict.problems, ['empty: renders exactly what "long" renders']);
});

test("a trigger that opened nothing is a failure, not a pass", () => {
  // The guard that stops `overlay` becoming a way through. A combined shape
  // carries the cell's own content, so a state whose surface never arrived
  // still differs from every closed cell in the matrix — it would sail past
  // the all-pairs rule while proving nothing at all.
  const verdict = judge({
    shapes: matrix({ default: cell(), empty: cell({ text: "Open" }) }),
    blank: [],
    unopened: ["empty"],
  });
  assert.deepEqual(verdict.problems, [
    "empty: is declared behind a trigger, and opening it produced no surface",
  ]);
});

test("combining keeps the state markers of both halves", () => {
  // `DropdownMenu`'s `disabled` is six disabled items inside the menu and an
  // enabled trigger outside it. Summing rather than replacing is what keeps
  // both readable — a rule that looked only at the surface would stop seeing
  // the half that already worked.
  const combined = combine(cell({ markers: "0,0,0,0,0,0" }), surface({ markers: "6,0,0,0,0,0" }));
  assert.equal(combined.markers, "6,0,0,0,0,0");
});

test("combining does not invent an overflow neither half measured", () => {
  // The widest single overflow in a cell is a maximum, not a total: adding a
  // panel's 40px to a trigger's 12px would report 52px of overflow that
  // nothing on screen has.
  const combined = combine(cell({ overflowing: 12 }), surface({ overflowing: 40 }));
  assert.equal(combined.overflowing, 40);
});

test("the long rule still applies through a combined shape", () => {
  // The point of combining rather than swapping. An earlier issue was a `Modal` whose
  // `long` cell was a 188px dialog that could not show the defect it was named
  // after, and a rule that stopped at "the trigger differs" could never have
  // said so. Both rules fire, because both are true of it.
  const trigger = cell({ text: "Open", elements: 2, height: 40 });
  const verdict = judge({
    shapes: matrix({
      default: combine(trigger, surface()),
      long: combine(trigger, surface()),
    }),
    blank: [],
  });
  assert.deepEqual(verdict.problems, [
    'long: renders exactly what "default" renders',
    "long: is no larger than default, so nothing about it is long",
  ]);
});

test("an excuse for one half of a pair does not cover the other half", () => {
  // The gap that hid a 24th state from the earlier count of 37. The duplicate is
  // reported against the *later* cell, so a record written for that one spent
  // itself on a failure whose other half nobody had excused — and the
  // un-excused cell rode along, green. `NotificationCentre` did exactly this:
  // its `loading` bell is byte-for-byte its `empty` one, and removing `empty`'s
  // record is what made it visible.
  const bell = cell({ text: "Notifications" });
  const verdict = judge({
    undemonstrated: { empty: REASON },
    shapes: matrix({ default: cell(), loading: bell, empty: bell }),
    blank: [],
  });
  assert.deepEqual(verdict.problems, ['loading: renders exactly what "empty" renders']);
  // And the record is still spent, so it is not also reported as stale.
  assert.deepEqual(verdict.stale, []);
});

test("a pair the entry excused on both sides stays quiet", () => {
  const bell = cell({ text: "Notifications" });
  const verdict = judge({
    undemonstrated: { loading: REASON, empty: REASON },
    shapes: matrix({ default: cell(), loading: bell, empty: bell }),
    blank: [],
  });
  assert.deepEqual(verdict, { problems: [], stale: [] });
});

/* ---- The surface that varies by combination --------------------- */

/**
 * `Toast`'s four tones, as the page actually reports them.
 *
 * Measured rather than invented, and the measurement is the finding: opening
 * all four in a browser gives one `<li>`, eleven elements, the same two
 * sentences and the same close button in every one of them. Everything
 * `CellShape` carries about a surface is identical across the four, down to
 * the pixel of height. The paint is not.
 */
const toast = (li: string, icon: string): CellShape => ({
  text: "Something happenedA short piece of content.",
  controls: "BUTTON:::::|BUTTON:::::",
  tags: "BUTTON,DIV,LI,SPAN,circle,path,svg",
  elements: 11,
  height: 122,
  clipped: 0,
  ellipsised: 0,
  overflowing: 0,
  markers: "0,0,0,0,0,0",
  paint: [
    `li | rgb(29, 41, 57) | ${li} | rgb(228, 231, 236) | 16px | 400 | 16px | 12px`,
    `span | ${icon} | rgba(0, 0, 0, 0) | rgb(228, 231, 236) | 16px | 400 | 0px | 0px`,
  ].join("\n"),
});

const TONES = {
  "variant=success": toast("rgb(236, 253, 243)", "rgb(3, 152, 85)"),
  "variant=error": toast("rgb(254, 243, 242)", "rgb(217, 45, 32)"),
  "variant=warning": toast("rgb(255, 250, 235)", "rgb(220, 104, 3)"),
  "variant=info": toast("rgb(240, 249, 255)", "rgb(0, 134, 201)"),
};

const opened = (tones: Record<string, CellShape | null>) =>
  Object.entries(tones).map(([variant, surface]) => ({ variant, surface }));

test("four surfaces that differ only in paint are four surfaces", () => {
  assert.deepEqual(judgeVariantSurfaces("default", opened(TONES)), []);
});

test("the shape alone cannot tell the four tones apart", () => {
  // The measurement that decided the design, kept as an assertion because it
  // is the reason this comparison is not `signature`. Keying the earlier gesture
  // pass on the combination and comparing shapes — the smaller change, and the
  // one the issue proposed — would have reported `Toast` as broken.
  const shapes = new Set(Object.values(TONES).map(signature));
  assert.equal(shapes.size, 1);
  assert.equal(new Set(Object.values(TONES).map(appearance)).size, 4);
});

test("catches a component that ignores the variant the cell hands it", () => {
  const flat = { ...TONES, "variant=error": TONES["variant=success"] };
  assert.deepEqual(judgeVariantSurfaces("default", opened(flat)), [
    "default in variant=error: opens exactly the surface variant=success opens. The cell " +
      "reads the variant, so either the component does not, or the two values are the same thing",
  ]);
});

test("catches a trigger that opened nothing, in the combination it happened in", () => {
  // The guard that stops the declaration passing by accident. Without it a
  // combination whose surface never arrived is simply absent from the
  // comparison, and an entry where none of them arrive is green.
  const missing = { ...TONES, "variant=warning": null };
  assert.deepEqual(judgeVariantSurfaces("default", opened(missing)), [
    "default in variant=warning: is declared behind a trigger, and opening it produced no surface",
  ]);
});

test("a surface that differs in content rather than in paint is still two surfaces", () => {
  // Both halves, because a variant may change either. `appearance` is the
  // union of the two and not a swap of one for the other.
  const wordier = { ...TONES, "variant=error": { ...TONES["variant=success"], text: "Failed" } };
  assert.deepEqual(judgeVariantSurfaces("default", opened(wordier)), []);
});

test("every combination is reported, not the first pair that matched", () => {
  const flat = {
    "variant=success": TONES["variant=success"],
    "variant=error": TONES["variant=success"],
    "variant=warning": TONES["variant=success"],
    "variant=info": TONES["variant=info"],
  };
  const problems = judgeVariantSurfaces("default", opened(flat));
  assert.equal(problems.length, 2, problems.join("\n"));
  assert.match(problems[0], /variant=error/);
  assert.match(problems[1], /variant=warning/);
});

test("a combined shape carries the paint of both halves, without repeating it", () => {
  // `combine` merges the surface into its trigger for the state axis, and
  // `paint` is a deduplicated set of lines rather than a string to concatenate:
  // a trigger and a panel painted alike must contribute one line, not two.
  const trigger = cell({ paint: "button | a | b | c | 14px | 500 | 8px | 8px" });
  const panel = surface({ paint: "button | a | b | c | 14px | 500 | 8px | 8px" });
  assert.equal(combine(trigger, panel).paint, trigger.paint);
  assert.equal(
    combine(trigger, surface({ paint: "div | x | y | z | 12px | 400 | 0px | 0px" })).paint.split(
      "\n",
    ).length,
    2,
  );
});

/**
 * `coversCombination` — the page's *open it* hint and the gate's gesture,
 * reading one declaration.
 *
 * The function is small and the reason it is shared is not: the earlier whole
 * bargain is that the reader and the gate cannot describe different sets, and
 * a second implementation on either side is exactly how they start to.
 */
test("no scope covers every combination, which is every entry but one", () => {
  assert.equal(coversCombination(undefined, "mode=input"), true);
  assert.equal(coversCombination({}, "mode=input"), true);
  assert.equal(coversCombination({ only: undefined }, "size=sm,tone=danger"), true);
});

test("a scope admits the values it names and refuses the rest", () => {
  const overlay = { only: { mode: ["picker"] } };
  assert.equal(coversCombination(overlay, "mode=picker"), true);
  assert.equal(coversCombination(overlay, "mode=input"), false);
});

test("a scope reads its own axis out of a multi-axis key", () => {
  const overlay = { only: { mode: ["picker"] } };
  assert.equal(coversCombination(overlay, "size=sm,mode=picker"), true);
  assert.equal(coversCombination(overlay, "size=sm,mode=input"), false);
  // A value containing an `=` still splits at the first one, because that is
  // where `variantKey` put the separator.
  assert.equal(coversCombination({ only: { q: ["a=b"] } }, "q=a=b"), true);
});

test("an axis the combination never mentions cannot exclude it", () => {
  // The single-grid case: an entry with no variants renders one section whose
  // key is the empty string, and a scope must not make that grid invisible —
  // the lint rule refuses such a scope, and this is the half that would have
  // been silent rather than loud if it did not.
  assert.equal(coversCombination({ only: { mode: ["picker"] } }, ""), true);
});
