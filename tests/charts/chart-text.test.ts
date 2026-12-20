/**
 * Chart labels grow with the reader's root font size, and at the default
 * root they are what ApexCharts would have drawn on its own — raised to the
 * panel's 12px floor where Apex draws smaller.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { chartTextPx, readableChartText, rootTextScale } from "../../src/lib/charts/text";

test("at the default root every slot is Apex's own default, or the floor where Apex's is under it", () => {
  const options = readableChartText({ chart: { type: "line" } }, 1);
  assert.deepEqual(options, {
    chart: { type: "line" },
    xaxis: { labels: { style: { fontSize: "12px" } }, title: { style: { fontSize: "12px" } } },
    // Apex draws a y axis at 11px; the panel draws nothing under 12.
    yaxis: { labels: { style: { fontSize: "12px" } }, title: { style: { fontSize: "12px" } } },
    legend: { fontSize: "12px" },
    tooltip: { style: { fontSize: "12px" } },
    dataLabels: { style: { fontSize: "12px" } },
  });
});

test("at a 200% root every slot doubles, and a size the caller chose doubles with it", () => {
  const formatter = (value: number) => String(value);
  const options = readableChartText(
    {
      yaxis: { labels: { style: { fontSize: "12px", colors: ["x"] }, formatter } },
      plotOptions: {
        radialBar: { dataLabels: { name: { show: false }, value: { fontSize: "36px" } } },
      },
    },
    2,
  );
  assert.equal(options.yaxis.labels.style.fontSize, "24px");
  // Everything beside the size is the caller's, untouched — a formatter included.
  assert.deepEqual(options.yaxis.labels.style.colors, ["x"]);
  assert.equal(options.yaxis.labels.formatter, formatter);
  assert.equal(options.plotOptions.radialBar.dataLabels.value.fontSize, "72px");
  // A radial slot the caller did not size keeps Apex's default, scaled.
  assert.deepEqual(options.plotOptions.radialBar.dataLabels.name, {
    show: false,
    fontSize: "32px",
  });
});

test("a radial bar's slots are not written into a chart that has none", () => {
  const options = readableChartText({ chart: { type: "bar" } }, 2) as Record<string, unknown>;
  assert.equal("plotOptions" in options, false);
});

test("a zero stays zero, and a size that is not in px becomes the scaled default", () => {
  const options = readableChartText(
    { yaxis: { title: { style: { fontSize: "0px" } } }, legend: { fontSize: "1rem" } },
    2,
  );
  assert.equal(options.yaxis.title.style.fontSize, "0px");
  // Not a pixel length: scaled from Apex's default instead of multiplied as text.
  assert.equal(options.legend.fontSize, "24px");
});

test("several y axes are each sized", () => {
  const options = readableChartText({ yaxis: [{ labels: {} }, { labels: {} }] }, 2);
  assert.deepEqual(
    options.yaxis.map((axis) => axis.labels),
    [{ style: { fontSize: "24px" } }, { style: { fontSize: "24px" } }],
  );
});

test("the caller's options are never written to", () => {
  const style = { fontSize: "12px" };
  const input = { xaxis: { labels: { style } } };
  readableChartText(input, 2);
  assert.equal(style.fontSize, "12px");
});

test("with no document, the scale is 1", () => {
  assert.equal(rootTextScale(), 1);
});

test("no size a caller chooses goes under the floor, and the floor grows with the root", () => {
  const options = readableChartText({ legend: { fontSize: "9px" } }, 1);
  assert.equal(options.legend.fontSize, "12px");
  assert.equal(chartTextPx(10, 2), 24);
  assert.equal(chartTextPx(0, 2), 0);
  assert.equal(chartTextPx(36, 1), 36);
});
