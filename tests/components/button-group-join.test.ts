import assert from "node:assert/strict";
import test from "node:test";

/**
 * The half of `ButtonGroup` that can be wrong rather than merely ugly.
 *
 * The eight blocks this component was ported from all joined their segments at
 * the call site and all of them did it physically — `rounded-l-lg!
 * rounded-r-none!` on the first button, `rounded-none!` in the middle,
 * `border-r-0` to collapse the shared edge. Not one of those errors in a
 * right-to-left panel. They round the wrong end of the control, and every
 * screenshot anybody takes in English looks correct.
 *
 * So the two claims worth asserting are the two that a browser would not have
 * caught either:
 *
 * - **Nothing here names a physical direction.** `check-logical-properties.mjs`
 *   read only `.tsx` until this component arrived, so this module was the first
 *   place in the repo where a `rounded-l-lg` could sit unseen. The scanner reads
 *   `.ts` now, and this asserts it a second time at the source, because a rule
 *   this file exists to hold should not be proved only somewhere else.
 * - **A lone segment's rounding is exactly the union of a first one's and a last
 *   one's.** That is what makes `:first-child` / `:last-child` safe without a
 *   third rule, and it is the branch block 91 wrote by hand and got wrong: its
 *   last segment's corners were a function of whether a *later sibling* was
 *   about to render.
 */
import {
  joinRules,
  segmentCollapse,
  segmentPosition,
  segmentRadius,
  separatorClearance,
  separatorOrientation,
  SEPARATOR_SLOT,
  type ButtonGroupOrientation,
} from "../../src/components/ui/button-group-join.ts";

const BOTH: ButtonGroupOrientation[] = ["horizontal", "vertical"];

/**
 * Every physical direction Tailwind can express, as it appears in a utility.
 *
 * `-l-` and `-r-` catch `rounded-l-lg` and `border-r-0`; the bounded `ml`/`pr`
 * family catches the margins and paddings; the words catch `text-left` and
 * `origin-right`. Written as one expression rather than a list of exact class
 * names, so a direction this module has never emitted is caught the first time
 * somebody emits it.
 */
const PHYSICAL = /(?:^|[\s:[])-?(?:[mp][lr]|border-[lr]|rounded-[lr]|left|right)(?:-|\b)/;

/* ---- Position -------------------------------------------------------- */

test("a segment knows where it sits, and a lone one is neither end", () => {
  assert.equal(segmentPosition(0, 1), "only");
  assert.equal(segmentPosition(0, 3), "start");
  assert.equal(segmentPosition(1, 3), "middle");
  assert.equal(segmentPosition(2, 3), "end");

  // A group rendered before its children arrive is not an error state; it is a
  // conditional that has not resolved yet, and it must not report a "start".
  assert.equal(segmentPosition(0, 0), "only");
});

/* ---- Radius ---------------------------------------------------------- */

for (const orientation of BOTH) {
  test(`${orientation}: a lone segment is exactly a first one plus a last one`, () => {
    const only = segmentRadius(orientation, "only").split(" ").sort();
    const ends = [
      ...segmentRadius(orientation, "start").split(" "),
      ...segmentRadius(orientation, "end").split(" "),
    ].sort();

    // The invariant the container's two rules rest on. Break it and a group
    // with one segment comes out square on two corners, which is the shape
    // nobody renders in a catalogue cell and everybody renders in a panel.
    assert.deepEqual(only, ends);
  });

  test(`${orientation}: the middle rounds nothing`, () => {
    assert.equal(segmentRadius(orientation, "middle"), "");
  });
}

test("a horizontal group rounds its inline ends and a vertical one its block ends", () => {
  // The half the source never had the chance to get wrong: none of the eight
  // blocks was ever vertical, so nothing in them says which axis the corners
  // belong to. Following the group's own axis is the answer, and following the
  // inline one always would be invisible in every horizontal screenshot.
  assert.equal(segmentRadius("horizontal", "start"), "rounded-s-control");
  assert.equal(segmentRadius("horizontal", "end"), "rounded-e-control");
  assert.equal(segmentRadius("vertical", "start"), "rounded-t-control");
  assert.equal(segmentRadius("vertical", "end"), "rounded-b-control");
});

/* ---- Collapse and clearance ------------------------------------------ */

test("the collapse and the separator's clearance are the same axis, opposite ways", () => {
  // A separator is one pixel wide and every segment is pulled one pixel back,
  // so without this the segment after a separator lands on top of it and — being
  // later in the DOM — paints over it. The rule vanishes, which looks like a
  // component nobody bothered to draw rather than like a margin.
  assert.equal(segmentCollapse("horizontal"), "-ms-px");
  assert.equal(separatorClearance("horizontal"), "me-px");
  assert.equal(segmentCollapse("vertical"), "-mt-px");
  assert.equal(separatorClearance("vertical"), "mb-px");
});

/* ---- Separator ------------------------------------------------------- */

test("a separator runs across the group, and flipping twice is where it started", () => {
  assert.equal(separatorOrientation("horizontal"), "vertical");
  assert.equal(separatorOrientation("vertical"), "horizontal");
  for (const orientation of BOTH) {
    assert.equal(separatorOrientation(separatorOrientation(orientation)), orientation);
  }
});

/* ---- The container's rules ------------------------------------------- */

for (const orientation of BOTH) {
  test(`${orientation}: every rule is aimed at a direct child`, () => {
    for (const rule of joinRules(orientation)) {
      for (const utility of rule.split(" ")) {
        // `>` and nothing else. A descendant selector would reach into a menu
        // that happens to be open inside the group and square its items.
        assert.match(utility, /^\[&>/, `"${utility}" is not scoped to a direct child of the group`);
      }
    }
  });

  test(`${orientation}: nothing emitted names a physical direction`, () => {
    const emitted = [
      ...joinRules(orientation),
      segmentCollapse(orientation),
      separatorClearance(orientation),
      ...(["only", "start", "middle", "end"] as const).map((p) => segmentRadius(orientation, p)),
    ];

    for (const value of emitted) {
      for (const utility of value.split(" ").filter(Boolean)) {
        assert.ok(
          !PHYSICAL.test(utility),
          `"${utility}" names a physical direction; it will be mirrored wrong in Persian`,
        );
      }
    }
  });

  test(`${orientation}: every rule carries the value its own table returns`, () => {
    /**
     * The assertion that pays for the duplication.
     *
     * The rules are written out as whole literal strings because Tailwind reads
     * class names out of the source as text — the first version of `joinRules`
     * assembled `[&>${selector}]:${utility}` and the build emitted **nothing**
     * for the five rules that matter: no radius on either end, no collapse, no
     * clearance. A group with an unbroken border and four square corners, and
     * nothing in the source to explain it.
     *
     * So a value now appears twice, and this is what stops the two copies
     * drifting. Changing the table without changing the sheet is the failure it
     * is here for, and it is the failure that would otherwise be invisible
     * until somebody looked at a rendered corner.
     */
    const rules = joinRules(orientation);
    const carries = (value: string) =>
      assert.ok(
        rules.some((rule) => rule.endsWith(`:${value}`)),
        `no rule emits "${value}", which ${orientation}'s table says it should`,
      );

    carries(segmentRadius(orientation, "start"));
    carries(segmentRadius(orientation, "end"));
    carries(segmentCollapse(orientation));
    carries(separatorClearance(orientation));
  });

  test(`${orientation}: the separator is addressed by its slot, not by position`, () => {
    // Addressing it as "the second child" is the version that breaks the first
    // time a group renders a segment conditionally — which is block 91 exactly.
    const clearance = joinRules(orientation).find((r) => r.includes(SEPARATOR_SLOT));
    assert.ok(clearance, "no rule gives the separator its clearance");
    assert.ok(clearance.includes(separatorClearance(orientation)));
  });
}

test("the two orientations agree on nothing that has an axis", () => {
  const horizontal = joinRules("horizontal");
  const vertical = joinRules("vertical");
  assert.equal(horizontal.length, vertical.length);

  const shared = horizontal.filter((rule) => vertical.includes(rule));
  // What may legitimately be identical is what has no axis at all: squaring
  // every corner, and raising the focused segment. Anything else appearing in
  // both is one orientation's rule leaking into the other, which is the defect
  // that reads as "the vertical variant looks almost right".
  assert.deepEqual(shared, ["[&>*]:rounded-none", "[&>*:focus-visible]:z-raised"]);
});
