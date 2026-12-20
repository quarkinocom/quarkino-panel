#!/usr/bin/env node
/**
 * How much the tests would notice.
 *
 * Coverage says a line ran. It does not say a test would fail if the line were
 * wrong — and for the pure core, where a silent wrong answer costs most, that
 * is the question. So each module below is changed one operator at a time
 * (`===` to `!==`, `<` to `<=`, `&&` to `||`, `true` to `false`, a `!`
 * removed), its own tests are run against each change, and a change no test
 * notices is a **surviving mutant**: a line the suite covers and does not
 * check.
 *
 * Hand-rolled rather than a mutation framework, on `calendar.ts`'s bargain:
 * the TypeScript compiler this repo already has finds the operators — so
 * nothing inside a string, a comment or a type is ever touched — and a
 * framework would be a dependency, a config file and a second test runner to
 * do what forty lines of AST walk do.
 *
 * Every mutant runs in a **copy** of the tree, never in the working copy: an
 * interrupted run must not leave a mutated source file behind.
 *
 *   node scripts/mutation.mjs              every module below
 *   node scripts/mutation.mjs sanitize     one, by a substring of its path
 *   node scripts/mutation.mjs --json out   also write the survivors
 *
 * It is deliberately **not** in `verify` or the merge-request pipeline: it
 * runs each module's tests once per mutant, and its cost is stated by every
 * run. CI runs it on a schedule or by hand.
 */
import { spawn } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import ts from "typescript";

const root = resolve(import.meta.dirname, "..");

/**
 * The pure core. Their tests are not listed: they are every test
 * file that reaches the module through any chain of imports (`testsReaching`),
 * because a mutant in `calendar.ts` is caught — or not — by `DatePicker`'s
 * tests as much as by `calendar.test.ts`, and a hand-kept list said the
 * calendar scored 46% when the suite as a whole was never asked.
 */
const TARGETS = [
  "src/lib/html/sanitize.ts",
  "src/lib/format.ts",
  "src/lib/calendar.ts",
  "src/lib/api/adapters/quarkino.ts",
  "src/lib/palette/types.ts",
];

/** Where an import specifier lands, or null for a package. */
function resolveImport(from, specifier) {
  let base;
  if (specifier.startsWith("@/")) base = join(root, "src", specifier.slice(2));
  else if (specifier.startsWith(".")) base = resolve(dirname(from), specifier);
  else return null;
  for (const candidate of [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    join(base, "index.ts"),
    join(base, "index.tsx"),
  ]) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  return null;
}

function sourceFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...sourceFiles(path));
    else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.endsWith(".d.ts")) out.push(path);
  }
  return out;
}

/** Every test file that imports `target`, directly or through anything it imports. */
export function testsReaching(target) {
  const importers = new Map(); // module -> files that import it
  for (const file of [...sourceFiles(join(root, "src")), ...sourceFiles(join(root, "tests"))]) {
    const { importedFiles } = ts.preProcessFile(readFileSync(file, "utf8"), true, true);
    for (const { fileName } of importedFiles) {
      const resolved = resolveImport(file, fileName);
      if (!resolved) continue;
      if (!importers.has(resolved)) importers.set(resolved, new Set());
      importers.get(resolved).add(file);
    }
  }
  const seen = new Set();
  const queue = [join(root, target)];
  while (queue.length) {
    const current = queue.pop();
    for (const importer of importers.get(current) ?? []) {
      if (seen.has(importer)) continue;
      seen.add(importer);
      queue.push(importer);
    }
  }
  return [...seen]
    .filter((file) => /\.test\.tsx?$/.test(file))
    .map((file) => relative(root, file))
    .sort();
}

/**
 * Survivors that are **equivalent**: a change that cannot alter what the
 * module does, so no test could ever kill it. Each was read and argued, once
 *, and is matched by the source it sits in and the change made — never
 * by line number, which moves under every edit. A match is reported as
 * *equivalent* with its reason; anything else that survives is a finding.
 *
 * An entry nothing matches is reported too, the way `a11y-suppressions`
 * reports an unused record: the code it excused has changed, and the excuse
 * has to be argued again rather than carried forward.
 */
export const EQUIVALENT = [
  {
    file: "src/lib/html/sanitize.ts",
    source: 'attribute === "class" || attribute === "id"',
    label: "|| → &&",
    reason:
      "belt and braces: no tag's allowlist names class or id, so the allowlist drops them whether this line does or not",
  },
  {
    file: "src/lib/html/sanitize.ts",
    source: 'attribute === "srcset"',
    label: "=== → !==",
    reason:
      "the srcset comparison guards an attribute no tag's allowlist permits; it is there for the day one does",
  },
  {
    file: "src/lib/html/sanitize.ts",
    source: "node.children.length - 1",
    label: "- → +",
    reason: "starting past the end only meets the `if (!child) continue` guard twice",
  },
  {
    file: "src/lib/format.ts",
    source: 'cal === "persian" ? 1400 : 2020',
    label: "=== → !==",
    reason: "a month's name does not depend on the year it is read from",
  },
  {
    file: "src/lib/format.ts",
    source: 'normalised === "-" || normalised === "."',
    label: "|| → &&",
    reason: 'Number("-") and Number(".") are NaN, which the finiteness check refuses anyway',
  },
  {
    file: "src/lib/format.ts",
    source: "bytes === null || bytes === undefined",
    label: "|| → &&",
    reason: "Number.isFinite refuses null and undefined on its own",
  },
  {
    file: "src/lib/calendar.ts",
    source: "(daysBefore + day - 1) * MS_PER_DAY",
    label: "- → +",
    reason: "the guess only seeds a search of ±5 days that confirms by converting back",
  },
  {
    file: "src/lib/calendar.ts",
    source: "offset <= 5",
    label: "<= → <",
    reason: "the guess is never five days out, so the search never needs its last step",
  },
  {
    file: "src/lib/calendar.ts",
    source: "guess + direction * offset * MS_PER_DAY",
    label: "+ → -",
    reason:
      "the search tries both directions at every offset, so flipping one flips the order only",
  },
  {
    file: "src/lib/calendar.ts",
    source: "day <= 31",
    label: "<= → <",
    reason: "the loop's fall-through already returns 31",
  },
];

/**
 * The excuse for one surviving mutant, if there is one: same file, same
 * change, and the change lies **inside** the quoted source — so an excuse for
 * one `===` on a line never covers another on the same line.
 */
function equivalenceFor(file, original, mutant) {
  return EQUIVALENT.find((entry) => {
    if (entry.file !== file || entry.label !== mutant.label) return false;
    for (
      let at = original.indexOf(entry.source);
      at !== -1;
      at = original.indexOf(entry.source, at + 1)
    ) {
      if (mutant.start >= at && mutant.end <= at + entry.source.length) return true;
    }
    return false;
  });
}

const K = ts.SyntaxKind;

/** Operator → what it becomes. One mutant per site, the classic replacement. */
const SWAP = new Map([
  [K.EqualsEqualsEqualsToken, "!=="],
  [K.ExclamationEqualsEqualsToken, "==="],
  [K.EqualsEqualsToken, "!="],
  [K.ExclamationEqualsToken, "=="],
  [K.LessThanToken, "<="],
  [K.LessThanEqualsToken, "<"],
  [K.GreaterThanToken, ">="],
  [K.GreaterThanEqualsToken, ">"],
  [K.AmpersandAmpersandToken, "||"],
  [K.BarBarToken, "&&"],
  [K.PlusToken, "-"],
  [K.MinusToken, "+"],
  [K.AsteriskToken, "/"],
  [K.SlashToken, "*"],
  [K.PercentToken, "*"],
]);

/** Every mutant in a source text: `{ start, end, replacement, line, label }`. */
export function mutantsOf(fileName, text) {
  const source = ts.createSourceFile(fileName, text, ts.ScriptTarget.Latest, true);
  const found = [];
  const at = (node, start, end, replacement, label) => {
    const { line } = source.getLineAndCharacterOfPosition(start);
    found.push({ start, end, replacement, line: line + 1, label });
  };
  const visit = (node) => {
    // Types are erased: a mutation there changes nothing that runs.
    if (ts.isTypeNode(node) || ts.isTypeAliasDeclaration(node) || ts.isInterfaceDeclaration(node))
      return;
    if (ts.isBinaryExpression(node) && SWAP.has(node.operatorToken.kind)) {
      const token = node.operatorToken;
      const replacement = SWAP.get(token.kind);
      at(
        node,
        token.getStart(source),
        token.end,
        replacement,
        `${token.getText(source)} → ${replacement}`,
      );
    } else if (ts.isPrefixUnaryExpression(node) && node.operator === K.ExclamationToken) {
      const start = node.getStart(source);
      at(node, start, start + 1, "", "! removed");
    } else if (node.kind === K.TrueKeyword || node.kind === K.FalseKeyword) {
      const start = node.getStart(source);
      const flipped = node.kind === K.TrueKeyword ? "false" : "true";
      at(node, start, node.end, flipped, `${node.getText(source)} → ${flipped}`);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

function apply(text, mutant) {
  return text.slice(0, mutant.start) + mutant.replacement + text.slice(mutant.end);
}

/** A copy of what a test run reads, with the dependencies linked rather than copied. */
function sandbox() {
  const dir = mkdtempSync(join(tmpdir(), "mutation-"));
  for (const entry of ["src", "tests", "messages", "tsconfig.json", "package.json"]) {
    cpSync(join(root, entry), join(dir, entry), { recursive: true });
  }
  symlinkSync(join(root, "node_modules"), join(dir, "node_modules"), "dir");
  return dir;
}

/**
 * One half of the suite, the way `npm test` runs it: `.test.ts` without a DOM
 * and `.test.tsx` in jsdom. "killed" is any failure, a timeout included.
 */
function runHalf(dir, tests, dom, timeoutMs) {
  if (tests.length === 0) return Promise.resolve("survived");
  const args = [
    "--import",
    "tsx",
    ...(dom ? ["--import", "./tests/support/dom.ts"] : []),
    "--disable-warning=ExperimentalWarning",
    "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON",
    "--test",
    // One file at a time inside a worker: the workers are the parallelism,
    // and eight of them each running node's default pool would oversubscribe
    // every machine this runs on.
    "--test-concurrency=1",
    "--test-reporter=dot",
    ...tests,
  ];
  return new Promise((done) => {
    const child = spawn(process.execPath, args, { cwd: dir, stdio: "ignore" });
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      done("timeout");
    }, timeoutMs);
    child.on("exit", (code) => {
      clearTimeout(timer);
      done(code === 0 ? "survived" : "killed");
    });
  });
}

/** The unit half first: it is fast, and most mutants die there. */
async function run(dir, tests, timeoutMs) {
  const unit = await runHalf(
    dir,
    tests.filter((file) => file.endsWith(".ts")),
    false,
    timeoutMs,
  );
  if (unit !== "survived") return unit;
  return runHalf(
    dir,
    tests.filter((file) => file.endsWith(".tsx")),
    true,
    timeoutMs,
  );
}

async function main() {
  const argv = process.argv.slice(2);
  const jsonAt = argv.indexOf("--json");
  const jsonPath = jsonAt === -1 ? null : argv[jsonAt + 1];
  const filter = argv.filter(
    (arg, index) => !arg.startsWith("--") && (jsonAt === -1 || index !== jsonAt + 1),
  )[0];
  const targets = TARGETS.filter((file) => !filter || file.includes(filter)).map((file) => ({
    file,
    tests: testsReaching(file),
  }));
  if (targets.length === 0) throw new Error(`no module matches "${filter}"`);

  // Each worker runs one test file at a time, so its cost is one Node process
  // with jsdom — 335 MB resident, measured on `SchemaForm`'s test. CI sets
  // MUTATION_WORKERS from its memory rather than its cores.
  const workers =
    Number(process.env.MUTATION_WORKERS) ||
    Math.max(1, Math.min(8, Math.floor(availableParallelism() / 2)));
  const boxes = Array.from({ length: workers }, sandbox);
  const report = [];
  const started = Date.now();
  let failed = false;

  try {
    for (const target of targets) {
      const original = readFileSync(join(root, target.file), "utf8");
      const mutants = mutantsOf(target.file, original);
      if (target.tests.length === 0) throw new Error(`${target.file}: no test reaches it`);

      // The premise: the tests pass unmutated, in a sandbox, and how long that
      // takes sets each mutant's time limit. A red baseline would count every
      // mutant as killed.
      const t0 = Date.now();
      const baseline = await run(boxes[0], target.tests, 300_000);
      if (baseline !== "survived") {
        throw new Error(`${target.file}: its tests do not pass unmutated (${baseline})`);
      }
      const limit = Math.max(20_000, (Date.now() - t0) * 5);

      const results = new Array(mutants.length);
      let next = 0;
      await Promise.all(
        boxes.map(async (box) => {
          const path = join(box, target.file);
          while (next < mutants.length) {
            const index = next++;
            writeFileSync(path, apply(original, mutants[index]));
            results[index] = await run(box, target.tests, limit);
          }
          writeFileSync(path, original);
        }),
      );

      const lines = original.split("\n");
      const killed = results.filter((r) => r !== "survived").length;
      const survivors = [];
      const equivalent = [];
      const used = new Set();
      mutants.forEach((mutant, index) => {
        if (results[index] !== "survived") return;
        const text = lines[mutant.line - 1] ?? "";
        const excuse = equivalenceFor(target.file, original, mutant);
        if (excuse) {
          used.add(excuse);
          equivalent.push({ ...mutant, reason: excuse.reason });
        } else survivors.push({ ...mutant, text: text.trim() });
      });
      const score = mutants.length ? (100 * killed) / mutants.length : 100;
      // The score a reader should act on: equivalent mutants cannot be killed,
      // so they are out of the denominator rather than counted as failures.
      const killable = mutants.length - equivalent.length;
      const adjusted = killable ? (100 * killed) / killable : 100;
      console.log(
        `${target.file.padEnd(34)} ${String(target.tests.length).padStart(3)} tests  ` +
          `${String(mutants.length).padStart(4)} mutants  ` +
          `${String(killed).padStart(4)} killed  ${score.toFixed(1).padStart(5)}%  ` +
          `(${adjusted.toFixed(1)}% of the killable)`,
      );
      for (const mutant of survivors) {
        console.log(
          `    SURVIVED    :${mutant.line}  ${mutant.label}   ${mutant.text.slice(0, 90)}`,
        );
      }
      for (const mutant of equivalent) {
        console.log(`    equivalent  :${mutant.line}  ${mutant.label}   ${mutant.reason}`);
      }
      const stale = EQUIVALENT.filter((entry) => entry.file === target.file && !used.has(entry));
      for (const entry of stale) {
        console.log(
          `    STALE       ${entry.label} in "${entry.source}" — matched nothing; argue it again`,
        );
      }
      report.push({
        file: target.file,
        tests: target.tests.length,
        mutants: mutants.length,
        killed,
        score: Number(score.toFixed(1)),
        killable: Number(adjusted.toFixed(1)),
        survivors: survivors.map(({ line, label, text }) => ({ line, label, text })),
        equivalent: equivalent.map(({ line, label, reason }) => ({ line, label, reason })),
        stale: stale.map(({ source, label }) => ({ source, label })),
      });
      if (survivors.length || stale.length) failed = true;
    }
  } finally {
    for (const box of boxes) rmSync(box, { recursive: true, force: true });
  }

  const seconds = Math.round((Date.now() - started) / 1000);
  console.log(`\n${workers} workers, ${seconds}s.`);
  // Non-zero on a real survivor or a stale excuse, so the scheduled job says
  // so; it is never a merge-request gate, so this reddens a report, not a merge.
  if (failed) process.exitCode = 1;
  if (jsonPath) writeFileSync(jsonPath, JSON.stringify({ seconds, report }, null, 2) + "\n");
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
