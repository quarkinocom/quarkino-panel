/**
 * Which marks a rating draws, which of them are lit, and which face sits at a
 * given step of the ramp.
 *
 * Split out of `rating.tsx` for the reason `progress-value.ts`,
 * `stepper-reach.ts` and the rest were: this is the half that can be
 * *silently* wrong. Every function here is a function of numbers, so
 * `tests/components/rating-scale.test.ts` can feed it every way of being
 * wrong without a browser, a locale or a layout — and jsdom lays nothing out,
 * so arithmetic left inside the component is arithmetic no test can hold.
 *
 * Three things live here and each one is a mistake the source blocks made:
 *
 * - **Where the scale starts.** The numeric treatment runs 0–10 and the other
 *   two run 1–5. Zero stars is not a rating, it is the absence of one; zero on
 *   a 0–10 scale is an answer somebody gave. Folding the two into one range
 *   loses a real value at one end or invents one at the other.
 * - **How a face is chosen.** The source sliced a five-item array, so `max`
 *   above five drew nothing and `max` below five drew the sad end of the ramp
 *   and stopped. A sentiment ramp is a *ramp*: three faces are the worst, the
 *   middle and the best, not the first three.
 * - **What "marked" means.** Stars accumulate — three stars means three — and
 *   faces and numbers do not: face three does not imply faces one and two.
 *   One predicate, and the treatment decides which reading it takes.
 *
 * **There is no direction fact here, and that is deliberate.** The items are
 * flex siblings in value order, so `dir` puts the first one at the inline
 * start on its own, and the arrow keys are Radix's roving-focus group reading
 * the `DirectionProvider` the root layout mounts. The source hand-rolled that
 * keyboard handling with `ArrowRight` hard-wired to *increment*, which runs
 * the scale backwards in Persian — the one defect in these three blocks that
 * no screenshot taken in English would ever show.
 */

/** The mark a rating draws. */
export type RatingShape = "star" | "face" | "scale";

/**
 * How many faces the sentiment ramp has.
 *
 * Five, because that is how many distinguishable sentiments a row of glyphs
 * can carry — and because a ramp with more steps than the reader can tell
 * apart is a scale pretending to be finer than it is. `rating.tsx` holds the
 * glyphs; this holds the count, so the sampling below cannot disagree with the
 * list it is sampling.
 */
export const RATING_FACE_STEPS = 5;

/**
 * A usable `max`, whatever the caller passed.
 *
 * Floored rather than rounded: `max={4.7}` means four marks are safe to draw
 * and a fifth is not.
 *
 * `floor` is the lowest value the treatment offers, and it is a parameter
 * rather than a constant `1` because that was wrong once already: flooring
 * every `max` at one guarantees a mark for stars and adds a **second** one to
 * a scale, whose lowest value is zero. What has to be guaranteed is that the
 * row is not empty — a rating with no marks is a labelled empty box, and every
 * caller that produced one did so by handing over an unloaded `undefined` —
 * and "not empty" is `max >= floor`, not `max >= 1`.
 */
export function ratingMax(max: number, floor: number = 1): number {
  if (!Number.isFinite(max)) return floor;
  return Math.max(floor, Math.floor(max));
}

/**
 * The values this rating offers, in the order they are drawn.
 *
 * `scale` includes zero and the other two do not, which is the whole of the
 * function. `max` is the *highest value* in both cases rather than the count,
 * so `max={10}` on a scale is eleven marks and on stars is ten — that is what
 * "out of ten" means to the person reading it, and a component whose `max`
 * sometimes meant a count would be off by one exactly where it is hardest to
 * notice.
 */
export function ratingValues(shape: RatingShape, max: number): number[] {
  const from = ratingFloor(shape);
  const top = ratingTop(shape, max);
  return Array.from({ length: top - from + 1 }, (_, index) => from + index);
}

/**
 * The highest value this rating offers — the last mark, and the number every
 * mark's reading is "out of".
 *
 * A function of its own rather than the end of {@link ratingValues}, so the
 * component asks the scale for it instead of reading it off a list by index.
 */
export function ratingTop(shape: RatingShape, max: number): number {
  return ratingMax(max, ratingFloor(shape));
}

/** The lowest value a treatment offers: a scale answers zero, stars and faces start at one. */
function ratingFloor(shape: RatingShape): number {
  return shape === "scale" ? 0 : 1;
}

/**
 * Which face sits at a position on the ramp — `0` the unhappiest,
 * `RATING_FACE_STEPS - 1` the happiest.
 *
 * Sampled across the whole ramp rather than indexed into it, so a rating of
 * three faces is worst / middle / best and one of ten faces walks the ramp in
 * pairs. The result is monotonic in `position` for every `count`, which is the
 * property that matters and the one the test holds: a ramp that goes backwards
 * anywhere is a row where a happier face means a lower score.
 *
 * A single face has no ramp to sit on, so it takes the middle: it is the only
 * answer that does not claim the caller's one option is either good or bad.
 */
export function faceStep(position: number, count: number): number {
  const last = RATING_FACE_STEPS - 1;
  if (!Number.isFinite(position) || !Number.isFinite(count)) return Math.round(last / 2);
  if (count <= 1) return Math.round(last / 2);
  const held = Math.min(Math.max(position, 0), count - 1);
  return Math.min(last, Math.max(0, Math.round((held / (count - 1)) * last)));
}

/**
 * Whether one mark is lit, given what is currently being shown.
 *
 * `shown` is the hover or focus preview when there is one and the chosen value
 * otherwise, and `null` when the rating holds nothing — which is not the same
 * as zero, and is why the parameter is nullable rather than defaulting to `0`.
 * On a 0–10 scale, `0` lights the first mark and `null` lights none.
 */
export function isRatingMarked(shape: RatingShape, item: number, shown: number | null): boolean {
  if (shown === null || !Number.isFinite(shown)) return false;
  return shape === "star" ? item <= shown : item === shown;
}

/**
 * The value to treat as chosen, given what the caller handed over.
 *
 * A value that is not one of the marks reads as **no selection** rather than
 * snapping to the nearest one. Snapping would draw — and announce — a rating
 * the caller never set, which is the failure mode of every control that
 * quietly corrects its own input; the honest report of `value={7}` on a
 * five-star rating is that nothing is selected, and the caller can see it.
 */
export function ratingSelection(
  value: number | null | undefined,
  values: readonly number[],
): number | null {
  if (value === null || value === undefined || !Number.isFinite(value)) return null;
  return values.includes(value) ? value : null;
}
