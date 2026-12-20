import assert from "node:assert/strict";
import test from "node:test";

/**
 * The half of `Breadcrumb` that can be wrong rather than merely ugly.
 *
 * Two claims are worth the file on their own. That **the current page is never
 * what gets hidden** — the off-by-one that turns a trail into a lie, and the
 * only failure here an operator would not notice, because a trail missing its
 * last step still looks like a trail. And that **only the chevron mirrors**,
 * which is the over-correction that follows the first time somebody is told
 * about right-to-left: a `/` reflected is still a `/`, and reflecting it is a
 * change nobody can see and everybody has to review.
 *
 * The source these came from had no arithmetic at all — the demo's author
 * picked which crumbs to hide by hand — so every case below is a decision this
 * repo made rather than one it inherited.
 */
import {
  MIN_HIDDEN,
  MIN_VISIBLE,
  SEPARATOR_MIRRORS,
  collapseTrail,
  isCurrentCrumb,
} from "../../src/components/ui/breadcrumb-trail.ts";

/** A trail of `n` crumbs, named so an assertion reads as the trail does. */
const trail = (n: number) => Array.from({ length: n }, (_, i) => `c${i}`);

/** What ends up on screen, in the order it is drawn. */
const shown = (t: ReturnType<typeof collapseTrail<string>>) => [...t.lead, ...t.tail];

test("a trail inside the cap is left alone", () => {
  const result = collapseTrail(trail(4), 4);

  assert.deepEqual(result.hidden, []);
  assert.deepEqual(result.tail, []);
  // `lead` holds the whole trail in the uncollapsed case, so the renderer walks
  // one shape and never asks which case it is in.
  assert.deepEqual(result.lead, ["c0", "c1", "c2", "c3"]);
});

test("the root and the last crumbs survive, and the middle goes behind the menu", () => {
  const result = collapseTrail(trail(7), 4);

  assert.deepEqual(result.lead, ["c0"]);
  assert.deepEqual(result.hidden, ["c1", "c2", "c3"]);
  assert.deepEqual(result.tail, ["c4", "c5", "c6"]);
  assert.equal(shown(result).length, 4, "exactly maxItems crumbs on screen");
});

test("the current page is never the crumb that got hidden", () => {
  // The failure that would look fine: a trail whose last step is missing still
  // reads as a trail. Every depth from just-over-the-cap to absurd.
  for (let depth = 5; depth <= 40; depth++) {
    for (const cap of [2, 3, 4, 7]) {
      const items = trail(depth);
      const result = collapseTrail(items, cap);
      const last = items[items.length - 1];

      assert.equal(
        shown(result).at(-1),
        last,
        `depth ${depth}, cap ${cap}: the current page must stay on screen`,
      );
      assert.ok(!result.hidden.includes(last), `depth ${depth}, cap ${cap}: current page hidden`);
      assert.ok(!result.hidden.includes(items[0]), `depth ${depth}, cap ${cap}: root hidden`);
    }
  }
});

test("nothing is lost and nothing is duplicated", () => {
  for (let depth = 1; depth <= 12; depth++) {
    for (const cap of [0, 1, 2, 3, 4, 5, 12]) {
      const items = trail(depth);
      const { lead, hidden, tail } = collapseTrail(items, cap);

      assert.deepEqual(
        [...lead, ...hidden, ...tail],
        items,
        `depth ${depth}, cap ${cap}: the trail must come back in order, whole`,
      );
    }
  }
});

test("an ellipsis that would hide a single crumb is not drawn", () => {
  // Five crumbs, cap four: the naive answer hides `c1` alone — one word the
  // operator can already read, traded for a control they have to open, in a
  // box about as wide as the word was. So the cap is exceeded by one instead.
  const result = collapseTrail(trail(5), 4);

  assert.deepEqual(result.hidden, []);
  assert.deepEqual(result.lead, ["c0", "c1", "c2", "c3", "c4"]);

  // Six is where it starts paying for itself.
  assert.equal(collapseTrail(trail(6), 4).hidden.length, MIN_HIDDEN);
});

test("a cap below two is clamped rather than honoured", () => {
  const result = collapseTrail(trail(8), 1);

  // Where you started and where you are: below two there is nothing left to
  // collapse *between*.
  assert.equal(shown(result).length, MIN_VISIBLE);
  assert.deepEqual(result.lead, ["c0"]);
  assert.deepEqual(result.tail, ["c7"]);
});

test("zero and infinity both mean never collapse", () => {
  for (const cap of [0, -3, Infinity, NaN]) {
    const result = collapseTrail(trail(9), cap);
    assert.deepEqual(result.hidden, [], `cap ${cap} must not collapse`);
    assert.equal(result.lead.length, 9, `cap ${cap} must keep the whole trail`);
  }
});

test("a fractional cap does not slice at a fraction", () => {
  const result = collapseTrail(trail(9), 4.7);

  assert.equal(shown(result).length, 4);
  assert.ok(Number.isInteger(result.hidden.length));
});

test("a trail of one is a trail, not an empty one", () => {
  // The root: nothing above it, and still something to say. A component that
  // treated this as "no breadcrumb" would make a working page look stripped.
  const result = collapseTrail(trail(1), 4);

  assert.deepEqual(result.lead, ["c0"]);
  assert.deepEqual(result.hidden, []);
});

test("an empty trail collapses to nothing rather than throwing", () => {
  const result = collapseTrail<string>([], 4);

  assert.deepEqual(result, { lead: [], hidden: [], tail: [] });
});

test("only the last crumb is the one you are on", () => {
  assert.equal(isCurrentCrumb(2, 3), true);
  assert.equal(isCurrentCrumb(1, 3), false);
  assert.equal(isCurrentCrumb(0, 1), true);
});

test("only the chevron mirrors", () => {
  // A chevron is an arrow and points the way the trail runs. A slash and a dot
  // are punctuation between two words and look identical from either side —
  // mirroring them is a bug invented to fix a bug that was not there.
  assert.equal(SEPARATOR_MIRRORS.chevron, true);
  assert.equal(SEPARATOR_MIRRORS.slash, false);
  assert.equal(SEPARATOR_MIRRORS.dot, false);

  // And the map covers every separator the component offers, so adding a
  // fourth cannot quietly default to "does not mirror".
  assert.deepEqual(Object.keys(SEPARATOR_MIRRORS).sort(), ["chevron", "dot", "slash"]);
});
