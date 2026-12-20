/**
 * `Card`'s two decisions that can be silently wrong: which element it is, and
 * which heading its title is.
 *
 * `.test.ts`, not `.test.tsx`: neither answer needs a DOM, and neither could be
 * checked in one anyway — jsdom has no accessibility tree, so "is this a
 * landmark, and does it have a name" is a question it cannot be asked. The rest
 * of the component is class strings, which a reviewer can read.
 */
import test from "node:test";
import assert from "node:assert/strict";

import {
  CARD_TONES,
  DEFAULT_HEADING_LEVEL,
  cardHeadingTag,
  cardSemantics,
} from "../../src/components/ui/card-semantics.ts";

/* ---- the element ------------------------------------------------------- */

test("a card with no name is a div, never a section", () => {
  // The rule this whole module exists for. A `<section>` without an accessible
  // name is not a landmark — it is a generic that a screen reader walks past —
  // so rendering one buys nothing and invites somebody to "fix" it later by
  // labelling every card on the page.
  assert.equal(cardSemantics().element, "div");
  assert.equal(cardSemantics({ interactive: false }).element, "div");
});

test("a name from the caller is what makes it a region", () => {
  assert.equal(cardSemantics({ ariaLabel: "Deployment health" }).element, "section");
  assert.equal(cardSemantics({ ariaLabelledBy: "heading-4" }).element, "section");
});

test("an empty or blank name is not a name", () => {
  // `aria-label=""` reaches here as a passed prop and must not be read as an
  // opt-in: acting on it produces exactly the unnamed landmark the rule above
  // refuses to emit. Whitespace is the same mistake with a space in it.
  assert.equal(cardSemantics({ ariaLabel: "" }).element, "div");
  assert.equal(cardSemantics({ ariaLabel: "   " }).element, "div");
  assert.equal(cardSemantics({ ariaLabelledBy: "" }).element, "div");
  assert.equal(cardSemantics({ ariaLabelledBy: "\t\n" }).element, "div");
});

test("an interactive card is never a landmark, however it was named", () => {
  // Its control is a CardTarget or, with `asChild`, a <Link>. Wrapping a
  // control in a region is not a thing, and its name comes from its content.
  assert.equal(cardSemantics({ interactive: true, ariaLabel: "Open" }).element, "div");
  assert.equal(cardSemantics({ interactive: true, ariaLabelledBy: "t" }).element, "div");
});

/* ---- disabled ---------------------------------------------------------- */

test("aria-disabled is emitted only where the card is the control", () => {
  assert.equal(
    cardSemantics({ interactive: true, disabled: true, asChild: true }).ariaDisabled,
    true,
  );
  // With `CardTarget` the card is a <div> around the control, and the target
  // carries its own `disabled`. On the <div> it would announce that
  // something unreachable is unavailable.
  assert.equal(cardSemantics({ interactive: true, disabled: true }).ariaDisabled, undefined);
  // A static box cannot be unavailable. Announcing that an unreachable thing is
  // disabled is a sentence with no consequence attached.
  assert.equal(cardSemantics({ disabled: true }).ariaDisabled, undefined);
  assert.equal(cardSemantics({ interactive: true }).ariaDisabled, undefined);
});

test("aria-disabled is absent rather than false", () => {
  // `aria-disabled="false"` is valid and is noise; React drops an `undefined`
  // attribute and renders the string "false" for a boolean one, so the
  // difference between these two is a real attribute in the DOM.
  const off = cardSemantics({ interactive: true, disabled: false, asChild: true });
  assert.ok(!("ariaDisabled" in off));
});

/* ---- the heading ------------------------------------------------------- */

test("a level becomes its tag", () => {
  assert.equal(cardHeadingTag(2), "h2");
  assert.equal(cardHeadingTag(3), "h3");
  assert.equal(cardHeadingTag(6), "h6");
});

test("no level means h3", () => {
  assert.equal(cardHeadingTag(), `h${DEFAULT_HEADING_LEVEL}`);
  assert.equal(cardHeadingTag(undefined), "h3");
});

test("h1 is unreachable, whatever is asked for", () => {
  // One h1 per page, and it is the page's subject. A card claiming it either
  // duplicates the page heading or displaces it in the outline.
  assert.equal(cardHeadingTag(1), "h2");
  assert.equal(cardHeadingTag(0), "h2");
  assert.equal(cardHeadingTag(-4), "h2");
});

test("a level past six is clamped, not emitted", () => {
  // The real case: `level={depth + 2}` in a nested list. `<h7>` is not a
  // heading at all — the browser renders an unstyled inline element with no
  // semantics and reports nothing, so the outline loses the card silently.
  assert.equal(cardHeadingTag(7), "h6");
  assert.equal(cardHeadingTag(99), "h6");
});

test("a level that is not a usable number falls back", () => {
  assert.equal(cardHeadingTag(Number.NaN), "h3");
  assert.equal(cardHeadingTag(Number.POSITIVE_INFINITY), "h3");
  assert.equal(cardHeadingTag(2.4), "h2");
  assert.equal(cardHeadingTag(2.6), "h3");
});

test("every tag this can produce is a real heading", () => {
  // The clamp is only as good as its bounds. Sweeping the range that reaches it
  // is what stops an off-by-one in `Math.min`/`Math.max` shipping an h1 or an
  // h7 that nothing else here would notice.
  for (let level = -10; level <= 20; level += 1) {
    const tag = cardHeadingTag(level);
    assert.match(tag, /^h[2-6]$/, `level ${level} produced ${tag}`);
  }
});

/* ---- the tones --------------------------------------------------------- */

test("neutral is a tone and is the first of them", () => {
  // The catalogue renders variants in declared order and the default has to be
  // the one a reader sees first. `neutral` is also the only one that is not a
  // status: a card is usually about nothing in particular, which is the
  // difference between this list and `Alert`'s four.
  assert.equal(CARD_TONES[0], "neutral");
  assert.deepEqual([...CARD_TONES], ["neutral", "success", "warning", "danger", "info"]);
});
