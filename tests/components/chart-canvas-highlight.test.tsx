import assert from "node:assert/strict";
import test from "node:test";

/**
 * The half of an earlier issue jsdom can hold: the hidden table names the emphasised
 * category in words, so the emphasis is not only a mark on a canvas a screen
 * reader never sees, and a figure in the table stays exact while the axis is
 * compact. The guide itself is drawn by ApexCharts and checked in a browser.
 */
import * as React from "react";

import { renderPanel } from "../support/render.tsx";
import { ChartCanvas } from "../../src/components/ui/chart-canvas.tsx";

const series = [{ name: "Requests", data: [1240, 18_500_000, 3] }];
const categories = ["Mon", "Tue", "Wed"];

const headings = (container: HTMLElement) =>
  [...container.querySelectorAll('.sr-only th[scope="col"]')].map((th) => th.textContent);

test("the hidden table names the highlighted category, and only that one", () => {
  const { container } = renderPanel(
    <ChartCanvas
      kind="bar"
      title="Requests"
      series={series}
      categories={categories}
      highlight={{ index: 1, label: "Today" }}
    />,
  );
  assert.deepEqual(headings(container), ["Series", "Mon", "Tue (Today)", "Wed"]);
});

test("the table keeps the exact figure the axis shortens", () => {
  const { container } = renderPanel(
    <ChartCanvas kind="bar" title="Requests" series={series} categories={categories} />,
  );
  const cells = [...container.querySelectorAll(".sr-only td")].map((td) => td.textContent);
  assert.deepEqual(cells, ["1,240", "18,500,000", "3"]);
});

test("an index off the axis, or a sparkline, marks nothing", () => {
  for (const [kind, index] of [
    ["bar", 7],
    ["bar", -1],
    ["sparkline", 1],
  ] as const) {
    const { container, unmount } = renderPanel(
      <ChartCanvas
        kind={kind}
        title="Requests"
        series={series}
        categories={categories}
        highlight={{ index, label: "Today" }}
      />,
    );
    assert.deepEqual(headings(container), ["Series", "Mon", "Tue", "Wed"], `${kind} ${index}`);
    unmount();
  }
});
