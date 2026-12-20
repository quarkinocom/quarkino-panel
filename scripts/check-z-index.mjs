#!/usr/bin/env node
/**
 * Fails if any file under src/ carries a numeric z-index.
 *
 * Layering is a single scale (see .claude/skills/window-manager/SKILL.md).
 * The moment one component opts out with a literal, the scale stops being a
 * scale — which is how the inherited code reached `z-99999`.
 *
 * The full no-literals check landed as a test; this stays a script
 * because it also has to read CSS, which that rule does not.
 *
 * `--root <dir>` points it at somewhere other than `src`. That is what lets
 * tests/gates/scanners.test.ts run it against fixtures that are known to be
 * bad and known to be good, rather than a person pasting a violation in and
 * taking it out again — which is how three of this repo's four gate defects
 * came to be found by accident.
 */
import { readFileSync } from "node:fs";
import { glob } from "node:fs/promises";

const NUMERIC_Z = /(?<![\w-])-?z-\[?\d+\]?(?![\w-])/g;

/**
 * Blank every comment, keeping line breaks so line numbers survive.
 *
 * The other three scanners already do this and this one did not, which showed
 * up the first time a component's doc comment explained *why* the inherited
 * code reached `z-99999` — the rule reported the sentence describing the rule.
 * `check-hardcoded-strings` learned the same lesson earlier and states it
 * plainly: a rule that flags its own explanation is a rule people delete the
 * explanation from.
 */
function blankComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "))
    .replace(/\/\/[^\n]*/g, (m) => " ".repeat(m.length));
}

const rootFlag = process.argv.indexOf("--root");
const root = rootFlag === -1 ? "src" : process.argv[rootFlag + 1];

const files = [];
for await (const f of glob(`${root}/**/*.{tsx,ts,css}`)) files.push(f);
const offences = [];

for (const file of files) {
  const raw = readFileSync(file, "utf8");
  // CSS keeps its comments: the token block below is explained in one, and the
  // existing `--z-index-` guard already covers it.
  const source = file.endsWith(".css") ? raw : blankComments(raw);
  source.split("\n").forEach((line, index) => {
    // the token definitions and the comment explaining them are the one place
    // numbers are allowed to appear
    if (file.endsWith(".css") && /--z-index-|^\s*\*|^\s{5}/.test(line)) return;
    for (const match of line.matchAll(NUMERIC_Z)) {
      offences.push(`${file}:${index + 1}  ${match[0]}`);
    }
  });
}

if (offences.length) {
  console.error(
    `\nNumeric z-index found in ${offences.length} place(s).\n` +
      `Use a token from the layering scale instead — z-chrome, z-window,\n` +
      `z-modal, z-overlay, z-toast, z-palette, z-progress, or z-raised /\n` +
      `z-below for local in-flow stacking inside one component.\n`,
  );
  offences.forEach((o) => console.error("  " + o));
  process.exit(1);
}
console.log(`z-index scale clean across ${files.length} files.`);
