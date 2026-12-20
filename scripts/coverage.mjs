#!/usr/bin/env node
/**
 * Both halves of the suite, with coverage, held to a floor per directory.
 *
 * `test:coverage` used to run the unit half alone and gate nothing, so the
 * DOM half — every component test — was never measured. This runs both halves
 * exactly as `npm test` does, merges what they covered, and fails when a
 * directory falls below the floor written for it in `coverage-floors.json`.
 *
 * **Functions and branches, not lines.** Node reports a line as covered when
 * no uncovered block touches it, so every comment counts as covered — and this
 * repository argues in comments. Line coverage here read 96%; the same run is
 * 89.6% of functions and 82.4% of branches. Both of those count only code.
 *
 * **A file no test loads is not in the report at all**, which is Node's
 * behaviour and not a choice. So the table also says how many of each
 * directory's files were loaded, and that is floored too: otherwise a new
 * untested module would raise a directory's percentage rather than lower it.
 *
 * **A floor, not a target** — the lesson about a threshold that only
 * ratchets. The floors sit a little under what was measured, and nothing here
 * raises them: they exist to catch a directory losing its tests, not to make a
 * number grow for its own sake. A directory the table has not heard of fails,
 * so a new one is decided rather than exempted by default.
 */
import { spawn } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const floors = JSON.parse(readFileSync(join(root, "coverage-floors.json"), "utf8"));

/** One half of the suite, with its coverage written to `lcov`. Resolves to its exit code. */
function half(pattern, dom, lcov) {
  const args = [
    "--import",
    "tsx",
    ...(dom ? ["--import", "./tests/support/dom.ts"] : []),
    "--disable-warning=ExperimentalWarning",
    "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON",
    "--test",
    "--experimental-test-coverage",
    "--test-coverage-include=src/**",
    "--test-reporter=dot",
    "--test-reporter-destination=stdout",
    "--test-reporter=lcov",
    `--test-reporter-destination=${lcov}`,
    pattern,
  ];
  return new Promise((done) => {
    const child = spawn(process.execPath, args, {
      cwd: root,
      stdio: ["ignore", "inherit", "inherit"],
    });
    child.on("exit", (code) => done(code ?? 1));
  });
}

/**
 * Where a function is, as a key that means the same thing in both halves.
 *
 * Not its name alone, which is what this merged on first and what made the
 * floor flaky: V8 numbers anonymous functions in the order a process happens
 * to compile them, so `anonymous_68` in the unit half was `anonymous_70` in
 * the DOM half, and a hit on one was credited to a different function. The
 * same file read 100% on one CI run and 96.9% on the next with nothing in it
 * changed. Real names repeat too — `calendarFor` is both the function and the
 * getter the transform writes for its export. So the key is the line and the
 * name, with an anonymous function's number dropped.
 */
const functionKey = (line, name) => `${line}:${name.replace(/^anonymous_\d+$/, "anonymous")}`;

/** The transform's own module helpers — `__export`, `__toCommonJS` — which are not source. */
const isTransformHelper = (name) => name.startsWith("__");

/**
 * One line's branches from each report, folded into one reading.
 *
 * A `BRDA` record's second field is not a place in the source: V8 numbers the
 * blocks of the functions a process happened to run, in the order it met
 * them, so the same branch is `22,14,0` in the unit half and `22,11,0` in the
 * DOM half. Merged on that key, every file both halves load gained a phantom
 * copy of each branch the second half did not take, and a directory's branch
 * figure fell each time a new test merely imported it. The line is the only
 * field both halves agree on, so a line is taken from whichever report covered
 * the most of it, padded to the most branches any report found there. That can
 * credit fewer hits than a true union, never more.
 */
function foldLine(kept, next) {
  const covered = (hits) => hits.filter((count) => count > 0).length;
  const best = !kept || covered(next) > covered(kept) ? next : kept;
  const length = Math.max(kept?.length ?? 0, next.length);
  return [...best, ...Array(length - best.length).fill(0)];
}

/** Function and branch hits per file, merged across every report given. */
export function mergeLcov(texts) {
  const files = new Map();
  /** Per file, per line, the branch hits each report gave, folded as they arrive. */
  const branchLines = new Map();
  for (const text of texts) {
    /** This report's branches, per file and line, before they are folded in. */
    const own = new Map();
    let current = null;
    let currentFile = null;
    // `FN:` records name a function and its line; the `FNDA:` records that
    // follow give the hits in the same order, so they are paired by position.
    let lines = [];
    let hitIndex = 0;
    for (const line of text.split("\n")) {
      if (line.startsWith("SF:")) {
        const file = relative(root, line.slice(3));
        currentFile = file;
        current = files.get(file) ?? { functions: new Map(), branches: new Map() };
        files.set(file, current);
        lines = [];
        hitIndex = 0;
      } else if (line.startsWith("FN:") && current) {
        lines.push(Number(line.slice(3).split(",")[0]));
      } else if (line.startsWith("FNDA:") && current) {
        const [hits, ...rest] = line.slice(5).split(",");
        const name = rest.join(",");
        const at = lines[hitIndex++];
        if (isTransformHelper(name)) continue;
        const key = functionKey(at ?? "?", name);
        current.functions.set(key, (current.functions.get(key) ?? 0) + Number(hits));
      } else if (line.startsWith("BRDA:") && current) {
        const parts = line.slice(5).split(",");
        const hits = parts[3] === "-" ? 0 : Number(parts[3]);
        const byLine = own.get(currentFile) ?? new Map();
        own.set(currentFile, byLine);
        byLine.set(parts[0], [...(byLine.get(parts[0]) ?? []), hits]);
      }
    }
    for (const [file, byLine] of own) {
      const merged = branchLines.get(file) ?? new Map();
      branchLines.set(file, merged);
      for (const [at, hits] of byLine) merged.set(at, foldLine(merged.get(at), hits));
    }
  }
  for (const [file, byLine] of branchLines) {
    const branches = files.get(file).branches;
    for (const [at, hits] of byLine)
      hits.forEach((count, index) => branches.set(`${at},${index}`, count));
  }
  return files;
}

/** The directory a file is floored under: `src/lib/<x>` and `src/components/ui` apart. */
export function groupOf(file) {
  const parts = file.split("/");
  const deep = file.startsWith("src/lib/") || file.startsWith("src/components/ui/");
  return parts.slice(0, deep ? 3 : 2).join("/");
}

function sourceFiles(dir) {
  const out = [];
  for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...sourceFiles(path));
    else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.endsWith(".d.ts")) out.push(path);
  }
  return out;
}

/** Per group: files, files loaded, functions hit, branches hit. */
export function measure(covered, files) {
  const groups = new Map();
  for (const file of files) {
    const group = groups.get(groupOf(file)) ?? {
      files: 0,
      loaded: 0,
      functions: 0,
      functionsHit: 0,
      branches: 0,
      branchesHit: 0,
    };
    group.files += 1;
    const hits = covered.get(file);
    if (hits) {
      group.loaded += 1;
      for (const count of hits.functions.values()) {
        group.functions += 1;
        if (count > 0) group.functionsHit += 1;
      }
      for (const count of hits.branches.values()) {
        group.branches += 1;
        if (count > 0) group.branchesHit += 1;
      }
    }
    groups.set(groupOf(file), group);
  }
  return groups;
}

const percent = (hit, total) => (total === 0 ? 100 : (100 * hit) / total);

/** Every way the measurement and the floors disagree, as sentences. */
export function judge(groups, table) {
  const failures = [];
  for (const [name, group] of groups) {
    if (name in table.unmeasured) continue;
    const floor = table.floors[name];
    if (!floor) {
      failures.push(
        `${name} has no floor — add one to coverage-floors.json, or say why it is unmeasured`,
      );
      continue;
    }
    const measured = {
      loaded: percent(group.loaded, group.files),
      functions: percent(group.functionsHit, group.functions),
      branches: percent(group.branchesHit, group.branches),
    };
    for (const metric of ["loaded", "functions", "branches"]) {
      if (measured[metric] < floor[metric]) {
        failures.push(
          `${name}: ${metric} ${measured[metric].toFixed(1)}% is below its floor of ${floor[metric]}%`,
        );
      }
    }
  }
  // A floor or an exemption for a directory that is not there is a list that
  // stopped describing the tree — `a11y-suppressions`' rule.
  for (const name of [...Object.keys(table.floors), ...Object.keys(table.unmeasured)]) {
    if (!groups.has(name)) failures.push(`${name} is in coverage-floors.json and not in src/`);
  }
  return failures;
}

async function main() {
  const dir = mkdtempSync(join(tmpdir(), "coverage-"));
  try {
    const unit = await half("tests/**/*.test.ts", false, join(dir, "unit.lcov"));
    const dom = await half("tests/**/*.test.tsx", true, join(dir, "dom.lcov"));
    if (unit !== 0 || dom !== 0) {
      console.error("\nThe suite failed; coverage is not judged over a red run.");
      process.exit(1);
    }
    const covered = mergeLcov([
      readFileSync(join(dir, "unit.lcov"), "utf8"),
      readFileSync(join(dir, "dom.lcov"), "utf8"),
    ]);
    const groups = measure(covered, sourceFiles("src"));

    console.log(
      `\n${"directory".padEnd(30)} ${"loaded".padStart(13)} ${"functions".padStart(10)} ${"branches".padStart(9)}`,
    );
    for (const [name, group] of [...groups].sort()) {
      const skip = name in floors.unmeasured;
      console.log(
        `${name.padEnd(30)} ${`${group.loaded}/${group.files}`.padStart(13)} ` +
          (skip
            ? "  unmeasured — " + floors.unmeasured[name]
            : `${percent(group.functionsHit, group.functions).toFixed(1).padStart(9)}% ` +
              `${percent(group.branchesHit, group.branches).toFixed(1).padStart(8)}%`),
      );
    }

    const failures = judge(groups, floors);
    if (failures.length) {
      console.error(`\n${failures.length} coverage floor(s) not met:\n  ${failures.join("\n  ")}`);
      process.exit(1);
    }
    console.log(`\ncoverage: every directory at or above its floor.`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
