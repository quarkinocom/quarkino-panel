/**
 * The half of `Rating` that can be *silently* wrong.
 *
 * jsdom lays nothing out, so no component test can be asked whether the third
 * star filled — but every one of these can be asked what should have filled,
 * and each function here is a mistake one of the three source blocks made.
 */
import assert from "node:assert/strict";
import test from "node:test";

import {
  faceStep,
  isRatingMarked,
  RATING_FACE_STEPS,
  ratingMax,
  ratingSelection,
  ratingValues,
} from "../../src/components/ui/rating-scale.ts";

test("a scale includes zero and the other two treatments do not", () => {
  // The whole reason the three blocks could not be one range. Zero out of ten
  // is an answer somebody gave; zero stars is the absence of a rating.
  assert.deepEqual(ratingValues("scale", 10), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.deepEqual(ratingValues("star", 5), [1, 2, 3, 4, 5]);
  assert.deepEqual(ratingValues("face", 5), [1, 2, 3, 4, 5]);
});

test("max is the highest value, never the count", () => {
  // A `max` that sometimes meant a count would be off by one exactly where
  // nobody would look — the scale, which is the treatment with eleven marks.
  assert.equal(ratingValues("scale", 10).length, 11);
  assert.equal(ratingValues("star", 10).length, 10);
  assert.equal(ratingValues("star", 10).at(-1), 10);
  assert.equal(ratingValues("scale", 10).at(-1), 10);
});

test("an unusable max produces one mark rather than an empty row", () => {
  // A rating with no marks is not a degenerate rating, it is a labelled empty
  // box — and every caller that produced one did so with an unloaded value.
  assert.deepEqual(ratingValues("star", 0), [1]);
  assert.deepEqual(ratingValues("star", -3), [1]);
  assert.deepEqual(ratingValues("star", Number.NaN), [1]);
  // And the floor is the treatment's own lowest value, not a constant one:
  // a scale that stops at zero is one mark, and flooring it at one would add
  // a second the caller never asked for.
  assert.deepEqual(ratingValues("scale", 0), [0]);
  assert.deepEqual(ratingValues("scale", -3), [0]);
  assert.deepEqual(ratingValues("scale", Number.NaN), [0]);
  // Floored, not rounded: four marks are safe to draw and a fifth is not.
  assert.equal(ratingMax(4.7), 4);
  assert.equal(ratingMax(4.7, 0), 4);
});

test("three faces are the worst, the middle and the best — not the first three", () => {
  // What the source got wrong: it sliced a five-item array, so `max` below
  // five drew the sad end of the ramp and stopped, and `max` above five drew
  // nothing at all past the fifth.
  const count = 3;
  assert.deepEqual(
    Array.from({ length: count }, (_, index) => faceStep(index, count)),
    [0, 2, 4],
  );
});

test("the ramp is sampled across whatever length it is given", () => {
  for (const count of [1, 2, 3, 4, 5, 7, 10, 11, 20]) {
    const steps = Array.from({ length: count }, (_, index) => faceStep(index, count));
    // Never off the ramp.
    assert.ok(
      steps.every((step) => step >= 0 && step < RATING_FACE_STEPS),
      `count ${count} left the ramp: ${steps.join(",")}`,
    );
    // Monotonic, which is the property that matters: a ramp that goes
    // backwards anywhere is a row where a happier face means a lower score.
    for (let index = 1; index < steps.length; index++) {
      assert.ok(steps[index] >= steps[index - 1], `count ${count} went backwards at ${index}`);
    }
    if (count > 1) {
      // And it spans the ramp rather than sitting in the middle of it.
      assert.equal(steps[0], 0);
      assert.equal(steps.at(-1), RATING_FACE_STEPS - 1);
    }
  }
});

test("a single face takes the middle, which claims nothing about it", () => {
  assert.equal(faceStep(0, 1), 2);
  assert.equal(faceStep(0, 0), 2);
  assert.equal(faceStep(Number.NaN, 5), 2);
});

test("a position outside the row is held inside it rather than leaving the ramp", () => {
  assert.equal(faceStep(-4, 5), 0);
  assert.equal(faceStep(99, 5), RATING_FACE_STEPS - 1);
});

test("stars accumulate and faces and numbers do not", () => {
  // Three stars means three. Face three does not mean faces one and two as
  // well, and neither does the number seven.
  assert.equal(isRatingMarked("star", 1, 3), true);
  assert.equal(isRatingMarked("star", 3, 3), true);
  assert.equal(isRatingMarked("star", 4, 3), false);

  assert.equal(isRatingMarked("face", 1, 3), false);
  assert.equal(isRatingMarked("face", 3, 3), true);
  assert.equal(isRatingMarked("scale", 0, 7), false);
  assert.equal(isRatingMarked("scale", 7, 7), true);
});

test("nothing given lights nothing, and zero is not nothing", () => {
  // The distinction the nullable parameter exists for: on a 0-10 scale `0` is
  // a score somebody chose and `null` is a rating nobody has given.
  assert.equal(isRatingMarked("scale", 0, null), false);
  assert.equal(isRatingMarked("scale", 0, 0), true);
  assert.equal(isRatingMarked("star", 1, null), false);
  assert.equal(isRatingMarked("star", 1, Number.NaN), false);
});

test("a value off the scale reads as no selection rather than snapping", () => {
  // Snapping would draw — and announce — a rating the caller never set, which
  // is the failure mode of every control that quietly corrects its own input.
  const stars = ratingValues("star", 5);
  assert.equal(ratingSelection(3, stars), 3);
  assert.equal(ratingSelection(7, stars), null);
  assert.equal(ratingSelection(0, stars), null);
  assert.equal(ratingSelection(2.5, stars), null);
  assert.equal(ratingSelection(null, stars), null);
  assert.equal(ratingSelection(undefined, stars), null);

  // And zero *is* on a scale, so the same input is a selection there.
  assert.equal(ratingSelection(0, ratingValues("scale", 10)), 0);
});
