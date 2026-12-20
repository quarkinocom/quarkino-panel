/**
 * A declared variant is an axis the cell renders, proved in both directions.
 *
 * An earlier issue closed the gap between "the matrix is rendered from the declaration"
 * and "a cell labelled `overflow` overflows". An earlier issue is the same gap one axis
 * over: **a cell can ignore `variant` entirely**, and the page then draws the
 * identical grid once per combination under different headings. `Combobox`
 * did, under `mode: ["single", "range"]` — for a `range` mode the component
 * has never had, so the catalogue was documenting a capability and
 * `catalog_search` was answering range queries with it.
 *
 * Nothing could see it. Two identical grids match their own screenshot
 * baseline; the state gate reads `.first()` and so never leaves the first
 * combination; and the index is generated from the declaration, which is the
 * half that was wrong.
 *
 * Held here rather than in the browser on purpose, and the reason is the one
 * the state gate records about the rules it dropped: two combinations *may*
 * legitimately render alike — `NumberValue` with `compact: auto` and
 * `compact: never` are the same text for a small number — so a rule comparing
 * rendered combinations would report components that are working. Whether the
 * cell reads the axis at all admits no such argument.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { checkVariantsRendered } from "../../scripts/catalog-rules.mjs";
import { catalogMeta } from "../../src/catalog/meta.ts";

const entry = (variants: Record<string, string[]>) => ({ name: "Probe", variants });

const cellFor = (name: string) => {
  try {
    return readFileSync(`src/catalog/cells/${name}.tsx`, "utf8");
  } catch {
    return null;
  }
};

/* ---- What it must accept ---------------------------------------------- */

test("an entry that declares no variants passes without a cell at all", () => {
  assert.deepEqual(checkVariantsRendered(entry({}), null), []);
});

test("the three access forms a cell may use all pass", () => {
  const forms = [
    "const size = variant.size ?? 'md';",
    'const size = variant["size"] ?? "md";',
    "const { size } = variant;",
  ];
  for (const source of forms) {
    assert.deepEqual(
      checkVariantsRendered(entry({ size: ["sm", "md"] }), source),
      [],
      `refused: ${source}`,
    );
  }
});

/* ---- What it must catch ----------------------------------------------- */

test("catches a cell that takes `variant` and never reads it", () => {
  // The exact shape of the defect: destructured in the signature, so the word
  // is present, and the value never consulted.
  const source = "export const cell = ({ state, variant, t }) => <Probe state={state} t={t} />;";
  assert.match(
    checkVariantsRendered(entry({ mode: ["single", "multiple"] }), source).join("\n"),
    /declares the variant "mode" and its cell never reads it/,
  );
});

test("catches one unread key beside one that is read", () => {
  const source = "const tone = variant.tone;";
  const problems = checkVariantsRendered(entry({ tone: ["a"], size: ["sm"] }), source);
  assert.equal(problems.length, 1, problems.join("\n"));
  assert.match(problems[0], /"size"/);
});

test("catches an entry with variants and no cell file", () => {
  assert.match(
    checkVariantsRendered(entry({ mode: ["single"] }), null).join("\n"),
    /has no cell at src\/catalog\/cells\/Probe\.tsx/,
  );
});

test("a similarly named prop is not mistaken for the variant", () => {
  // `mode` appears, and not as an axis this cell renders. A rule matching the
  // bare word would pass this and catch nothing.
  const source = "const mode = props.mode ?? 'single'; return <Probe mode={mode} />;";
  assert.match(
    checkVariantsRendered(entry({ mode: ["single"] }), source).join("\n"),
    /never reads it/,
  );
});

/* ---- Against the real catalogue --------------------------------------- */

test("every entry in the catalogue renders every axis it declares", () => {
  const problems = catalogMeta.flatMap((each) => checkVariantsRendered(each, cellFor(each.name)));
  assert.deepEqual(problems, [], problems.join("\n"));
});

test("the rule guards a real number of axes, not zero", () => {
  // The failure this file exists to make impossible, applied to itself: a
  // mapping that silently finds no cells would pass the test above with no
  // entries checked at all.
  const withVariants = catalogMeta.filter((each) => Object.keys(each.variants).length > 0);
  assert.ok(withVariants.length > 30, `only ${withVariants.length} entries declare variants`);
  for (const each of withVariants) {
    assert.ok(cellFor(each.name), `no cell found for ${each.name}`);
  }
});
