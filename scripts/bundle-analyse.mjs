/**
 * What a route's first load is made of, module by module, printed for a log.
 *
 * `bundle-report.mjs` says how much each route loads; this says why. It runs
 * Turbopack's own analyser (`next analyze --output`), streams the snapshot as
 * JSON Lines (`next analyze export`), and adds up each route's compressed bytes
 * by where they came from: a package under `node_modules`, or a file of ours.
 *
 * CI runs it after the budget, so the answer to *what is in the shell* is in
 * the bundle job's log rather than on somebody's machine.
 *
 * Usage:
 *   node scripts/bundle-analyse.mjs [route …]     # default: the floors and /
 *   node scripts/bundle-analyse.mjs --where=@tiptap/core,editor-surface [route …]
 *
 * `--where` also prints, for each route, which output files hold a module whose
 * path contains one of the words, and how much of it: a module in two files of
 * one route is loaded twice, and a module in two files across routes is built
 * twice. It answers *is the editor in two chunks* without a build of your own.
 */
import { spawnSync } from "node:child_process";

const SNAPSHOT = "ci";
const NEXT = "node_modules/next/dist/bin/next";
const args = process.argv.slice(2);
const where = (args.find((arg) => arg.startsWith("--where="))?.slice("--where=".length) ?? "")
  .split(",")
  .filter(Boolean);
const named = args.filter((arg) => !arg.startsWith("--"));
const routes = named.length ? named : ["/_global-error", "/_not-found", "/"];
const TOP = 90;

const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`.padStart(9);

function run(args, capture = false) {
  const result = spawnSync("node", [NEXT, ...args], {
    stdio: capture ? ["ignore", "pipe", "inherit"] : "inherit",
    maxBuffer: 1024 * 1024 * 1024,
    encoding: "utf8",
  });
  if (result.status !== 0) throw new Error(`next ${args.join(" ")} exited ${result.status}`);
  return result.stdout;
}

/** `node_modules/@radix-ui/react-dialog/…` → `@radix-ui/react-dialog`; ours stay files. */
function owner(path) {
  const at = path.lastIndexOf("node_modules/");
  if (at === -1) return path.replace(/^\[project\]\//, "");
  const rest = path.slice(at + "node_modules/".length).split("/");
  return rest[0].startsWith("@") ? `${rest[0]}/${rest[1]}` : rest[0];
}

function top(map, n) {
  return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
}

run(["analyze", "--output", "--snapshot", SNAPSHOT]);

for (const route of routes) {
  let out;
  try {
    out = run(["analyze", "export", "--snapshot", SNAPSHOT, "--route", route], true);
  } catch (error) {
    console.log(`\n=== ${route} === not in the analysis (${error.message})`);
    continue;
  }
  const lines = out
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line))
    .filter((record) => record.type !== "module");

  const groups = lines.filter((r) => r.type === "group");
  const parts = lines.filter((r) => r.type === "part");

  /** The kinds of chunk group, and which output files each holds. */
  const kindOf = new Map();
  for (const group of groups) {
    for (const file of group.outputs) {
      const kinds = kindOf.get(file) ?? new Set();
      kinds.add(group.kind);
      kindOf.set(file, kinds);
    }
  }

  const byKind = new Map();
  for (const part of parts) {
    const kinds = [...(kindOf.get(part.filename) ?? new Set(["(no group)"]))].sort().join("+");
    const entry = byKind.get(kinds) ?? { total: 0, owners: new Map(), files: new Set() };
    entry.total += part.compressed_size;
    entry.files.add(part.filename);
    const name = owner(part.source_path);
    entry.owners.set(name, (entry.owners.get(name) ?? 0) + part.compressed_size);
    byKind.set(kinds, entry);
  }

  console.log(`\n=== ${route} ===`);
  for (const word of where) {
    const files = new Map();
    for (const part of parts) {
      if (!part.source_path.includes(word)) continue;
      files.set(part.filename, (files.get(part.filename) ?? 0) + part.compressed_size);
    }
    console.log(`\n  where "${word}": ${files.size} file(s)`);
    for (const [file, bytes] of top(files, files.size)) {
      const kinds = [...(kindOf.get(file) ?? new Set(["(no group)"]))].sort().join("+");
      console.log(`    ${kb(bytes)}  ${file}  [${kinds}]`);
    }
  }
  for (const [kinds, entry] of [...byKind.entries()].sort((a, b) => b[1].total - a[1].total)) {
    console.log(`\n  [${kinds}] ${kb(entry.total)} in ${entry.files.size} file(s)`);
    for (const [name, bytes] of top(entry.owners, TOP)) console.log(`    ${kb(bytes)}  ${name}`);
  }
}

/**
 * Every route at once, for `--where`: which files anywhere in the build hold
 * the module, and how many routes reach each. A lazy path that only one page
 * takes is still a second copy, and it is found here rather than by naming it.
 */
function everywhereIn(all) {
  const everywhere = new Map(where.map((word) => [word, new Map()]));
  for (const line of all.split("\n")) {
    if (!line.includes('"type":"part"')) continue;
    const part = JSON.parse(line);
    for (const [word, files] of everywhere) {
      if (!part.source_path.includes(word)) continue;
      const file = files.get(part.filename) ?? { bytes: new Map(), routes: new Set() };
      file.bytes.set(part.source_path, part.compressed_size);
      file.routes.add(part.route);
      files.set(part.filename, file);
    }
  }
  console.log("\n=== the whole build ===");
  for (const [word, files] of everywhere) {
    console.log(`\n  where "${word}": ${files.size} file(s)`);
    for (const [name, file] of files) {
      const bytes = [...file.bytes.values()].reduce((sum, size) => sum + size, 0);
      console.log(`    ${kb(bytes)}  ${name}  reached by ${file.routes.size} route(s)`);
    }
  }
}

// Last, and guarded: every route at once is a large export, and if it cannot
// be read the per-route answers above are still in the log.
if (where.length > 0) {
  try {
    everywhereIn(run(["analyze", "export", "--snapshot", SNAPSHOT], true));
  } catch (error) {
    console.log(`\n=== the whole build === not read (${error.message})`);
  }
}
