/**
 * `AspectRatio`'s arithmetic, held where a test can reach it.
 *
 * `.test.ts`, not `.test.tsx`: this module never touches a DOM, and the
 * extension is what decides which environment it runs in. The component around
 * it is four elements and a class string — the part that can be *wrong* is all
 * here.
 */
import test from "node:test";
import assert from "node:assert/strict";

import {
  aspectRatioValue,
  DEFAULT_ASPECT_RATIO,
  NAMED_RATIOS,
  type AspectRatioProp,
} from "../../src/components/ui/aspect-ratio-value.ts";

const SIXTEEN_NINE = 16 / 9;

test("a named ratio resolves to its fraction", () => {
  assert.equal(aspectRatioValue("1:1"), 1);
  assert.equal(aspectRatioValue("4:3"), 4 / 3);
  assert.equal(aspectRatioValue("3:2"), 1.5);
  assert.equal(aspectRatioValue("16:9"), SIXTEEN_NINE);
  assert.equal(aspectRatioValue("21:9"), 21 / 9);
});

test("every named ratio is a usable landscape-or-square number", () => {
  // The union is only as good as the strings behind it. A typo in one entry
  // would give a name that parses to NaN and silently falls back — this is
  // what stops that being invisible.
  for (const name of NAMED_RATIOS) {
    const value = aspectRatioValue(name);
    assert.ok(Number.isFinite(value), `${name} did not resolve to a finite number`);
    assert.ok(value >= 1, `${name} resolved to ${value}, which is taller than it is wide`);
  }
});

test("a number is passed through, including a portrait one", () => {
  // Portrait has no name on purpose; it has to work as a number or the
  // decision not to name it is a missing feature instead.
  assert.equal(aspectRatioValue(3 / 4), 0.75);
  assert.equal(aspectRatioValue(2.35), 2.35);
});

test("nothing at all is the default", () => {
  assert.equal(aspectRatioValue(), SIXTEEN_NINE);
  assert.equal(aspectRatioValue(DEFAULT_ASPECT_RATIO), SIXTEEN_NINE);
});

/**
 * The reason this file exists.
 *
 * Every one of these reaches CSS as an invalid `aspect-ratio`, which is
 * dropped, which leaves a block box with no height — the content disappears and
 * nothing reports it. `ratio={media.width / media.height}` produces the first
 * three of them from one missing field.
 */
test("an unusable ratio falls back rather than collapsing the box", () => {
  const unusable: AspectRatioProp[] = [
    Number.NaN, // height was undefined
    0, // height was 0 and the divide never happened
    Number.POSITIVE_INFINITY, // width / 0
    -1.5, // the subtraction ran the wrong way
    Number.NEGATIVE_INFINITY,
  ];

  for (const ratio of unusable) {
    assert.equal(
      aspectRatioValue(ratio),
      SIXTEEN_NINE,
      `${String(ratio)} did not fall back to the default`,
    );
  }
});

test("a string TypeScript never checked falls back too", () => {
  // A ratio read from a manifest or spread from untyped props is a `string` at
  // runtime whatever the union claims, so the guard has to cover the shapes the
  // type says cannot happen.
  const notRatios = ["", "16", "16:0", "sixteen:nine", "0:9", "16:9:2", ":"];

  for (const ratio of notRatios) {
    assert.equal(
      aspectRatioValue(ratio as AspectRatioProp),
      SIXTEEN_NINE,
      `"${ratio}" did not fall back to the default`,
    );
  }
});

test("a ratio with room around the numbers still parses", () => {
  // `Number(" 16 ")` is 16, and a value that arrives from a config file with a
  // space in it should reserve the box the author meant rather than the
  // fallback. Asserted so the trimming is a decision and not an accident of
  // which coercion this happens to use.
  assert.equal(aspectRatioValue(" 16 : 9 " as AspectRatioProp), SIXTEEN_NINE);
});
