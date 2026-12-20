/**
 * The browser half of chart colour: a token resolved against a computed style,
 * and a size read off the document's root. Both return a fixed answer on the
 * server and are tested there in `palette.test.ts` and `chart-text.test.ts`;
 * this is the same arithmetic where a document exists.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { resolveToken, seriesColours } from "../../src/lib/charts/palette.ts";
import { readableChartText, rootTextScale } from "../../src/lib/charts/text.ts";

function declare(element: HTMLElement, tokens: Record<string, string>) {
  for (const [name, value] of Object.entries(tokens)) element.style.setProperty(name, value);
}

test("a token resolves on the root, or on the element it is asked of", () => {
  declare(document.documentElement, { "--color-primary": "#465fff" });
  const scoped = document.createElement("div");
  document.body.append(scoped);
  declare(scoped, { "--color-primary": "#00000080" });
  try {
    assert.equal(resolveToken("--color-primary"), "#465fff");
    // The eight-digit form goes out as rgba, because Apex cannot read it.
    assert.equal(resolveToken("--color-primary", scoped), "rgba(0, 0, 0, 0.502)");
  } finally {
    scoped.remove();
    document.documentElement.style.removeProperty("--color-primary");
  }
});

test("a toned series resolves its tone, and the untoned ones keep their order", () => {
  declare(document.documentElement, {
    "--color-primary": "#111111",
    "--color-info": "#222222",
    "--color-danger": "#333333",
  });
  try {
    assert.deepEqual(seriesColours([undefined, "danger", undefined]), [
      "#111111",
      "#333333",
      "#222222",
    ]);
  } finally {
    for (const name of ["--color-primary", "--color-info", "--color-danger"]) {
      document.documentElement.style.removeProperty(name);
    }
  }
});

test("the root's font size is the scale, and a root with none is 1", () => {
  const root = document.documentElement;
  root.style.fontSize = "32px";
  try {
    assert.equal(rootTextScale(), 2);
    root.style.fontSize = "0px";
    assert.equal(rootTextScale(), 1);
  } finally {
    root.style.removeProperty("font-size");
  }
});

test("a numeric size is pixels, and an axis that is not an object is left alone", () => {
  const options = readableChartText({ legend: { fontSize: 14 }, yaxis: [null, { labels: {} }] }, 2);
  assert.equal(options.legend.fontSize, "28px");
  assert.equal(options.yaxis[0], null);
  const axis = options.yaxis[1] as unknown as { labels: { style: { fontSize: string } } };
  // Apex's 11px y axis, raised to the panel's 12px floor, doubled.
  assert.equal(axis.labels.style.fontSize, "24px");
});
