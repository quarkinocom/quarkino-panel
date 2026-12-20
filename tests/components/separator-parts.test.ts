import assert from "node:assert/strict";
import test from "node:test";

/**
 * The half of `Separator` that can be wrong rather than merely plain.
 *
 * One claim is worth the file on its own: **content aligned to the start has
 * its rule on the trailing side.** Get it the other way round and the
 * component still renders a label with a line beside it — it simply reads as
 * *end* instead of *start*, in both directions, with no error anywhere. jsdom
 * lays nothing out, so a component test cannot be asked which side the rule
 * ended up on; this can be asked what the decision was.
 *
 * The rest is the two class tables, held to the rules that have scanners
 * behind them only for the strings a scanner cannot see — a table read by
 * `cn()` is data, and every literal in it is a place a token could have been
 * dropped for a hex.
 */
import {
  SEPARATOR_ALIGNS,
  SEPARATOR_VARIANTS,
  separatorContentClass,
  separatorRevealClass,
  separatorRuleClass,
  separatorSegmentClass,
  separatorSegments,
} from "../../src/components/ui/separator-parts.ts";

const ORIENTATIONS = ["horizontal", "vertical"] as const;

test("centred content is a gap in a line, so there is a rule on both sides", () => {
  assert.deepEqual(separatorSegments("center"), { lead: true, trail: true });
});

test("content aligned to the start has its rule after it, not before it", () => {
  // The failure this catches reads as the opposite alignment and nothing else:
  // a heading for what follows becomes a caption for what came before.
  assert.deepEqual(separatorSegments("start"), { lead: false, trail: true });
});

test("content aligned to the end has its rule before it", () => {
  assert.deepEqual(separatorSegments("end"), { lead: true, trail: false });
});

test("every alignment draws at least one rule", () => {
  // A separator that draws no line is not a separator, and the way to get one
  // is a fourth alignment added without touching this function.
  for (const align of SEPARATOR_ALIGNS) {
    const { lead, trail } = separatorSegments(align);
    assert.ok(lead || trail, `"${align}" draws no rule at all`);
  }
});

test("the reveal scales on the axis the rule actually grows along", () => {
  // Two keyframes, and swapping them is invisible in a screenshot: a
  // horizontal rule told to grow on the block axis simply appears, because it
  // is already one pixel tall.
  assert.equal(separatorRevealClass("horizontal"), "animate-separator-reveal-inline");
  assert.equal(separatorRevealClass("vertical"), "animate-separator-reveal-block");
});

test("a rule is a line on one axis and a hair on the other", () => {
  for (const variant of SEPARATOR_VARIANTS) {
    assert.match(
      separatorRuleClass("horizontal", variant),
      /\bw-full\b/,
      `horizontal ${variant} does not span its row`,
    );
    assert.match(
      separatorRuleClass("vertical", variant),
      /\bh-full\b/,
      `vertical ${variant} does not span its column`,
    );
  }
});

test("no rule names a physical inline side", () => {
  // `check-logical-properties.mjs` only reads `.tsx`, so a class string that
  // moved into a `.ts` table moved out of that gate's sight.
  for (const orientation of ORIENTATIONS) {
    for (const variant of SEPARATOR_VARIANTS) {
      assert.doesNotMatch(
        separatorRuleClass(orientation, variant),
        /(?:^|[\s-])(?:border-[lr]|[mp][lr]|text-(?:left|right))\b/,
        `${orientation} ${variant} carries a physical direction`,
      );
    }
  }
});

test("the gradient runs on the axis that does not mirror, or on a symmetric one", () => {
  // `to-r` is kept on the horizontal rule deliberately: the gradient is
  // transparent to colour to transparent, so reflecting it produces the
  // identical line. `to-l` would be the same rule under a name that claims a
  // side, and the vertical one runs on the block axis, which never mirrors.
  assert.match(separatorRuleClass("horizontal", "gradient"), /\bbg-linear-to-r\b/);
  assert.match(separatorRuleClass("vertical", "gradient"), /\bbg-linear-to-b\b/);
  for (const orientation of ORIENTATIONS) {
    assert.match(
      separatorRuleClass(orientation, "gradient"),
      /from-transparent .*to-transparent/,
      "a gradient that does not fade at both ends is not symmetric",
    );
  }
});

test("every treatment draws at one weight and from the same token", () => {
  // The sources drew the dashed and icon rules at `border-b-2` and the solid
  // one at a pixel, which makes the same divider change thickness depending on
  // who assembled it.
  for (const orientation of ORIENTATIONS) {
    for (const variant of SEPARATOR_VARIANTS) {
      const rule = separatorRuleClass(orientation, variant);
      assert.match(rule, /border-strong/, `${orientation} ${variant} is off the strong token`);
      assert.doesNotMatch(rule, /border-[be]-\d/, `${orientation} ${variant} is thicker than 1px`);
    }
  }
});

test("no rule carries a hex or an arbitrary value", () => {
  // `tests/design-system/no-literals` scans `src/components` for exactly this,
  // and it would find these strings — the assertion is here so the table is
  // held to the rule in the file a reader of the table opens.
  for (const orientation of ORIENTATIONS) {
    for (const variant of SEPARATOR_VARIANTS) {
      assert.doesNotMatch(separatorRuleClass(orientation, variant), /#[0-9a-fA-F]{3,8}|\[/);
    }
  }
});

test("a rule segment keeps a floor, so a long label cannot leave a separator with no line", () => {
  // The defect this is about was found by opening the page, and it had passed
  // every gate: a `flex-1` segment has a zero basis and therefore takes no
  // share of the shrinking, so a label long enough to overflow absorbs all of
  // it and the rules come out nought pixels wide.
  assert.match(separatorSegmentClass("horizontal"), /\bmin-w-\d/);
  assert.match(separatorSegmentClass("vertical"), /\bmin-h-\d/);
});

test("the floor is on the axis the rule runs along", () => {
  // A horizontal rule floored on the block axis is a floor on the one
  // dimension that was never going to collapse.
  assert.doesNotMatch(separatorSegmentClass("horizontal"), /\bmin-h-/);
  assert.doesNotMatch(separatorSegmentClass("vertical"), /\bmin-w-/);
});

test("a wrapping label sets itself the way it was aligned", () => {
  assert.equal(separatorContentClass("horizontal", "start"), "text-start");
  assert.equal(separatorContentClass("horizontal", "center"), "text-center");
  assert.equal(separatorContentClass("horizontal", "end"), "text-end");
});

test("a vertical rule's alignment says nothing about how its label sets", () => {
  // `align` runs on the block axis there — top, middle, bottom — and the
  // label's own lines set on the inline one. Wiring one to the other would
  // push a bottom-aligned label's text against the panel's trailing edge for
  // no reason anybody could name.
  for (const align of SEPARATOR_ALIGNS) {
    assert.equal(separatorContentClass("vertical", align), "text-center");
  }
});

test("no alignment sets text to a physical side", () => {
  for (const align of SEPARATOR_ALIGNS) {
    assert.doesNotMatch(separatorContentClass("horizontal", align), /text-(?:left|right)/);
  }
});
