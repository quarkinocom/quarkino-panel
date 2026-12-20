import assert from "node:assert/strict";
import test from "node:test";

/**
 * `Kbd` exists for one reason and it is the one a reader cannot see: a chord is
 * bidi-neutral, so in a Persian sentence the algorithm reorders it against the
 * words it belongs to. The palette's `↑ ↓` ended up beside the wrong verb.
 */
import * as React from "react";

import { renderPanel } from "../support/render.tsx";
import { Kbd } from "../../src/components/ui/kbd.tsx";

test("a chord is one key element per key", () => {
  const view = renderPanel(<Kbd>Ctrl+Shift+S</Kbd>);
  const keys = [...view.container.querySelectorAll("kbd")].map((node) => node.textContent);
  assert.deepEqual(keys, ["Ctrl", "Shift", "S"]);
  view.unmount();
});

test("a single key is a single key", () => {
  const view = renderPanel(<Kbd>Esc</Kbd>);
  assert.equal(view.container.querySelectorAll("kbd").length, 1);
  view.unmount();
});

test("the plus key survives being the separator", () => {
  // `+` is both the thing between keys and a key somebody may have to press.
  const view = renderPanel(<Kbd>+</Kbd>);
  const keys = [...view.container.querySelectorAll("kbd")].map((node) => node.textContent);
  assert.deepEqual(keys, ["+"]);
  view.unmount();
});

test("the chord is isolated from the direction around it", () => {
  // The whole point, and it has to hold in the panel where it matters: a
  // Persian page, where everything else runs the other way.
  const view = renderPanel(<Kbd>Ctrl+K</Kbd>, { locale: "fa" });
  // Scoped past the wrapper `renderPanel` puts the panel's own direction on —
  // the first `[dir]` in the container is that one, and it says rtl correctly.
  const chord = view.container.querySelector("span[dir]");
  assert.equal(chord?.getAttribute("dir"), "ltr");
  assert.equal(getComputedStyle(chord as Element).direction, "ltr");
  view.unmount();
});

test("the separator is not read out", () => {
  // A screen reader announcing "Ctrl plus B" is fine; announcing the glyph
  // between two keys as content is noise, and the keys already carry the chord.
  const view = renderPanel(<Kbd>Ctrl+B</Kbd>);
  const separators = [...view.container.querySelectorAll("[aria-hidden]")];
  assert.equal(separators.length, 1);
  assert.equal(separators[0]?.textContent, "+");
  view.unmount();
});

test("a chord written solid is one key", () => {
  // A Mac chord is printed `⌘K` and a PC one `Ctrl+K`, and the header now
  // relies on that difference: it hands over the whole chord rather than the
  // modifier, so this string is what decides whether the reader sees one key
  // or two. Splitting on `+` has to leave a solid chord alone.
  const view = renderPanel(<Kbd>⌘K</Kbd>);
  const keys = [...view.container.querySelectorAll("kbd")].map((node) => node.textContent);
  assert.deepEqual(keys, ["⌘K"]);
  view.unmount();
});
