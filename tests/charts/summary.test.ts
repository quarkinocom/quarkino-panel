import assert from "node:assert/strict";
import { test } from "node:test";

import { chartTable } from "../../src/lib/charts/summary.ts";

const plain = (value: number) => String(value);

test("the table carries the same numbers the plot drew", () => {
  const table = chartTable(
    [{ name: "Requests", data: [1, 2, 3] }],
    ["W1", "W2", "W3"],
    plain,
    "Series",
  );

  // The first heading is the series column's own. Without it the first
  // category sits above the series names and every column is off by one — and
  // it is a word rather than a blank, because an empty <th> heads nothing
  //.
  assert.deepEqual(table.head, ["Series", "W1", "W2", "W3"]);
  assert.deepEqual(table.rows, [{ name: "Requests", values: ["1", "2", "3"] }]);
});

test("a series shorter than the axis keeps its gaps", () => {
  const table = chartTable([{ name: "Errors", data: [4] }], ["W1", "W2", "W3"], plain, "Series");

  // Empty, not zero. A gap in a series is "no measurement" and rendering it as
  // 0 is the table disagreeing with a plot that drew nothing there.
  assert.deepEqual(table.rows[0].values, ["4", "", ""]);
});

test("formatting is the caller's, so the table and the axis cannot disagree", () => {
  const table = chartTable(
    [{ name: "Latency", data: [1234] }],
    ["W1"],
    (value) => new Intl.NumberFormat("fa-IR").format(value),
    "سری",
  );

  assert.equal(table.rows[0].values[0], "۱٬۲۳۴");
});
