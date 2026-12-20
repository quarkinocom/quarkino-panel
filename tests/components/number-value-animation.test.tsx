import assert from "node:assert/strict";
import test from "node:test";

import * as React from "react";

import { NumberValue } from "../../src/components/ui/number-value.tsx";
import { renderPanel } from "../support/render.tsx";

/**
 * The tween's whole risk is that a number which is not the value gets read out.
 *
 * `useAnimatedValue` writes a new figure many times a second, and if that
 * figure is the accessible name a screen reader recites the animation. So the
 * guarantee is structural rather than temporal — the exact value is in the
 * tree from the first render and never leaves it — and that can be asserted
 * without waiting for a frame, which is what makes it a test rather than a
 * timing hope.
 */

const exactOf = (view: ReturnType<typeof renderPanel>) =>
  view.container.querySelector(".sr-only")?.textContent;

test("a mount shows the value, and never counts up to it", () => {
  // The blocks behind an earlier issue all start at zero. This starts at the answer.
  const view = renderPanel(<NumberValue value={48250} animateChanges />);
  assert.match(view.container.textContent ?? "", /48,250/);
  view.unmount();
});

test("the exact value is announced even when the visible reading equals it", () => {
  // Without a tween the component collapses to one span, because a duplicated
  // string is noise. With one it must not: mid-flight the visible reading is a
  // number that is not the value.
  const still = renderPanel(<NumberValue value={42} />);
  assert.equal(still.container.querySelectorAll("span").length, 1);
  still.unmount();

  const moving = renderPanel(<NumberValue value={42} animateChanges />);
  assert.equal(exactOf(moving), "42");
  assert.equal(moving.container.querySelector("[aria-hidden='true']")?.textContent, "42");
  moving.unmount();
});

test("what is announced is the target, not whatever the tween is passing through", () => {
  const view = renderPanel(<NumberValue value={100} animateChanges />);
  view.rerender(<NumberValue value={900} animateChanges />);
  // The tween may or may not have produced a frame by now; the announced value
  // is the new one either way, which is the property that matters.
  assert.equal(exactOf(view), "900");
  view.unmount();
});

test("a compact reading still announces the exact figure", () => {
  const view = renderPanel(<NumberValue value={20000} animateChanges />);
  assert.equal(exactOf(view), "20,000");
  assert.match(view.container.querySelector("[aria-hidden='true']")?.textContent ?? "", /20K/);
  view.unmount();
});

/**
 * The two that justify refusing `@number-flow/react` rather than adopting it.
 *
 * Both insist on having seen an intermediate reading before they assert
 * anything about it. A tween test that passes because no frame ever ran is the
 * empty-expectation failure an earlier issue spent a page on, and here it would be worse:
 * it would report that the alternative works when the alternative never moved.
 */
async function readingsWhile(view: ReturnType<typeof renderPanel>, tries = 40): Promise<string[]> {
  const seen: string[] = [];
  for (let i = 0; i < tries; i++) {
    await new Promise((resolve) => setTimeout(resolve, 25));
    const now = view.container.querySelector("[aria-hidden='true']")?.textContent ?? "";
    if (seen[seen.length - 1] !== now) seen.push(now);
  }
  return seen;
}

test("an integer counts in integers", async () => {
  // `formatNumber` does not round, so before this the tween read `144.294`,
  // `213.983`, `246.965` — three decimals on a count of whole things. The
  // target says how precise the figure is meant to be.
  const view = renderPanel(<NumberValue value={100} animateChanges compact={false} />);
  view.rerender(<NumberValue value={900} animateChanges compact={false} />);
  const seen = await readingsWhile(view);
  assert.ok(seen.length > 1, "the tween produced no intermediate reading at all");
  for (const reading of seen) assert.doesNotMatch(reading, /\./, `saw a fraction: ${reading}`);
  assert.equal(seen[seen.length - 1], "900");
  view.unmount();
});

test("Persian counts in Persian digits, which is the whole argument", async () => {
  // `@number-flow/react` reads each digit with `parseInt`, so every one of
  // these is `NaN` there. Nothing here looks at a digit: the value is
  // interpolated and re-formatted through `format.ts` each frame.
  const view = renderPanel(<NumberValue value={100} animateChanges compact={false} />, {
    locale: "fa",
  });
  view.rerender(<NumberValue value={48250} animateChanges compact={false} />);
  const seen = await readingsWhile(view);
  assert.ok(seen.length > 1, "the tween produced no intermediate reading at all");
  for (const reading of seen) {
    assert.doesNotMatch(reading, /[0-9]/, `saw a Latin digit under fa: ${reading}`);
    assert.doesNotMatch(reading, /NaN/, `saw NaN: ${reading}`);
  }
  assert.equal(seen[seen.length - 1], "۴۸٬۲۵۰");
  view.unmount();
});
