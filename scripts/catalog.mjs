#!/usr/bin/env node
/**
 * Emits the machine-readable catalogue index, and guards it.
 *
 * `node scripts/catalog.mjs`          writes public/catalog.json
 * `node scripts/catalog.mjs --check`  fails if it would differ, or if a
 *                                     primitive has no entry
 *
 * The check mode is what makes "generated, never hand-maintained" true rather
 * than aspirational: an index committed by hand, or left stale after an entry
 * changed, fails the build instead of quietly answering with an old inventory.
 *
 * It imports `src/catalog/meta.ts` through Node's type stripping, which is why
 * that file carries no React and no path aliases — the index and the rendered
 * pages read one declaration, so they cannot disagree.
 */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { catalogMeta } from "../src/catalog/meta.ts";
import {
  NOT_A_PRIMITIVE,
  checkFormControl,
  checkKeywords,
  checkOverlay,
  checkUndemonstrated,
  checkVariantsRendered,
} from "./catalog-rules.mjs";

const OUTPUT = "public/catalog.json";
const FORMAT_VERSION = 1;

const check = process.argv.includes("--check");
let failures = 0;
const fail = (message) => {
  failures++;
  console.error(`  ${message}`);
};

/* ---- Coverage: every primitive has an entry --------------------------- */

const files = readdirSync("src/components/ui")
  .filter((file) => file.endsWith(".tsx"))
  .map((file) => file.replace(/\.tsx$/, ""))
  .filter((name) => !NOT_A_PRIMITIVE.has(name));

const covered = new Set(
  catalogMeta.map((entry) =>
    entry.sourcePath
      .split("/")
      .pop()
      .replace(/\.tsx$/, ""),
  ),
);
for (const file of files) {
  if (!covered.has(file)) {
    fail(
      `src/components/ui/${file}.tsx has no catalogue entry. Add ` +
        `src/catalog/entries/<Name>.ts and src/catalog/cells/<Name>.tsx, then name ` +
        `them in meta.ts and render.tsx.`,
    );
  }
}

/* ---- The entries themselves say something ----------------------------- */

/**
 * The cell that renders an entry's matrix, as text.
 *
 * By convention every entry has one at `src/catalog/cells/<Name>.tsx`, and all
 * ninety do — the rule that reads this treats a missing one as the failure it
 * is rather than as an exemption.
 */
const cellSource = (entry) => {
  try {
    return readFileSync(`src/catalog/cells/${entry.name}.tsx`, "utf8");
  } catch {
    return null;
  }
};

const names = new Set();
for (const entry of catalogMeta) {
  const at = `entry "${entry.name}"`;
  if (names.has(entry.name)) fail(`${at} is declared twice.`);
  names.add(entry.name);

  for (const field of [
    "name",
    "importPath",
    "sourcePath",
    "kind",
    "summary",
    "whenNotToUse",
    "example",
  ]) {
    if (!entry[field]) fail(`${at} is missing ${field}.`);
  }
  // The field component-catalog says prevents duplication only works if it
  // says something the summary does not.
  if (entry.whenNotToUse && entry.whenNotToUse === entry.summary) {
    fail(`${at} restates its summary in whenNotToUse.`);
  }
  if (!entry.states?.length) fail(`${at} declares no states.`);
  if (!entry.keywords?.length)
    fail(`${at} has no keywords, so nobody who does not know its name can find it.`);
  if (!entry.skills?.length) fail(`${at} links to no skill.`);
  for (const related of entry.related ?? []) {
    if (!catalogMeta.some((other) => other.name === related)) {
      fail(`${at} points at "${related}", which is not in the catalogue.`);
    }
  }
  // "Declares some states" let an entry omit `invalid` and pass. An entry
  // that is a form control says so, and is then held to all four.
  for (const problem of checkFormControl(entry)) fail(problem);
  for (const problem of checkKeywords(entry)) fail(problem);
  // And a state that says out loud it does not demonstrate itself. The claim
  // is settled in the browser; the shape of the record is settled here.
  for (const problem of checkUndemonstrated(entry)) fail(problem);
  // And the states that live inside a surface the cell only opens on demand.
  // The gate opens them; this settles which ones it is told to open.
  for (const problem of checkOverlay(entry)) fail(problem);
  // And a declared variant its cell never reads, which draws the same grid
  // once per value under different headings.
  for (const problem of checkVariantsRendered(entry, cellSource(entry))) fail(problem);
}

/* ---- Emit -------------------------------------------------------------- */

const index = {
  formatVersion: FORMAT_VERSION,
  // Stamped only when writing. In check mode the committed timestamp is kept,
  // so a re-run does not report drift purely because time passed.
  generatedAt: new Date().toISOString(),
  entries: catalogMeta,
};

const serialise = (value) => `${JSON.stringify(value, null, 2)}\n`;

if (check) {
  let existing;
  try {
    existing = JSON.parse(readFileSync(OUTPUT, "utf8"));
  } catch {
    fail(`${OUTPUT} is missing. Run: npm run catalog`);
  }
  if (existing) {
    if (existing.formatVersion !== FORMAT_VERSION) {
      fail(`${OUTPUT} is format v${existing.formatVersion}; this build emits v${FORMAT_VERSION}.`);
    }
    if (serialise(existing.entries) !== serialise(catalogMeta)) {
      fail(`${OUTPUT} is stale. Run: npm run catalog`);
    }
  }
  if (failures) {
    console.error(`\n${failures} catalogue problem(s).\n`);
    process.exit(1);
  }
  console.log(
    `catalogue index current: ${catalogMeta.length} entries, ${files.length} primitives covered.`,
  );
} else {
  if (failures) {
    console.error(`\n${failures} catalogue problem(s); nothing written.\n`);
    process.exit(1);
  }
  writeFileSync(OUTPUT, serialise(index));
  console.log(`wrote ${OUTPUT}: ${catalogMeta.length} entries.`);
}
