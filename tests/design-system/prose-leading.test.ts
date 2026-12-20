/**
 * Prose in an Arabic script gets room between its lines.
 *
 * `leading-prose` is a role: it acts only under an Arabic-script `lang`, and
 * only where a paragraph is read. The measurement behind 1.7 is at the
 * utility in `globals.css`. This holds two things. The utility stays scoped to
 * the scripts that need it, so an English page never moves. And the surfaces
 * that carry a paragraph keep carrying the role. Those surfaces are named
 * rather than inferred, because "a `<p>` in a component" also matches one-line
 * captions that should stay dense.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { repoRoot } from "../support/files.ts";

const read = (path: string) => readFileSync(`${repoRoot}/${path}`, "utf8");

/** The paragraph an operator reads, one per component. */
const PROSE = [
  "src/components/ui/empty-state.tsx",
  "src/components/ui/error-state.tsx",
  "src/components/ui/form-field.tsx",
  "src/components/ui/alert.tsx",
  "src/components/ui/alert-dialog.tsx",
  "src/components/ui/modal.tsx",
  "src/components/ui/sheet.tsx",
  "src/components/ui/toast.tsx",
  "src/components/ui/popover.tsx",
  "src/components/ui/card.tsx",
  "src/components/ui/help-panel.tsx",
];

test("the prose role acts only under an Arabic-script lang", () => {
  const css = read("src/app/globals.css");
  const block = css.match(/@utility leading-prose \{[\s\S]*?\n\}/)?.[0];
  assert.ok(block, "@utility leading-prose is missing");
  // Everything the utility sets is inside the :lang() branch, so Latin text
  // keeps the line height its size already pairs with.
  const outside = block.replace(/&:is\([^)]*\)[^{]*\{[^}]*\}/, "");
  assert.doesNotMatch(outside, /line-height/, "leading-prose sets a line height outside :lang()");
  assert.match(block, /:lang\(fa\)/);
  assert.match(css, /--app-leading-prose-arabic:\s*1\.7;/);
});

test("every surface that carries a paragraph carries the role", () => {
  const missing = PROSE.filter((path) => !/\bleading-prose\b/.test(read(path)));
  assert.deepEqual(missing, [], `these draw a paragraph without leading-prose: ${missing}`);
});
