/**
 * A bar's cap is one decision, and it had been made twice in the half a fork
 * deletes and not at all in the half a fork keeps.
 *
 * `ChartCanvas` declares `kind: "bar"`, is in the catalogue, and set no
 * `plotOptions.bar` at all — square bars. The two demo charts, which bypass the
 * primitive and drive ApexCharts directly, each wrote `borderRadius: 5` of
 * their own. So the panel had two bar shapes and no decision behind either.
 *
 * The corner is **not** one of the four roles and `check-radius.mjs` will
 * never see it: Apex draws the cap into an SVG path, not as a CSS
 * `border-radius`, so neither the scanner nor a browser census can read it.
 * `BAR_CORNER` carries the argument; this file is what stops a fourth call site
 * writing a number beside importing it — `icon-halo.test.ts`'s bargain, one
 * layer over.
 */
import test from "node:test";
import assert from "node:assert/strict";

import { BAR_CORNER } from "../../src/lib/charts/palette.ts";
import { readSourceFiles } from "../support/files.ts";

/**
 * The bar this was measured on: 14.6px wide on the dashboard, so a
 * semicircular cap is 7.3.
 *
 * Kept as the number rather than as a sentence because it is the whole reason
 * the cap is not on the radius scale — `panel` (8) and `surface` (12) are past
 * it, and raising this constant walks towards a lozenge rather than towards a
 * rounder bar.
 */
const MEASURED_BAR_WIDTH = 14.6;

/** Anything that hands ApexCharts a bar's geometry. */
const SCANNED = ["src/components", "src/demo", "src/catalog", "src/lib"];

const files = readSourceFiles(SCANNED);

test("the cap can be drawn on the bar it was measured on", () => {
  assert.ok(BAR_CORNER > 0, "a bar with no cap is a decision, but it is not this one");
  assert.ok(
    BAR_CORNER < MEASURED_BAR_WIDTH / 2,
    `${BAR_CORNER}px is at or past the semicircle on a ${MEASURED_BAR_WIDTH}px bar ` +
      `(${MEASURED_BAR_WIDTH / 2}px). Above that the cap stops reporting where the value is.`,
  );
});

test("the scan has files to run against", () => {
  // A scan that silently matches nothing is how a gate goes green covering
  // nothing at all, which has happened here before.
  assert.ok(files.length > 300, `only ${files.length} files found under ${SCANNED.join(", ")}`);
});

test("every chart that caps a bar reads the shared number", () => {
  const setters = files.filter(({ source }) => /borderRadiusApplication/.test(source));

  // Three today: the primitive and the two demo charts. The assertion is that
  // there are some at all — a rule over an empty set proves nothing.
  assert.ok(
    setters.length >= 3,
    `only ${setters.length} file(s) set a bar's corner. If a chart was deleted that is\n` +
      `fine; if the option was renamed, this rule has stopped reaching and needs the\n` +
      `new name rather than a lower number.`,
  );

  const strays = setters
    .filter(({ source }) => !/\bBAR_CORNER\b/.test(source))
    .map(({ path }) => `  ${path}`);

  assert.deepEqual(
    strays,
    [],
    `${strays.length} chart(s) cap a bar without the shared constant:\n\n${strays.join("\n")}\n\n` +
      `That is how the panel ended up with a square bar in the primitive and a\n` +
      `5px one in each demo chart. Import BAR_CORNER from @/lib/charts/palette.`,
  );
});

test("nobody writes a bar's corner as a literal beside importing the constant", () => {
  // The shape as it was written twice: a number handed straight to Apex.
  // Matched across the whole scan rather than in a list of known callers,
  // because the next copy will be in a file no list has heard of.
  const literals = files
    .flatMap(({ path, source }) =>
      source
        .split("\n")
        .map((line, index) => ({ path, line: index + 1, text: line }))
        .filter(({ text }) => /\bborderRadius:\s*\d/.test(text)),
    )
    .map(({ path, line, text }) => `  ${path}:${line}  ${text.trim()}`);

  assert.deepEqual(
    literals,
    [],
    `${literals.length} bar corner(s) written as a number:\n\n${literals.join("\n")}\n\n` +
      `The number lives in BAR_CORNER with the argument for it. A literal here is\n` +
      `invisible to check-radius.mjs and to every browser census, because Apex\n` +
      `draws the cap into a path rather than as a border-radius.`,
  );
});
