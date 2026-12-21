import assert from "node:assert/strict";
import test from "node:test";

/**
 * `BlockGrid`: the spans are literal classes (an interpolated one is never in
 * the stylesheet), and nothing is multi-column below `lg`.
 */
import * as React from "react";

import { renderPanel } from "../support/render.tsx";
import { BlockGrid, BlockGridItem } from "../../src/components/ui/block-grid.tsx";

test("one column until lg, twelve from it", () => {
  const { container } = renderPanel(
    <BlockGrid data-testid="grid">
      <BlockGridItem span={8}>a</BlockGridItem>
    </BlockGrid>,
  );
  const grid = container.firstElementChild?.firstElementChild;
  assert.ok(grid?.classList.contains("grid-cols-1"));
  assert.ok(grid?.classList.contains("lg:grid-cols-12"));
});

test("each span maps to its own class, and a block defaults to the whole row", () => {
  const { container } = renderPanel(
    <BlockGrid>
      <BlockGridItem span={4}>a</BlockGridItem>
      <BlockGridItem span={6}>b</BlockGridItem>
      <BlockGridItem span={8}>c</BlockGridItem>
      <BlockGridItem>d</BlockGridItem>
    </BlockGrid>,
  );
  const classes = [...(container.firstElementChild?.firstElementChild?.children ?? [])].map(
    (el) => el.className,
  );
  assert.match(classes[0] ?? "", /\blg:col-span-4\b/);
  assert.match(classes[1] ?? "", /\blg:col-span-6\b/);
  assert.match(classes[2] ?? "", /\blg:col-span-8\b/);
  assert.match(classes[3] ?? "", /\blg:col-span-12\b/);
});

test("a block may be narrower than its content", () => {
  const { container } = renderPanel(
    <BlockGrid>
      <BlockGridItem span={4}>a</BlockGridItem>
    </BlockGrid>,
  );
  assert.ok(
    container.firstElementChild?.firstElementChild?.firstElementChild?.classList.contains(
      "min-w-0",
    ),
  );
});
