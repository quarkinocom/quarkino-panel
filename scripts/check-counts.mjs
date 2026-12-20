#!/usr/bin/env node
/**
 * Holds the documentation to what the tree actually says — its counts, and the
 * paths it names.
 *
 * That file is loaded into every session's context, so a number in it that is
 * wrong is wrong for every session that reads it. Several were, and two
 * contradicted each other sixty lines apart: `src/components/ui/` "holds 81
 * files" and "now holds 46 files".
 *
 * **The hard part is not updating numbers, it is knowing which ones may be
 * updated.** They come in three kinds and only one is this scanner's business:
 *
 *   1. A claim about the tree as it is now — *"the catalogue is at 119
 *      entries"*. Rots on its own. **This is what is checked.**
 *   2. A record of a measurement taken at a moment — *"measured over all 94
 *      entries before choosing"*, *"130 of 325 combinations"*. Ninety-four was
 *      right when it was measured. Rewriting it would turn an accurate record
 *      into a false one, and these are the majority of the numbers in the file.
 *   3. A claim about the issue tracker — *"61 issues across 7 milestones"*. Not in the
 *      tree, and a build gate must not need the network to pass.
 *
 * Nothing in the file distinguished (1) from (2), which was the actual defect:
 * a reader could not tell which figures were supposed to still be true. The
 * marker is what says so, and it is as much for the next person editing the
 * prose as for this script.
 *
 * **Marked rather than pattern-matched**, deliberately. A scanner that went
 * looking for "the number before the word *entries*" would find kind (2) as
 * well and could not tell the difference — and a rule that rewrites history to
 * make itself pass is worse than no rule.
 *
 * `--write` updates the marked numbers in place; `--check` fails instead, which
 * is what `npm run lint` runs. `catalog.mjs --check` is the precedent: a
 * committed artefact that has gone stale is already a red build here.
 *
 * `--root <dir>` points it at a fixture tree, so
 * `tests/gates/scanners.test.ts` can prove it in both directions rather than
 * somebody pasting a wrong number in and taking it out again.
 *
 * **The orphan rule below earns its keep immediately**, and it did so on its
 * author: a marker written into `CLAUDE.md`'s own prose as an *example* of the
 * convention was reported within a minute of the rule existing — twice. That is
 * precisely what it will do to a marker renamed here and forgotten there, which
 * is this whole file's failure one level up.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const args = process.argv.slice(2);
const rootFlag = args.indexOf("--root");
const root = rootFlag === -1 ? "." : args[rootFlag + 1];
const write = args.includes("--write");

const read = (path) => readFileSync(join(root, path), "utf8");
const listDir = (path) => {
  try {
    return readdirSync(join(root, path));
  } catch {
    return [];
  }
};

/**
 * What each marker counts, and the one place the arithmetic lives.
 *
 * Every one of these is answerable by reading the tree — no network, no build,
 * no test run. That boundary is why the Gates table's test counts are not here:
 * they need a run, `lint` has to stay cheap, and the suites already print their
 * own coverage on every run. A gate that states its own bound does not need the
 * documentation to restate it.
 */
function counts() {
  const catalog = JSON.parse(read("public/catalog.json"));
  const entries = catalog.entries ?? [];
  const combinations = entries.reduce(
    (total, entry) =>
      total + Object.values(entry.variants ?? {}).reduce((n, values) => n * values.length, 1),
    0,
  );
  const ui = listDir("src/components/ui");

  return {
    "catalog-entries": entries.length,
    "catalog-states": entries.reduce((n, entry) => n + (entry.states?.length ?? 0), 0),
    "catalog-combinations": combinations,
    // Components and the modules beside them, counted separately because the
    // distinction is the one `NOT_A_PRIMITIVE` exists for: a `.tsx` in here
    // owes the catalogue an entry, a `.ts` beside it is the half a test can
    // hold and owes nothing.
    "ui-components": ui.filter((file) => file.endsWith(".tsx")).length,
    "ui-modules": ui.filter((file) => file.endsWith(".ts")).length,
    skills: listDir(".claude/skills").filter((name) => !name.includes(".")).length,
    scanners: listDir("scripts").filter((f) => f.startsWith("check-") && f.endsWith(".mjs")).length,
    // The bundle's ceilings, read out of the module that enforces them,
    // so `performance-budget` cannot quote a ceiling the check does not hold.
    // Source text rather than an import, so `--root` reaches a fixture tree.
    ...budget("CHUNK_CEILING_KB", "bundle-chunk-ceiling"),
    ...budget("TOTAL_GROWTH_KB", "bundle-growth"),
    ...budget("TOTAL_CEILING_KB", "bundle-total-ceiling"),
    ...budget("ROUTE_CEILING_KB", "bundle-route-ceiling"),
  };
}

function budget(constant, name) {
  if (!existsSync(join(root, "scripts/bundle-budget.mjs"))) return {};
  const found = new RegExp(`export const ${constant} = (\\d+);`).exec(
    read("scripts/bundle-budget.mjs"),
  );
  if (!found) throw new Error(`scripts/bundle-budget.mjs no longer declares ${constant}.`);
  return { [name]: Number(found[1]) };
}

/**
 * A marked number is the last number in the 80 characters before its marker.
 *
 * Eighty rather than "the number immediately before" because the prose puts
 * bold markers, a unit and sometimes a clause between the two — *"holds **119
 * entries**, one per primitive <!--#catalog-entries-->"* — and a rule that only
 * matched a digit touching the comment would push the marker into the middle of
 * every sentence it is meant to stay out of the way of.
 */
const WINDOW = 80;
const marker = (name) => new RegExp(`<!--#${name}-->`, "g");

/**
 * Small counts are written as words in this file — *"eslint plus **seven**
 * scanners"* — and they should stay that way.
 *
 * The alternative was to make the prose write `7`, and that is the mechanism
 * bending the document instead of fitting it. A count is read by people and by
 * models, and "eslint plus 7 scanners" is worse writing for no gain. So a
 * marked figure may be a numeral or a word up to twenty, and `--write` puts it
 * back in whichever form it found.
 */
const WORDS = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
  "twenty",
];
const FIGURE = new RegExp(
  `(\\d[\\d,]*|\\b(?:${WORDS.join("|")})\\b)(?![\\s\\S]*(?:\\d|\\b(?:${WORDS.join("|")})\\b))`,
);

/** Back to the same form it was written in, so the prose keeps its voice. */
const render = (value, wasWord) =>
  wasWord && value <= 20 ? WORDS[value] : value.toLocaleString("en-US");

function locate(source, name) {
  const found = [];
  for (const hit of source.matchAll(marker(name))) {
    const before = source.slice(Math.max(0, hit.index - WINDOW), hit.index);
    const match = before.match(FIGURE);
    if (!match) {
      found.push({ index: hit.index, broken: true });
      continue;
    }
    const text = match[1];
    const word = WORDS.indexOf(text.toLowerCase());
    const at = hit.index - before.length + before.lastIndexOf(text);
    found.push({
      index: at,
      text,
      wasWord: word !== -1,
      value: word === -1 ? Number(text.replaceAll(",", "")) : word,
    });
  }
  return found;
}

/**
 * Both documents a person reads before touching this repository.
 *
 * `CLAUDE.md` is the argument log and `README.md` is where somebody who has
 * never seen the base starts — and the second one is *more* exposed, not less:
 * it is the first file a fork's developer opens, and a wrong figure there is
 * wrong in the one place nobody has the context to doubt it.
 *
 * A marker has to appear in **at least one** of them, not in both. The two
 * documents answer different questions and neither owes the other a number:
 * the README says how many components there are because that is what somebody
 * arriving wants to know; `CLAUDE.md` says how many scanners there are because
 * that is what somebody about to write an eleventh wants to know.
 */
const SKILLS_ROOT = ".claude/skills";

/** Every `SKILL.md`, in a fixed order so a report reads the same twice. */
function skillDocuments() {
  const dir = join(root, SKILLS_ROOT);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .sort()
    .map((name) => `${SKILLS_ROOT}/${name}/SKILL.md`)
    .filter((path) => existsSync(join(root, path)));
}

/**
 * The skills carry marked figures too, or may.
 *
 * They were outside this sweep until recently, and `performance-budget` is what
 * that cost: it states a total client JS figure that the tree passed by 48%,
 * one legal step at a time, and nothing could say so because the only file
 * anything read was `CLAUDE.md`. Whether a given number in a skill *should*
 * carry a marker is the same question it is here — a figure describing the tree
 * as it is now does, a measurement taken at the time is history and must not be
 * touched — and this only makes the answer expressible.
 */
const GUIDES_ROOT = "docs";

/**
 * The fork handbook, and anything else that lands beside it.
 *
 * `docs/` is the one part of the documentation written to be read **in a
 * fork**, which makes it the most exposed of all of them: a fork's developer
 * has no way to doubt a path or a figure there, and no base session ever opens
 * it to notice. It is swept on the skills' own argument from before — the only
 * file anything read was `CLAUDE.md`, and a document outside the sweep rots
 * without anything able to say so.
 *
 * Flat rather than recursive, deliberately: a nested guide is a guide nobody
 * finds, and a rule that reaches for one implies the nesting is expected.
 */
function guideDocuments() {
  const dir = join(root, GUIDES_ROOT);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .sort()
    .filter((name) => name.endsWith(".md"))
    .map((name) => `${GUIDES_ROOT}/${name}`);
}

const DOCS = ["CLAUDE.md", "README.md", ...skillDocuments(), ...guideDocuments()];
const documents = DOCS.filter((path) => existsSync(join(root, path))).map((path) => ({
  path,
  source: read(path),
}));

// Skipping a document that is not there is what lets `--root` point at a
// fixture holding one of them. Skipping *every* document is a run that checks
// nothing and reports a pass, which is the failure this whole file is about.
if (documents.length === 0) {
  console.error(`  none of ${DOCS.join(", ")} exists under ${root} — there is nothing to check.`);
  process.exit(1);
}
const expected = counts();

const unmarked = [];
const wrong = [];
const broken = [];
const edits = [];

for (const [name, value] of Object.entries(expected)) {
  let seen = 0;
  for (const doc of documents) {
    const found = locate(doc.source, name);
    seen += found.length;
    for (const hit of found) {
      if (hit.broken) {
        broken.push({ name, doc: doc.path });
        continue;
      }
      if (hit.value !== value) {
        wrong.push({ name, doc: doc.path, said: hit.text, is: value });
        edits.push({ ...hit, value, doc: doc.path });
      }
    }
  }
  if (seen === 0) unmarked.push(name);
}

// A marker naming something this script does not count is a marker nobody
// maintains, which is the failure the whole file is about, one level up.
const known = new Set(Object.keys(expected));
const orphans = documents.flatMap((doc) =>
  [...doc.source.matchAll(/<!--#([a-z-]+)-->/g)]
    .map((m) => m[1])
    .filter((name) => !known.has(name))
    .map((name) => ({ name, doc: doc.path })),
);

if (write && edits.length) {
  for (const doc of documents) {
    const mine = edits.filter((edit) => edit.doc === doc.path);
    if (mine.length === 0) continue;
    let source = doc.source;
    // Back to front, so an earlier replacement cannot move a later index.
    for (const edit of mine.sort((a, b) => b.index - a.index)) {
      const replacement = render(edit.value, edit.wasWord);
      source =
        source.slice(0, edit.index) + replacement + source.slice(edit.index + edit.text.length);
    }
    writeFileSync(join(root, doc.path), source);
  }
  const where = [...new Set(edits.map((edit) => edit.doc))].join(" and ");
  console.log(`counts: updated ${edits.length} figure(s) in ${where}.`);
  process.exit(0);
}

/* ---- And the paths the documentation names ----------------------------- */

/**
 * A file named in backticks that the repository does not have.
 *
 * The second rule, in the same script rather than an eleventh, on
 * `check-form-primitives`' precedent: it is the same subject — *a claim the
 * documentation makes about the tree* — and the walk that reads these files is
 * already paid for.
 *
 * `CLAUDE.md` said `scripts/check-calendar.mjs` *"round-trips 2,922 Jalali days
 * on every lint"*. There is no such file, and there had not been since phase 6
 * moved the round-trip into `tests/lib/calendar.test.ts` — which `CLAUDE.md`
 * itself records two sections later, in the sentence about *"the calendar and
 * branding suites that used to be scripts"*. Two sections of one document
 * disagreeing, for two phases, and every session that went looking for the
 * scanner paid for it.
 *
 * Swept over `CLAUDE.md`, `README.md`, `CHANGELOG.md` and all 30 skills: **239
 * path-shaped references, and that was the only dead one.** A rule over a clean
 * tree is the cheapest there is and the only kind that can still be true
 * tomorrow, which is the argument made for its own static sweep.
 */
const DOC_GLOBS = [...DOCS, "CHANGELOG.md"];
// `CHANGELOG.md` is swept for paths and never for figures: a released entry is a
// record of what that release contained, and a figure that gets rewritten is not
// a record. It carries none, deliberately, and says so.

/** Where a repository path can start. Anything else in backticks is prose. */
const PATH_ROOTS = /^(?:scripts|src|tests|e2e|messages|public|fork-template|\.claude|\.github)\//;

/**
 * What a reference may leave out, resolved rather than excluded.
 *
 * The prose names a module the way an import does — `src/config/navigation`,
 * `tests/design-system/no-literals` — and both of those are real files with an
 * extension. Excluding extensionless references would have been the easy fix
 * and would have made the rule blind to a whole shape of dead path; trying the
 * extensions is what a reader does, so it is what this does.
 */
const EXTENSIONS = [
  "",
  ".ts",
  ".tsx",
  ".mjs",
  ".js",
  ".json",
  ".md",
  ".css",
  // A test is named by its subject here — `tests/design-system/no-literals` —
  // which is how the skills refer to them and how a reader would look for one.
  ".test.ts",
  ".test.tsx",
];

const resolvesToSomething = (path) =>
  EXTENSIONS.some((extension) => existsSync(join(root, path + extension)));

/**
 * In a fork, a path the documentation names may be one the fork **removed on
 * purpose**, and that is not a stale reference.
 *
 * This rule shipped without this half and turned the `fork` CI job red on its
 * first run: a trial fork deletes `src/demo/` and the fork tooling, and 27
 * sentences across `CLAUDE.md`, `README.md`, five skills and `CHANGELOG.md`
 * legitimately go on naming them — the documentation is describing **the
 * base**, which is exactly what a fork inherits it to read.
 *
 * The two modes are `check-fork-boundary`'s own, which is where the shape
 * comes from: *in the base the manifest is a plan, in a fork it is a record.*
 * `check-radius.mjs` needed the same distinction earlier for a `PILLS` entry
 * naming a file inside `src/demo/`, and this is the third scanner to want it —
 * a scanner that reads the tree has to know which tree it is standing in.
 *
 * Deliberately **narrow**: only what the manifest says a fork removes is
 * forgiven, so a fork's own documentation still cannot rot. Skipping the whole
 * rule in fork mode would have been one line and would have handed every fork
 * a permanently unchecked docs tree.
 */
const forked = existsSync(join(root, ".base-version"));
const removedByForking = (() => {
  if (!forked) return [];
  try {
    const manifest = JSON.parse(read("fork.manifest.json"));
    return [...(manifest.delete ?? []), ...(manifest.forkTooling ?? [])];
  } catch {
    // A fork that deleted its manifest has no record of what it removed, and
    // guessing is worse than reporting. It gets the base's rule.
    return [];
  }
})();

const forkRemoved = (path) =>
  removedByForking.some((gone) => path === gone || path.startsWith(`${gone}/`));

const deadPaths = [];
for (const path of DOC_GLOBS) {
  if (!existsSync(join(root, path))) continue;
  const source = read(path);
  for (const hit of source.matchAll(/`([^`\s]+)`/g)) {
    const named = hit[1];
    // A glob or a placeholder is a shape, not a file.
    if (!PATH_ROOTS.test(named) || /[*{}<>|]/.test(named)) continue;
    if (resolvesToSomething(named)) continue;
    // Named, absent, and the fork was told to remove it: the sentence is about
    // the base and is still true of it.
    if (forkRemoved(named)) continue;
    deadPaths.push({ named, doc: path });
  }
}

const problems = wrong.length + unmarked.length + broken.length + orphans.length + deadPaths.length;
if (problems > 0) {
  console.error(`\nThe documentation disagrees with the tree in ${problems} place(s).\n`);
  for (const { name, doc, said, is } of wrong) {
    console.error(`  ${name}: ${doc} says ${said}, the tree says ${is}`);
  }
  for (const name of unmarked) {
    console.error(
      `  ${name}: nothing in the documentation carries <!--#${name}--> — the figure is unowned`,
    );
  }
  for (const { name, doc } of broken) {
    console.error(
      `  ${name}: <!--#${name}--> in ${doc} has no figure in the ${WINDOW} characters before it`,
    );
  }
  for (const { name, doc } of orphans) {
    console.error(`  ${name}: marked in ${doc} but this script counts no such thing`);
  }
  for (const { named, doc } of deadPaths) {
    console.error(`  ${doc} names \`${named}\`, and the repository does not have it`);
  }
  console.error(`\nRun \`node scripts/check-counts.mjs --write\` to update them.`);
  console.error(
    `Only numbers that describe the tree *as it is now* carry a marker. A number\n` +
      `recording a measurement taken at the time — "measured over all 94 entries" —\n` +
      `is history and must not be touched.\n`,
  );
  process.exit(1);
}

console.log(
  `counts: ${Object.keys(expected).length} figures agree with the tree across ` +
    `${documents.length} document(s), and every path they name exists.`,
);
