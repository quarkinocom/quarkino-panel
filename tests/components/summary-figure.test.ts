import assert from "node:assert/strict";
import test from "node:test";

/**
 * The two halves of a summary strip that are wrong *silently*.
 *
 * A reading of zero rendered as an absence makes a working system look broken,
 * and a share drawn from a denominator that cannot support one draws a
 * plausible width rather than throwing. Neither is visible in jsdom, which
 * lays nothing out, and neither is visible in a screenshot, where a full-width
 * rail is exactly what 100 % looks like.
 */
import {
  isTimeUnit,
  shareFraction,
  stripHasFailures,
  summaryReading,
  type SummaryFigure,
} from "../../src/components/ui/summary-figure.ts";

const figure = (over: Partial<SummaryFigure> = {}): SummaryFigure => ({
  key: "k",
  label: "Label",
  value: 12,
  ...over,
});

/* ---- the three readings ---------------------------------------------- */

test("a number is a reading", () => {
  assert.equal(summaryReading(figure({ value: 12 })), "value");
});

test("zero is a reading and not an absence", () => {
  // `ux` and `analytics` make this the same point: "0 overdue" is a working
  // system reporting, and rendering it the way an unresolved figure is
  // rendered turns a good answer into a card that looks broken.
  assert.equal(summaryReading(figure({ value: 0 })), "value");
});

test("a null value is unavailable, which is neither zero nor a failure", () => {
  assert.equal(summaryReading(figure({ value: null })), "unavailable");
});

test("a non-finite value is unavailable rather than drawn", () => {
  // JSON has no NaN, but a fork mapping a payload can produce one — and
  // `formatNumber(NaN)` renders the word "NaN" in the card.
  assert.equal(summaryReading(figure({ value: Number.NaN })), "unavailable");
  assert.equal(summaryReading(figure({ value: Number.POSITIVE_INFINITY })), "unavailable");
});

test("error wins over everything, because a failed resolver has no value to be zero", () => {
  assert.equal(summaryReading(figure({ value: 0, error: true })), "failed");
  assert.equal(summaryReading(figure({ value: null, error: true })), "failed");
});

/* ---- the strip's own partial ------------------------------------------ */

test("a strip with every figure resolved is not partial", () => {
  assert.equal(stripHasFailures([figure(), figure({ key: "b", value: 0 })]), false);
});

test("one failed figure makes the strip partial", () => {
  assert.equal(stripHasFailures([figure(), figure({ key: "b", error: true })]), true);
});

test("an unavailable figure is not a failure", () => {
  // The server answered and had nothing to report for it. That is a different
  // claim from "we could not fetch it", and only the second one is partial.
  assert.equal(stripHasFailures([figure({ value: null })]), false);
});

test("an empty strip has no failures", () => {
  assert.equal(stripHasFailures([]), false);
});

/* ---- the share ------------------------------------------------------- */

test("a share is the fraction of its stated whole", () => {
  assert.equal(shareFraction(12_400, { of: 98_000, label: "outstanding" }), 12_400 / 98_000);
});

test("no share means no bar at all", () => {
  assert.equal(shareFraction(12, undefined), null);
});

test("a denominator of zero draws nothing rather than a full rail", () => {
  // `0 / 0` is NaN, and `inlineSize: NaN%` is an invalid declaration a browser
  // drops silently — leaving the rail at its full width, which reads as 100 %.
  assert.equal(shareFraction(0, { of: 0, label: "records" }), null);
  assert.equal(shareFraction(5, { of: -1, label: "records" }), null);
});

test("a part larger than its whole clamps to full", () => {
  assert.equal(shareFraction(150, { of: 100, label: "records" }), 1);
});

test("a negative part clamps to empty rather than overflowing backwards", () => {
  // A refund total can be negative and the figure should still say so; the bar
  // cannot draw it, so it draws nothing.
  assert.equal(shareFraction(-40, { of: 100, label: "records" }), 0);
});

test("an unresolved value has no share even where a denominator was given", () => {
  assert.equal(shareFraction(null, { of: 100, label: "records" }), null);
});

test("a non-finite denominator draws nothing", () => {
  assert.equal(shareFraction(5, { of: Number.NaN, label: "records" }), null);
});

/* ---- the unit axis --------------------------------------------------- */

test("the time units are the ones Intl draws with a unit suffix", () => {
  for (const unit of ["second", "minute", "hour", "day", "week", "month", "year"] as const) {
    assert.equal(isTimeUnit(unit), true, unit);
  }
});

test("count, percent and bytes are not time units", () => {
  assert.equal(isTimeUnit("count"), false);
  assert.equal(isTimeUnit("percent"), false);
  assert.equal(isTimeUnit("bytes"), false);
  assert.equal(isTimeUnit(undefined), false);
});
