/**
 * `Item`'s decision that can be silently wrong: which elements a row is made
 * of.
 *
 * `.test.ts`, not `.test.tsx`, on `card-semantics.test.ts`'s reasoning. The
 * question here is not "did a `<li>` render" — jsdom would answer that happily
 * for a `<li>` with no list around it — but "is this markup a list a screen
 * reader will count", and jsdom has no accessibility tree to ask. Every way of
 * being wrong is reachable from two booleans, so it is checked as arithmetic
 * rather than as a render.
 *
 * The rest of the component is class strings, which a reviewer can read.
 */
import test from "node:test";
import assert from "node:assert/strict";

import {
  ITEM_SIZES,
  ITEM_VARIANTS,
  itemSemantics,
} from "../../src/components/ui/item-semantics.ts";

/* ---- which element the row is ------------------------------------------ */

test("a row inside a group is a list item", () => {
  assert.deepEqual(itemSemantics({ inGroup: true }), { wrapper: null, element: "li" });
});

test("a row outside a group is not", () => {
  // An `<li>` with no list around it is invalid, and a screen reader has
  // nothing to count it into. The default matters as much as the branch: a
  // component used once, on its own, is the case a caller never thinks about.
  assert.deepEqual(itemSemantics({ inGroup: false }), { wrapper: null, element: "div" });
  assert.deepEqual(itemSemantics(), { wrapper: null, element: "div" });
});

/* ---- and what `asChild` does to it ------------------------------------- */

test("asChild inside a group keeps the list item and puts the child in it", () => {
  // The whole reason `wrapper` exists. Handing the `<li>` itself to `Slot`
  // would put the caller's `<a>` directly under the `<ul>` — which is the same
  // invalid list the source produced, reached by a different route.
  assert.deepEqual(itemSemantics({ inGroup: true, asChild: true }), {
    wrapper: "li",
    element: "slot",
  });
});

test("asChild outside a group has nothing to preserve", () => {
  assert.deepEqual(itemSemantics({ asChild: true }), { wrapper: null, element: "slot" });
});

test("a wrapper is only ever a list item, never a div", () => {
  // Stated as its own case because the failure is silent: a `<div>` wrapper
  // around every row would look identical and break the count, which is
  // exactly what the block being ported did with `<div key={member.email}>`.
  for (const asChild of [true, false]) {
    for (const inGroup of [true, false]) {
      const { wrapper } = itemSemantics({ asChild, inGroup });
      assert.ok(wrapper === "li" || wrapper === null, `wrapper was ${String(wrapper)}`);
    }
  }
});

test("every combination puts the row inside a list, or outside one, and never half", () => {
  // The invariant the three cases above are instances of: in a group, exactly
  // one `<li>` exists — either the row is it or the wrapper is. Outside a
  // group, none does.
  for (const asChild of [true, false]) {
    const inside = itemSemantics({ inGroup: true, asChild });
    assert.equal(
      Number(inside.wrapper === "li") + Number(inside.element === "li"),
      1,
      `asChild=${asChild} produced ${JSON.stringify(inside)}`,
    );

    const outside = itemSemantics({ inGroup: false, asChild });
    assert.equal(outside.wrapper, null);
    assert.notEqual(outside.element, "li");
  }
});

/* ---- and what it announces --------------------------------------------- */

test("a static row is never announced as disabled", () => {
  // Same conclusion `card-semantics` reached about the same prop: there is no
  // target to take out of the tab order, and `aria-disabled` on something
  // nobody can reach says that an unreachable thing is unavailable.
  assert.equal(itemSemantics({ disabled: true }).ariaDisabled, undefined);
  assert.equal(itemSemantics({ inGroup: true, disabled: true }).ariaDisabled, undefined);
});

test("an interactive row that is disabled says so", () => {
  assert.equal(itemSemantics({ interactive: true, disabled: true }).ariaDisabled, true);
});

test("an interactive row that is not disabled says nothing", () => {
  // `aria-disabled="false"` is noise, and it is not the same as the attribute
  // being absent for anything that reads the attribute rather than the value.
  assert.equal(itemSemantics({ interactive: true }).ariaDisabled, undefined);
  assert.ok(!("ariaDisabled" in itemSemantics({ interactive: true })));
});

test("the element choice is independent of the disabled state", () => {
  // Guards the shape of the object rather than one field: a future edit that
  // folded `disabled` into the element choice would break the list, silently.
  for (const interactive of [true, false]) {
    for (const disabled of [true, false]) {
      const { wrapper, element } = itemSemantics({ inGroup: true, interactive, disabled });
      assert.deepEqual({ wrapper, element }, { wrapper: null, element: "li" });
    }
  }
});

/* ---- the declared axes ------------------------------------------------- */

test("the variants and sizes are the ones the catalogue entry declares", () => {
  // The lists are exported so the entry and the cell read one declaration
  // rather than two. `checkVariantsRendered` catches a cell that ignores an
  // axis; nothing catches an axis that quietly gained a value.
  assert.deepEqual([...ITEM_VARIANTS], ["plain", "outline", "muted"]);
  assert.deepEqual([...ITEM_SIZES], ["sm", "md"]);
});
