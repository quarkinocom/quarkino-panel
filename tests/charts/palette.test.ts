/**
 * Chart colour, and the rule it exists to keep.
 *
 * `dataviz` is emphatic that status colour and categorical colour are
 * different systems and that a palette index must never decide meaning. That
 * is easy to state and easy to break by convenience, so it is a function with
 * a test rather than a note in a review.
 */
import test from "node:test";
import assert from "node:assert/strict";

import {
  CATEGORICAL_LIMIT,
  CATEGORICAL_TOKENS,
  assertSeriesLimit,
  seriesTokens,
  toChartColour,
} from "../../src/lib/charts/palette.ts";
import { chartTable } from "../../src/lib/charts/summary.ts";

test("an untoned series takes the next categorical colour, in order", () => {
  // The first series is the primary: a chart with one series should look like
  // the panel rather than an arbitrary pick from a list.
  assert.deepEqual(seriesTokens([undefined, undefined, undefined]), [
    CATEGORICAL_TOKENS[0],
    CATEGORICAL_TOKENS[1],
    CATEGORICAL_TOKENS[2],
  ]);
});

test("a tone wins over position, and does not consume a categorical slot", () => {
  // Adding a semantic series must not silently recolour every other one —
  // which is what happens if the toned series takes an index on its way past.
  assert.deepEqual(seriesTokens([undefined, "danger", undefined]), [
    CATEGORICAL_TOKENS[0],
    "--color-danger",
    CATEGORICAL_TOKENS[1],
  ]);
});

test("meaning never comes from a palette index", () => {
  const [failed] = seriesTokens(["danger"]);
  assert.equal(failed, "--color-danger");
  assert.notEqual(failed, CATEGORICAL_TOKENS[0]);
});

test("more series than the palette holds is refused, not wrapped", () => {
  // Wrapping paints two different series in one colour and the reader cannot
  // tell they are being lied to.
  assert.doesNotThrow(() => assertSeriesLimit(CATEGORICAL_LIMIT, "chart"));
  assert.throws(() => assertSeriesLimit(CATEGORICAL_LIMIT + 1, "chart"), /matches swatches/);
});

test("every chart's table has a cell per category, gaps included", () => {
  const table = chartTable(
    [
      { name: "Opened", data: [1, 2, 3] },
      { name: "Closed", data: [4] },
    ],
    ["Jan", "Feb", "Mar"],
    (value) => `#${value}`,
    "Series",
  );
  assert.deepEqual(table.head, ["Series", "Jan", "Feb", "Mar"]);
  assert.deepEqual(table.rows[0].values, ["#1", "#2", "#3"]);
  // A series shorter than the axis has gaps. A table that dropped them would
  // disagree with the plot beside it.
  assert.deepEqual(table.rows[1].values, ["#4", "", ""]);
});

/**
 * The eight-digit hex, and the chart it took apart.
 *
 * `--color-primary-subtle` is `#465fff26` in `.dark` and `#ecf3ff` in
 * `:root` — five `-subtle` tokens are alpha in one theme and solid in the
 * other. ApexCharts matches a hex with a regular expression and takes
 * `.length` of the result, so eight digits gives `null.length`, the throw
 * lands inside the render, the series draw and the **axes do not**.
 *
 * Which is why the assertion below is on the string and not on a chart: the
 * defect was visible only in dark, only on first paint, and only as a missing
 * axis — three conditions that have to line up before a browser can show it,
 * and none of which a pure function needs.
 */
test("an eight-digit hex becomes rgba, because that is the one form ApexCharts cannot read", () => {
  assert.equal(toChartColour("#465fff26"), "rgba(70, 95, 255, 0.149)");
  assert.equal(toChartColour("#0ba5ec26"), "rgba(11, 165, 236, 0.149)");
  // The four-digit shorthand is the same fault wearing fewer characters.
  assert.equal(toChartColour("#f00c"), "rgba(255, 0, 0, 0.8)");
});

test("every other form is handed over untouched", () => {
  // Six digits are what ApexCharts wants, and rewriting them would be a second
  // way for the palette to be wrong.
  assert.equal(toChartColour("#ecf3ff"), "#ecf3ff");
  assert.equal(toChartColour("#fff"), "#fff");
  assert.equal(toChartColour("rgb(70, 95, 255)"), "rgb(70, 95, 255)");
  assert.equal(toChartColour("oklch(0.7 0.1 250)"), "oklch(0.7 0.1 250)");
  // An unresolved token is empty, and empty is not a colour to invent one from.
  assert.equal(toChartColour(""), "");
});
