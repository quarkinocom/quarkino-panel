/**
 * `Carousel`'s arithmetic, held where a test can reach it.
 *
 * `.test.ts`, not `.test.tsx`: none of this touches a DOM, and the extension is
 * what decides which environment it runs in. The component around it is a
 * scroll container, two buttons and a class string; the part that can be
 * *wrong* — which slide is in view, which way "forward" is, and where the deck
 * ends — is all here.
 *
 * The boxes below are written as they arrive from `getBoundingClientRect`:
 * physical `left` and `right`, in a viewport that does not care which language
 * it is in.
 */
import test from "node:test";
import assert from "node:assert/strict";

import {
  activeSlide,
  scrollDelta,
  stepIndex,
  visibleWidth,
  type SlideBox,
} from "../../src/components/ui/carousel-scroll.ts";

/** A 300px viewport, and three 300px slides laid out inside it at rest. */
const VIEWPORT: SlideBox = { left: 0, right: 300 };
const DECK: SlideBox[] = [
  { left: 0, right: 300 },
  { left: 300, right: 600 },
  { left: 600, right: 900 },
];

/** The same deck scrolled by `by` pixels, the way the browser reports it. */
const scrolled = (by: number): SlideBox[] =>
  DECK.map((slide) => ({ left: slide.left - by, right: slide.right - by }));

test("overlap is clamped at zero on both sides", () => {
  assert.equal(visibleWidth({ left: 0, right: 300 }, VIEWPORT), 300);
  assert.equal(visibleWidth({ left: 150, right: 450 }, VIEWPORT), 150);
  // Off to the far side, and off to the near side. Un-clamped these would be
  // negative numbers of different magnitudes, and "least far away" would start
  // winning the comparison in `activeSlide`.
  assert.equal(visibleWidth({ left: 600, right: 900 }, VIEWPORT), 0);
  assert.equal(visibleWidth({ left: -900, right: -600 }, VIEWPORT), 0);
});

test("the slide with most of itself in view is the one being shown", () => {
  assert.equal(activeSlide(DECK, VIEWPORT), 0);
  assert.equal(activeSlide(scrolled(300), VIEWPORT), 1);
  assert.equal(activeSlide(scrolled(600), VIEWPORT), 2);
  // Mid-flick: 40% of the way from the first to the second, the first still
  // has more of itself on screen.
  assert.equal(activeSlide(scrolled(120), VIEWPORT), 0);
  assert.equal(activeSlide(scrolled(180), VIEWPORT), 1);
});

test("a dead-level tie goes to the earlier slide, in either direction", () => {
  // Exactly half and half. `>` rather than `>=` is what decides this, and the
  // answer has to be the earlier slide in *reading* order — which is the lower
  // index in Persian as much as in English, because DOM order is logical order
  // and only the pixels are mirrored.
  assert.equal(activeSlide(scrolled(150), VIEWPORT), 0);
});

test("two slides in view at once report the first of the two", () => {
  // What a caller gets after overriding the basis to `1/2`, which is the
  // documented way to show more than one.
  const halves: SlideBox[] = [
    { left: 0, right: 150 },
    { left: 150, right: 300 },
    { left: 300, right: 450 },
  ];
  assert.equal(activeSlide(halves, VIEWPORT), 0);
});

test("an empty deck has no active slide, and does not invent a zero", () => {
  assert.equal(activeSlide([], VIEWPORT), -1);
  // Nothing in view at all — every slide scrolled past. A caller told `0` here
  // would report "1 of 3" for a carousel showing none of them.
  assert.equal(activeSlide(scrolled(5000), VIEWPORT), -1);
});

test("scrolling to a slide aligns its inline-start edge, which is the other edge in Persian", () => {
  // Left-to-right: bring the second slide's left edge to the viewport's left.
  assert.equal(scrollDelta(DECK[1], VIEWPORT, false), 300);
  assert.equal(scrollDelta(DECK[0], VIEWPORT, false), 0);

  // Right-to-left: the same deck, the same physical numbers. "Forward" is now
  // physically backwards, and the edge that matters is the right one.
  const rtlDeck: SlideBox[] = [
    { left: 0, right: 300 },
    { left: -300, right: 0 },
    { left: -600, right: -300 },
  ];
  assert.equal(scrollDelta(rtlDeck[1], VIEWPORT, true), -300);
  assert.equal(scrollDelta(rtlDeck[0], VIEWPORT, true), 0);
});

test("the two edges disagree the moment a slide is a different width", () => {
  // This is the whole reason `scrollDelta` takes a direction rather than
  // subtracting `left` twice. A last slide narrower than the rest — a deck
  // whose final item is a call to action, or a `basis-1/2` deck with an odd
  // number — puts 100px between the two answers, and the wrong one leaves the
  // carousel resting between two snap points.
  const narrow: SlideBox = { left: 300, right: 500 };
  assert.equal(scrollDelta(narrow, VIEWPORT, false), 300);
  assert.equal(scrollDelta(narrow, VIEWPORT, true), 200);
});

test("a step is clamped inside the deck, because there is no loop", () => {
  assert.equal(stepIndex(0, 1, 3), 1);
  assert.equal(stepIndex(1, -1, 3), 0);
  assert.equal(stepIndex(2, 1, 3), 2);
  assert.equal(stepIndex(0, -1, 3), 0);
});

test("a clamped step is how an arrow knows it is disabled", () => {
  // The property the component depends on: the button asks the same function
  // that would move it, so it cannot be enabled for a step that will not
  // happen. Two separate expressions is how a control ends up live and inert
  // at once.
  const count = 3;
  for (let current = 0; current < count; current += 1) {
    const stuckBack = stepIndex(current, -1, count) === current;
    const stuckForward = stepIndex(current, 1, count) === current;
    assert.equal(stuckBack, current === 0);
    assert.equal(stuckForward, current === count - 1);
  }
});

test("a deck of one is stuck in both directions, and an empty one has no index", () => {
  assert.equal(stepIndex(0, 1, 1), 0);
  assert.equal(stepIndex(0, -1, 1), 0);
  // `-1`, matching `activeSlide`. The component draws no controls at all below
  // two slides, so this is the belt rather than the braces — but the two
  // functions agreeing about "no slides" is what lets it check one thing.
  assert.equal(stepIndex(0, 1, 0), -1);
});
