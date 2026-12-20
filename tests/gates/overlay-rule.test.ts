/**
 * The `overlay` declaration, proved in both directions.
 *
 * An earlier issue measured every declared state of all 90 entries in a browser and found
 * 37 that rendered something indistinguishable from another cell in their own
 * matrix. **23 of them were one shape**: the state is real, the cell sets it
 * correctly, and it lives inside a menu, panel, dialog or window that the
 * catalogue never opens. `/catalog/Popover` drew the same "Open" button under
 * four headings.
 *
 * The earlier answer is not to flatten those surfaces onto the page — an open
 * `Modal` puts `aria-hidden="true"` on the application root, and an open
 * popper is `position: fixed` and lands on its neighbours — but to declare
 * which states live behind the trigger, hint *open it* on exactly those cells,
 * and have `e2e/catalogue.spec.ts` open exactly those before measuring.
 *
 * One declaration feeding both is the whole point, and it is why this rule
 * exists rather than a list in the spec file: `NOT_A_PRIMITIVE` at the top of
 * `catalog-rules.mjs` is this repo's own record of what happens when a set is
 * kept in two places, and the two copies disagreed within one issue.
 */
import test from "node:test";
import assert from "node:assert/strict";

import { checkOverlay, LIVE_ONLY_STATES, OVERLAY_GESTURES } from "../../scripts/catalog-rules.mjs";
import { catalogMeta } from "../../src/catalog/meta.ts";

interface Entry {
  name: string;
  states: string[];
  variants?: Record<string, string[]>;
  overlay?: {
    open: string;
    states?: string[];
    variantBorne?: string;
    only?: Record<string, string[]>;
  };
  undemonstrated?: Record<string, string>;
}

const entry = (over: Partial<Entry> = {}): Entry => ({
  name: "Probe",
  states: ["default", "long", "empty"],
  overlay: { open: "click", states: ["long", "empty"] },
  ...over,
});

/**
 * The other axis: one state, several combinations, and a surface that
 * differs between them rather than between states. `Toast` is the entry.
 */
const borne = (over: Partial<Entry> = {}): Entry =>
  entry({
    states: ["default"],
    variants: { variant: ["success", "error", "warning", "info"] },
    overlay: { open: "click", variantBorne: "default" },
    ...over,
  });

/* ---- What it must accept ---------------------------------------------- */

test("an entry with no overlay passes", () => {
  assert.deepEqual(checkOverlay({ name: "Probe", states: ["default"] }), []);
});

test("declared states behind a click pass", () => {
  assert.deepEqual(checkOverlay(entry()), []);
});

for (const gesture of OVERLAY_GESTURES) {
  test(`"${gesture}" is a gesture the gate can perform`, () => {
    assert.deepEqual(checkOverlay(entry({ overlay: { open: gesture, states: ["long"] } })), []);
  });
}

test("an entry may open some states and leave the rest on the trigger", () => {
  // `Combobox` is the real one: `filled`, `invalid`, `required`, `overflow`
  // and `disabled` are all visible on the closed control, and only the four
  // the fetcher decides are inside the listbox.
  const mixed = entry({
    states: ["default", "filled", "disabled", "loading", "empty"],
    overlay: { open: "click", states: ["loading", "empty"] },
  });
  assert.deepEqual(checkOverlay(mixed), []);
});

/* ---- What it must catch ----------------------------------------------- */

/**
 * The example this test used to use was `hover`, and an earlier issue made it performable.
 *
 * Worth leaving the scar rather than swapping the word quietly: the list is
 * open, a gesture joins it when something in the catalogue needs it, and the
 * rule is that the *page* and the *gate* cannot describe different sets. What
 * a made-up gesture must never do is pass — a declaration nothing can carry
 * out puts a hint on the page in front of a surface nobody can reach.
 */
test("catches a gesture nothing can perform", () => {
  assert.match(
    checkOverlay(entry({ overlay: { open: "double-click", states: ["long"] } })).join("\n"),
    /which is not a gesture the gate can perform/,
  );
});

test("catches an overlay with nothing behind it", () => {
  // An entry whose states are all on the trigger has no surface to open, and a
  // declaration that opens nothing would still put *open it* on the page.
  assert.match(
    checkOverlay(entry({ overlay: { open: "click", states: [] } })).join("\n"),
    /declares an overlay and no states behind it/,
  );
});

test("catches a state behind the trigger that the entry does not declare", () => {
  // What stays behind when the fix removes the *state* and not the
  // declaration: the page hints at a cell that does not exist, and the gate is
  // told to open one it cannot find.
  assert.match(
    checkOverlay(entry({ overlay: { open: "click", states: ["overflow"] } })).join("\n"),
    /but does not declare it/,
  );
});

test("catches a state that is not a state at all", () => {
  assert.match(
    checkOverlay(
      entry({ states: ["default", "opened"], overlay: { open: "click", states: ["opened"] } }),
    ).join("\n"),
    /which is not a state/,
  );
});

test("catches default being put behind the trigger", () => {
  // The baseline the `long` and `overflow` rules measure against has to be
  // like for like. Fold an open panel into it and both become true by accident
  // for every cell that is not opened.
  assert.match(
    checkOverlay(entry({ overlay: { open: "click", states: ["default"] } })).join("\n"),
    /It is the baseline the long and overflow rules measure against/,
  );
});

for (const state of LIVE_ONLY_STATES) {
  test(`catches ${state} being put behind the trigger`, () => {
    // Opening a surface says nothing about a state that belongs to the pointer,
    // and the gate skips these either way — so a declaration here is a claim
    // nobody was ever going to check.
    const live = entry({
      states: ["default", state],
      overlay: { open: "click", states: [state] },
    });
    assert.match(checkOverlay(live).join("\n"), /no cell can demonstrate it either way/);
  });
}

test("catches a state that is both opened and excused", () => {
  // The contradiction an earlier issue replaces: a surface the gate opens is a surface the
  // gate can see, so a record saying it cannot be seen is now false. Left
  // unchecked, the two would coexist and the record would silence the failure.
  assert.match(
    checkOverlay(
      entry({
        undemonstrated: { long: "The body is inside the panel, and the cell renders a trigger." },
      }),
    ).join("\n"),
    /both opens "long" and records it as undemonstrated/,
  );
});

test("a bad declaration fails once per fault, not once in total", () => {
  const problems = checkOverlay(
    entry({ overlay: { open: "double-click", states: ["overflow", "default"] } }),
  );
  assert.equal(problems.length, 3, problems.join("\n"));
});

/* ---- The variant axis ------------------------------------------ */

test("a surface that differs by combination passes", () => {
  assert.deepEqual(checkOverlay(borne()), []);
});

test("default is allowed on this axis, where it is forbidden on the other", () => {
  // Not an inconsistency, and it is the whole reason this is a second field.
  // `overlay.states` folds the surface into the cell and compares it with the
  // entry's other states, so a `default` with a panel in it makes `long` and
  // `overflow` true by accident. A variant-borne surface is compared only
  // against itself in the other combinations, and there is no baseline in that
  // comparison to spoil.
  const problems = checkOverlay(borne());
  assert.deepEqual(problems, [], problems.join("\n"));
  assert.match(
    checkOverlay(borne({ overlay: { open: "click", states: ["default"] } })).join("\n"),
    /It is the baseline the long and overflow rules measure against/,
  );
});

test("an entry may declare both axes at once", () => {
  const both = entry({
    states: ["default", "long", "empty"],
    variants: { size: ["sm", "md"] },
    overlay: { open: "click", states: ["long", "empty"], variantBorne: "default" },
  });
  assert.deepEqual(checkOverlay(both), []);
});

test("catches a variant-borne state the entry does not declare", () => {
  assert.match(
    checkOverlay(borne({ overlay: { open: "click", variantBorne: "empty" } })).join("\n"),
    /but does not declare it/,
  );
});

test("catches a variant-borne state that is not a state at all", () => {
  assert.match(
    checkOverlay(borne({ overlay: { open: "click", variantBorne: "raised" } })).join("\n"),
    /which is not a state/,
  );
});

for (const state of LIVE_ONLY_STATES) {
  test(`catches ${state} declared as variant-borne`, () => {
    const live = borne({
      states: ["default", state],
      overlay: { open: "click", variantBorne: state },
    });
    assert.match(checkOverlay(live).join("\n"), /no cell can demonstrate it either way/);
  });
}

test("catches a variant-borne state that is also excused", () => {
  // The same bargain an earlier issue struck, on the second axis: a surface the gate opens
  // is a surface the gate can see, so the two cannot both be true.
  assert.match(
    checkOverlay(
      borne({
        undemonstrated: { default: "The toast is raised by the button and is not on the page." },
      }),
    ).join("\n"),
    /both opens "default" in every combination and records it as undemonstrated/,
  );
});

test("catches a state declared on both axes", () => {
  // Two comparisons over one measurement, on different terms. Nothing needs
  // both, and an entry claiming both is making two claims that read better as
  // two states.
  assert.match(
    checkOverlay(
      entry({
        variants: { size: ["sm", "md"] },
        overlay: { open: "click", states: ["long"], variantBorne: "long" },
      }),
    ).join("\n"),
    /Pick one: the first compares it against this entry's other states/,
  );
});

test("catches a variant-borne surface with only one grid to compare", () => {
  // The rule that stops the whole declaration passing by construction: a set
  // of one is held apart from nothing, and would be green for any component.
  assert.match(
    checkOverlay(borne({ variants: {} })).join("\n"),
    /renders 1\. There is nothing to hold apart/,
  );
  assert.match(
    checkOverlay(borne({ variants: { variant: ["info"] } })).join("\n"),
    /renders 1\. There is nothing to hold apart/,
  );
});

test("an overlay that declares neither axis is still caught", () => {
  assert.match(
    checkOverlay(entry({ overlay: { open: "click" } })).join("\n"),
    /declares an overlay and no states behind it/,
  );
});

/* ---- Against the real catalogue --------------------------------------- */

test("every entry in the catalogue satisfies the rule", () => {
  const problems = catalogMeta.flatMap((each) => checkOverlay(each));
  assert.deepEqual(problems, [], problems.join("\n"));
});

test("the declaration is carried by the entries measured earlier", () => {
  // A spot check with teeth, and the reason it is worth having: this rule
  // guards nothing at all if no entry uses the field, which is exactly the
  // state the repo would be in if a rebase dropped the declarations and kept
  // the rule.
  const declaring = catalogMeta.filter((each) => each.overlay);
  assert.ok(declaring.length >= 13, `only ${declaring.length} entries declare an overlay`);

  const behind = declaring.reduce((total, each) => total + (each.overlay?.states?.length ?? 0), 0);
  assert.ok(behind >= 20, `only ${behind} states are declared behind a trigger`);

  // And the second axis, for the same reason: a rule no entry exercises is a
  // rule a rebase can drop without anything noticing. `Toast` is the one entry
  // today, and an earlier issue re-measured the candidates rather than trusting the list.
  const variantBorne = catalogMeta.filter((each) => each.overlay?.variantBorne);
  assert.ok(
    variantBorne.length >= 1,
    "no entry declares a variant-borne surface, so the rule guards nothing",
  );
  for (const each of variantBorne) {
    const combinations = Object.values(each.variants ?? {}).reduce(
      (total, values) => total * values.length,
      1,
    );
    assert.ok(combinations > 1, `${each.name} has ${combinations} combination to hold apart`);
  }

  // And the shape of the answer: nothing that opens a surface still claims it
  // cannot be seen.
  for (const each of declaring) {
    for (const state of each.overlay?.states ?? []) {
      assert.ok(
        !(state in (each.undemonstrated ?? {})),
        `${each.name}.${state} is both opened and excused`,
      );
    }
  }
});

/**
 * `only` — the sixth instance of the gap, and the first that says a
 * combination has **no** surface rather than which one to open.
 *
 * `TimePicker` is the entry that needed it: `mode=picker` is a trigger over a
 * popover and `mode=input` is the platform's own `<input type="time">`, whose
 * wheel belongs to the browser and is not in this page's DOM. The gate hunting
 * for a trigger in that grid does not fail fast — it spends the whole 42-second
 * budget waiting for one and then reports a timeout, which is a worse sentence
 * than the truth.
 *
 * Held to the same bargain as every other escape here: the axes and values
 * must be real, and a clause that excludes nothing fails the build.
 */
test("a scope naming an axis the entry does not declare is stale, not passing", () => {
  const failures = checkOverlay(
    entry({
      variants: { mode: ["picker", "input"] },
      overlay: { open: "click", states: ["long"], only: { size: ["sm"] } },
    }),
  );
  assert.equal(failures.length, 1);
  assert.match(failures[0], /not a variant it declares/);
});

test("a scope naming a value the axis does not offer is stale too", () => {
  const failures = checkOverlay(
    entry({
      variants: { mode: ["picker", "input"] },
      overlay: { open: "click", states: ["long"], only: { mode: ["wheel"] } },
    }),
  );
  assert.equal(failures.length, 1);
  assert.match(failures[0], /does not offer/);
});

test("a scope that excludes nothing is refused", () => {
  // Otherwise this is the quiet way out: write `only` naming everything, and
  // the declaration reads as considered while checking exactly what it did
  // before. The `PILLS` and `a11y-suppressions` rule, one surface over.
  const failures = checkOverlay(
    entry({
      variants: { mode: ["picker", "input"] },
      overlay: { open: "click", states: ["long"], only: { mode: ["picker", "input"] } },
    }),
  );
  assert.equal(failures.length, 1);
  assert.match(failures[0], /excludes nothing/);
});

test("a scope that names a real axis and excludes something passes", () => {
  assert.deepEqual(
    checkOverlay(
      entry({
        variants: { mode: ["picker", "input"] },
        overlay: { open: "click", states: ["long"], only: { mode: ["picker"] } },
      }),
    ),
    [],
  );
});

test("an entry with no scope is untouched, which is every entry but one", () => {
  assert.deepEqual(checkOverlay(entry({ variants: { mode: ["picker", "input"] } })), []);
});
