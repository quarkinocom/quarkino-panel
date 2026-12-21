#!/usr/bin/env node
/**
 * Keeps product-specific types out of the base.
 *
 * `data-layer` states the rule: nothing above the adapter knows which backend
 * is answering. Everything speaks `ListQuery` and `AppError`, and each backend
 * gets one adapter module that translates in both directions — so adding
 * another backend is one new adapter rather than a rewrite of every list screen.
 *
 * That rule survives exactly as long as nobody reaches past it. A component
 * that imports `Quarkino.paths[...]` because the shape was convenient is a
 * component that a fork cannot take, and the failure is silent: it typechecks,
 * it renders, and it only breaks when a fork on another backend tries to use it.
 *
 * `--root <dir>` points it at fixtures, the way the other scanners work.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

const rootFlag = process.argv.indexOf("--root");
const root = rootFlag === -1 ? "src" : process.argv[rootFlag + 1];

/**
 * Where a fork declares which backend it talks to. See `src/config/backend.ts`.
 */
const COMPOSITION_ROOT = "config/backend.ts";

/**
 * The generated operations: values in the panel's own `Operation` shape, but
 * naming one product's endpoints, and `shapes`, the types of what those answer
 * and are sent. A **screen** is where a product's endpoints belong, so `app/`
 * and `screens/` may import them; a component takes them as props.
 */
const SCREEN_ONLY = /^@\/lib\/api\/(?:generated\/[a-z-]+-operations|shapes)$/;
const SCREENS = ["app/", "screens/"];

/** The one place allowed to know a backend's shapes. */
const ADAPTER_DIR = "lib/api/";

const IMPORT_SPECIFIER = /from\s+["']([^"']+)["']/g;

/**
 * What is actually forbidden: naming a **backend**.
 *
 * Not the whole of `@/lib/api`. The normalised layer that lives there —
 * `AppError`, `ListQuery`, the hooks, the cache provider — is exactly what a
 * component is supposed to use; forbidding it would forbid the thing the
 * adapter exists to offer. Four targets carry a backend's identity:
 *
 *   @/lib/api            the barrel, which exports the Quarkino namespace
 *                        and nothing else
 *   @/lib/api/generated  the generated types themselves
 *   @/lib/api/adapters   one module per backend
 *   @/lib/api/shapes     the generated types again, by operation
 *
 * The first version of this rule matched the whole namespace and reported the
 * root layout for mounting the query cache. That is the false-positive shape
 * this repo has been bitten by twice, caught here by the gate running on real
 * code rather than on its own fixtures.
 *
 * Specifiers are matched exactly, never as substrings: `@/lib/apiary` and
 * `@/lib/api-contract` are different modules.
 */
const BACKEND_SPECIFIC =
  /^(?:@\/lib\/api$|@\/lib\/api\/(?:generated|adapters|shapes)(?:\/|$)|(?:\.{1,2}\/)*(?:src\/)?lib\/api\/(?:generated|adapters|shapes)(?:\/|$))/;

function sourceFiles(directory) {
  const files = [];
  for (const entry of readdirSync(resolve(directory), { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    if (!/\.(tsx?|mjs)$/.test(entry.name)) continue;
    files.push(join(entry.parentPath, entry.name));
  }
  return files;
}

const offences = [];
for (const file of sourceFiles(root)) {
  const relative = file.slice(resolve(root).length + 1);
  if (relative.startsWith(ADAPTER_DIR)) continue;
  // The one file outside the adapter allowed to name one, and the reason it
  // exists: choosing a backend is what a *fork* does, and until recently this rule
  // forbade it everywhere a fork could put the choice. Both spikes were
  // failed by it for wiring the client they had no other way to wire.
  //
  // Named, not a directory: `src/config/` is a fork's edit surface and
  // widening the rule to all of it would let an adapter's shapes back into a
  // navigation manifest. One file, and the rest of the rule stands.
  if (relative === COMPOSITION_ROOT) continue;

  const source = readFileSync(file, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "))
    .replace(/\/\/[^\n]*/g, (m) => " ".repeat(m.length));

  for (const match of source.matchAll(IMPORT_SPECIFIER)) {
    if (!BACKEND_SPECIFIC.test(match[1])) continue;
    if (SCREENS.some((directory) => relative.startsWith(directory)) && SCREEN_ONLY.test(match[1]))
      continue;
    const line = source.slice(0, match.index).split("\n").length;
    offences.push(`${root}/${relative}:${line}  imports ${match[1]}`);
  }
}

if (offences.length) {
  console.error(
    `\n${offences.length} import(s) of a backend's generated types from outside the adapter.\n\n` +
      `Only files under src/${ADAPTER_DIR} may name a backend's own shape —\n` +
      `that means @/lib/api (the namespace barrel), @/lib/api/generated and\n` +
      `@/lib/api/adapters. The normalised layer beside them — AppError,\n` +
      `ListQuery, the hooks, the cache provider — is what a component *should*\n` +
      `import, and is not restricted.\n\n` +
      `Everything above the adapter speaks ListQuery and AppError and does not\n` +
      `know which backend answered — that is what keeps a screen portable to a\n` +
      `fork on another backend. If the shape you need is not in the normalised types, the\n` +
      `normalised types are incomplete; add to them.\n` +
      `See .claude/skills/data-layer/SKILL.md.\n`,
  );
  offences.forEach((o) => console.error("  " + o));
  process.exit(1);
}
console.log(`api boundary clean: no generated types imported outside src/${ADAPTER_DIR}.`);
