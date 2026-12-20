#!/usr/bin/env node
/**
 * Fails on a primitive that imports something composed.
 *
 * `CLAUDE.md` and `component-standards` both say it: `src/components/ui/` is
 * primitives, and everything above it is composed from them. The layer every
 * fork inherits unchanged was the one layer nothing guarded — `check-api-
 * boundary` holds `src/lib/api/`, `check-fork-boundary` holds `src/demo/`,
 * `check-form-primitives` holds raw controls — and fourteen primitives, every
 * layered surface the panel has, imported `@/components/common/PortalRoot` for
 * the node they portal into. Swept before this was written: that was the only
 * crossing. Everything else the layer imports is itself, `@/lib` or `@/hooks`.
 *
 * So the rule is that list. A file under `components/ui/` may import:
 *
 * - a package (`react`, `radix-ui`, `lucide-react`);
 * - another primitive — `@/components/ui/…`, or a relative path that stays in
 *   the directory;
 * - `@/lib/…` and `@/hooks/…`, the logic a primitive is allowed to stand on.
 *
 * Anything else is composed, configured or a fork's — `@/components/common`,
 * `@/config`, `@/context`, `@/layout`, `@/catalog`, `@/demo` — and a primitive
 * that reaches it cannot be taken into another screen without taking that too.
 * Dynamic `import()` and `export … from` count: a boundary a lazy import can
 * cross is not a boundary.
 *
 * `--root` points it at another source tree, which is how
 * `tests/gates/scanners.test.ts` runs it against a fixture pair of its own.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join, posix, resolve } from "node:path";

const rootFlag = process.argv.indexOf("--root");
const root = rootFlag === -1 ? "src" : process.argv[rootFlag + 1];

const LAYER = "components/ui";
const ALLOWED = ["components/ui", "lib", "hooks"];
const SPECIFIER = /(?:\bfrom\s*|\bimport\s*\(\s*)["']([^"']+)["']/g;

function files(directory) {
  try {
    return readdirSync(resolve(directory), { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile() && /\.(tsx?|mjs)$/.test(entry.name))
      .map((entry) => join(entry.parentPath, entry.name));
  } catch {
    return [];
  }
}

/** Where a specifier lands, as a path from the source root, or `null` for a package. */
function target(specifier, fromDir) {
  if (specifier.startsWith("@/")) return specifier.slice(2);
  if (specifier.startsWith(".")) return posix.normalize(posix.join(fromDir, specifier));
  return null;
}

const offences = [];
let read = 0;
for (const file of files(join(root, LAYER))) {
  read += 1;
  const relative = file
    .slice(resolve(root).length + 1)
    .split("\\")
    .join("/");
  const fromDir = posix.dirname(relative);
  const source = readFileSync(file, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "))
    .replace(/\/\/[^\n]*/g, (m) => " ".repeat(m.length));

  for (const match of source.matchAll(SPECIFIER)) {
    const lands = target(match[1], fromDir);
    if (lands === null) continue;
    if (ALLOWED.some((dir) => lands === dir || lands.startsWith(`${dir}/`))) continue;
    const line = source.slice(0, match.index).split("\n").length;
    offences.push(`${root}/${relative}:${line}  imports ${match[1]}`);
  }
}

if (offences.length) {
  console.error(
    `\n${offences.length} import(s) from the primitive layer into something composed.\n\n` +
      `A file in src/${LAYER}/ may import a package, another primitive, @/lib or\n` +
      `@/hooks, and nothing else. A primitive that reaches a composed component, a\n` +
      `config or a context cannot be used on another screen without bringing it along.\n` +
      `If a primitive needs something that lives above it, the thing belongs below it:\n` +
      `move the part it needs into ${LAYER}/ or lib/, as was done with the portal\n` +
      `container. See .claude/skills/component-standards/SKILL.md.\n`,
  );
  offences.forEach((o) => console.error("  " + o));
  process.exit(1);
}
console.log(
  `primitive boundary clean: ${read} file(s) in src/${LAYER}/ import only ${ALLOWED.join(", ")} and packages.`,
);
