/**
 * The `undemonstrated` record, proved in both directions.
 *
 * The rule the catalogue had until now was "the matrix is rendered from the
 * declaration, so no entry can skip an axis". True, and it stops one step
 * short: nothing checked that a cell labelled `overflow` overflows, or that a
 * cell labelled `long` is long. Measured across the 90 entries, **37 of the
 * 291 checkable declarations rendered something indistinguishable from another
 * cell in their own matrix** — including three field controls that ignore
 * `field.readOnly` and a `Section` whose `zero` branch was unreachable.
 *
 * The claim itself is settled in `e2e/catalogue.spec.ts`, because a rendered
 * cell is the only thing that can settle it. What is settled here is the shape
 * of the record — and, as with `formControl.notApplicable`, the second half is
 * the half that matters: an escape hatch is only worth having if it cannot
 * quietly become the way every entry opts out.
 */
import test from "node:test";
import assert from "node:assert/strict";

import { checkUndemonstrated, LIVE_ONLY_STATES } from "../../scripts/catalog-rules.mjs";
import { catalogMeta } from "../../src/catalog/meta.ts";

interface Entry {
  name: string;
  states: string[];
  undemonstrated?: Record<string, unknown>;
}

const entry = (over: Partial<Entry> = {}): Entry => ({
  name: "Probe",
  states: ["default", "long", "empty"],
  ...over,
});

const REASON = "The panel is inside the panel, and the cell renders the trigger shut.";

/* ---- What it must accept ---------------------------------------------- */

test("an entry that records nothing passes", () => {
  assert.deepEqual(checkUndemonstrated(entry()), []);
});

test("a declared state recorded with a real reason passes", () => {
  assert.deepEqual(checkUndemonstrated(entry({ undemonstrated: { long: REASON } })), []);
});

/* ---- What it must catch ----------------------------------------------- */

test("catches a record with no reason behind it", () => {
  // The same four "reasons" the form-control rule refuses, and for the same
  // reason: each passes a non-empty check and tells the next reader nothing.
  for (const reason of ["", "   ", "n/a", "cannot be shown"]) {
    assert.match(
      checkUndemonstrated(entry({ undemonstrated: { long: reason } })).join("\n"),
      /records "long" as undemonstrated without saying why/,
      `"${reason}" was accepted as a reason`,
    );
  }
});

test("catches a record for a state the entry does not declare", () => {
  // This is what stays behind when the fix removes the *state* rather than the
  // record — an exemption for a cell that no longer exists, which nothing in
  // the browser can report because there is nothing to render.
  assert.match(
    checkUndemonstrated(entry({ undemonstrated: { overflow: REASON } })).join("\n"),
    /records "overflow" as undemonstrated but does not declare it/,
  );
});

test("catches a record for a state that is not a state at all", () => {
  assert.match(
    checkUndemonstrated(
      entry({ states: ["default", "hovered"], undemonstrated: { hovered: REASON } }),
    ).join("\n"),
    /which is not a state/,
  );
});

for (const state of LIVE_ONLY_STATES) {
  test(`catches a record for ${state}, which nothing was ever going to check`, () => {
    // A record here reads as a confession and is not one: the catalogue labels
    // these cells "try it" and the browser gate skips them, so an exemption
    // would be an admission of a failure that cannot happen.
    const live = entry({ states: ["default", state], undemonstrated: { [state]: REASON } });
    assert.match(checkUndemonstrated(live).join("\n"), /no cell can demonstrate it/);
  });
}

test("a bad record fails once per fault, not once in total", () => {
  // Both faults at once: not declared, and no reason. A rule that stops at the
  // first is a rule somebody fixes twice.
  const problems = checkUndemonstrated(entry({ undemonstrated: { overflow: "n/a" } }));
  assert.equal(problems.length, 2, problems.join("\n"));
});

/* ---- Against the real catalogue --------------------------------------- */

test("every entry in the catalogue satisfies the rule", () => {
  const problems = catalogMeta.flatMap((each) => checkUndemonstrated(each));
  assert.deepEqual(problems, [], problems.join("\n"));
});

test("the records that exist name a reason or an issue", () => {
  // A spot check with teeth. These are the two the count came from, and a
  // record that lost its sentence would still pass the length check above if
  // somebody replaced it with an equally long nothing.
  const recorded = catalogMeta.filter((each) => each.undemonstrated);
  assert.ok(recorded.length > 0, "nothing is recorded, so this rule guards nothing");
  for (const each of recorded) {
    for (const [state, reason] of Object.entries(each.undemonstrated ?? {})) {
      assert.ok(
        /#\d+/.test(reason) || reason.split(/\s+/).length >= 8,
        `${each.name}.${state} records neither an issue nor a sentence: "${reason}"`,
      );
    }
  }
});
