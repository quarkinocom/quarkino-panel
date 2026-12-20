import assert from "node:assert/strict";
import test from "node:test";

/**
 * `scroll-overflow.ts` — the half of `SheetBody`'s divider that can be wrong.
 *
 * Every case here is a set of three numbers a real scrolling element reported,
 * or a set it can report. None of it is geometry: jsdom lays nothing out, so
 * whether the line ends up *drawn* was checked in a browser, and what is held
 * here is what the numbers mean.
 */
import {
  NO_OVERFLOW,
  OVERFLOW_EPSILON,
  sameOverflow,
  scrollOverflow,
} from "../../src/components/ui/scroll-overflow.ts";

test("content that fits hides nothing on either side", () => {
  assert.deepEqual(scrollOverflow({ scrollTop: 0, scrollHeight: 400, clientHeight: 400 }), {
    before: false,
    after: false,
  });
});

test("a body scrolled to the top hides content after it and none before", () => {
  // The reading taken from `/catalog/Sheet`, side=end, state=long, at 1280x720.
  assert.deepEqual(scrollOverflow({ scrollTop: 0, scrollHeight: 1232, clientHeight: 591 }), {
    before: false,
    after: true,
  });
});

test("a body scrolled into the middle hides content on both sides", () => {
  assert.deepEqual(scrollOverflow({ scrollTop: 336, scrollHeight: 1232, clientHeight: 591 }), {
    before: true,
    after: true,
  });
});

test("a body scrolled to the very bottom hides nothing after it", () => {
  assert.deepEqual(scrollOverflow({ scrollTop: 641, scrollHeight: 1232, clientHeight: 591 }), {
    before: true,
    after: false,
  });
});

/**
 * The defect this module exists for, in the form it actually arrives in.
 *
 * `scrollHeight` and `clientHeight` come back as **rounded integers** while
 * `scrollTop` stays fractional, so at the true bottom of a body whose content
 * is 1231.5px tall the browser reports 1232, 591 and 640.17 — and
 * `scrollTop + clientHeight` lands 0.83px short of `scrollHeight`. The naive
 * comparison therefore says *there is more below* for ever and the divider
 * never goes away, on one monitor, at one zoom level, in one browser.
 */
test("integer-rounded metrics at the true bottom still read as the bottom", () => {
  const metrics = { scrollTop: 640.17, scrollHeight: 1232, clientHeight: 591 };

  // What everybody writes, and what it answers here.
  assert.equal(metrics.scrollTop + metrics.clientHeight >= metrics.scrollHeight, false);

  assert.deepEqual(scrollOverflow(metrics), { before: true, after: false });
});

test("a sub-pixel overflow is rounding, not content", () => {
  // Half a pixel taller than its box: a line height, a border, a rounding
  // difference between two properties the browser computes separately.
  assert.equal(
    scrollOverflow({ scrollTop: 0, scrollHeight: 400.5, clientHeight: 400 }),
    NO_OVERFLOW,
  );
  assert.equal(
    scrollOverflow({ scrollTop: 0, scrollHeight: 400 + OVERFLOW_EPSILON, clientHeight: 400 }),
    NO_OVERFLOW,
  );
  // A pixel and a bit is content.
  assert.deepEqual(scrollOverflow({ scrollTop: 0, scrollHeight: 401.5, clientHeight: 400 }), {
    before: false,
    after: true,
  });
});

test("a scroll position inside the epsilon of an end is at that end", () => {
  const box = { scrollHeight: 1232, clientHeight: 591 };
  // Barely moved: not "scrolled".
  assert.deepEqual(scrollOverflow({ ...box, scrollTop: 0.75 }), { before: false, after: true });
  // Barely short of the bottom: not "more below".
  assert.deepEqual(scrollOverflow({ ...box, scrollTop: 640.5 }), { before: true, after: false });
});

/**
 * Overscroll, which is why there is no clamp in the module.
 *
 * A rubber-banded `scrollTop` goes negative at the top and past the maximum at
 * the bottom. Both fall out of the comparisons without a special case, and a
 * clamp that produced the same answers would be code nothing can be wrong
 * about — but a *wrong* clamp, `Math.abs` say, would report the top of a
 * bounced list as scrolled.
 */
test("overscroll past either end reads as being at that end", () => {
  const box = { scrollHeight: 1232, clientHeight: 591 };
  assert.deepEqual(scrollOverflow({ ...box, scrollTop: -80 }), { before: false, after: true });
  assert.deepEqual(scrollOverflow({ ...box, scrollTop: 720 }), { before: true, after: false });
});

test("an unmeasured body hides nothing, and says so by identity", () => {
  // Before layout every one of the three is zero. The identity matters: it is
  // what stops the first render of every sheet scheduling a second one.
  assert.equal(scrollOverflow({ scrollTop: 0, scrollHeight: 0, clientHeight: 0 }), NO_OVERFLOW);
  assert.equal(scrollOverflow({ scrollTop: 0, scrollHeight: 800, clientHeight: 0 }), NO_OVERFLOW);
});

test("metrics that are not numbers hide nothing rather than throwing", () => {
  const nonsense = Number.NaN;
  assert.equal(
    scrollOverflow({ scrollTop: nonsense, scrollHeight: 1232, clientHeight: 591 }),
    NO_OVERFLOW,
  );
  assert.equal(
    scrollOverflow({ scrollTop: 0, scrollHeight: Number.POSITIVE_INFINITY, clientHeight: 591 }),
    NO_OVERFLOW,
  );
});

/**
 * The property the component depends on and no single case states: a border
 * can only ever make more content hidden, never less.
 *
 * `box-sizing: border-box` and a `flex-1` body mean the outer height is fixed,
 * so drawing a divider takes a pixel out of `clientHeight`. If that could flip
 * the predicate back to false, the divider would remove itself, which would
 * flip it to true, which is a render loop. It cannot: `hidden` grows.
 */
test("drawing a divider cannot un-draw itself", () => {
  for (const scrollHeight of [401.5, 402, 500, 1232]) {
    for (const scrollTop of [0, 1.5, 50, 336]) {
      const bare = scrollOverflow({ scrollTop, scrollHeight, clientHeight: 400 });
      if (!bare.before && !bare.after) continue;
      const drawn = scrollOverflow({ scrollTop, scrollHeight, clientHeight: 400 - 1 });
      assert.ok(
        (!bare.before || drawn.before) && (!bare.after || drawn.after),
        `a divider at ${scrollTop}/${scrollHeight} removed itself`,
      );
    }
  }
});

test("sameOverflow compares the answer, not the object", () => {
  assert.equal(sameOverflow({ before: true, after: false }, { before: true, after: false }), true);
  assert.equal(sameOverflow({ before: true, after: false }, { before: true, after: true }), false);
  assert.equal(sameOverflow(NO_OVERFLOW, { before: false, after: false }), true);
});
