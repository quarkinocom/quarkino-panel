import assert from "node:assert/strict";
import test from "node:test";

import * as React from "react";

import { CodeBlock } from "../../src/components/ui/code-block.tsx";
import { renderPanel } from "../support/render.tsx";

/**
 * Three claims the block makes that a reader cannot check by looking at it, and
 * one they can: the numbers are not part of the code, the mark is not only a
 * colour, an empty line still occupies a row, and the height cap counts lines.
 */

const SOURCE = `const a = 1;\n\nconst b = 2;`;

test("the line numbers are drawn, so they are not in what gets copied", () => {
  const view = renderPanel(
    <CodeBlock
      label="Sample"
      code={SOURCE}
      lineNumbers
      copy={{ label: "Copy", copiedLabel: "Copied" }}
    />,
  );
  // The numbers are on screen…
  assert.equal(view.container.textContent?.includes("1const a = 1;"), true);
  // …and they are hidden from the accessibility tree, because a reader being
  // read "one const a equals one" is not being read code.
  const numbers = view.container.querySelectorAll('pre span[aria-hidden="true"]');
  assert.deepEqual(
    Array.from(numbers).map((n) => n.textContent),
    ["1", "2", "3"],
  );
  view.unmount();
});

test("a highlighted line carries a bar as well as a fill", () => {
  const view = renderPanel(<CodeBlock label="Sample" code={SOURCE} highlightLines={[3]} />);
  const rows = Array.from(view.container.querySelectorAll("code > span"));
  assert.equal(rows.length, 3);
  const hit = rows[2]!.className;
  // Colour alone is what `a11y-rtl` forbids, so both have to be there.
  assert.equal(hit.includes("bg-primary-subtle"), true);
  assert.equal(hit.includes("border-s-2"), true);
  // And nothing else is marked.
  assert.equal(rows[0]!.className.includes("bg-primary-subtle"), false);
  view.unmount();
});

test("an empty line keeps its row rather than collapsing it", () => {
  const view = renderPanel(<CodeBlock label="Sample" code={SOURCE} lineNumbers />);
  const rows = view.container.querySelectorAll("code > span");
  // Three lines, the middle one empty — and it is still a row with a number.
  assert.equal(rows.length, 3);
  assert.equal(rows[1]!.textContent?.startsWith("2"), true);
  view.unmount();
});

test("a trailing newline does not add a line that is not in the source", () => {
  const view = renderPanel(<CodeBlock label="Sample" code={`const a = 1;\n`} lineNumbers />);
  assert.equal(view.container.querySelectorAll("code > span").length, 1);
  view.unmount();
});

test("the height cap is counted in lines, not guessed in pixels", () => {
  const view = renderPanel(<CodeBlock label="Sample" code={SOURCE} maxLines={2} />);
  const pre = view.container.querySelector("pre");
  // jsdom folds the arithmetic, which is the useful half: two lines of 1.5rem
  // plus the block's 1rem of padding at each end is 5rem, and a cap that stops
  // agreeing with the line height the block sets will not come to 5 any more.
  assert.equal(pre?.style.maxHeight, "calc(5rem)");
  view.unmount();
});

test("the block is reachable by keyboard, because it scrolls", () => {
  const view = renderPanel(<CodeBlock label="Sample" code={SOURCE} maxLines={2} />);
  // A region that scrolls and cannot be focused is one a keyboard user cannot
  // reach the end of — WCAG 2.1.1, and what axe reported on this entry's `long`
  // and `overflow` cells before this line existed.
  assert.equal(view.container.querySelector("pre")?.tabIndex, 0);
  view.unmount();
});

test("a caption is a Latin identifier and is never mirrored", () => {
  const view = renderPanel(<CodeBlock label="Sample" code={SOURCE} caption="proxy.ts" />);
  const caption = view.container.querySelector("span[dir='ltr']");
  assert.equal(caption?.textContent, "proxy.ts");
  assert.equal(view.container.querySelector("pre")?.getAttribute("dir"), "ltr");
  view.unmount();
});
