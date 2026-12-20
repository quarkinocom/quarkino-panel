#!/usr/bin/env node
/**
 * Generates the typed client from the vendored OpenAPI spec, and reports how
 * much of it is actually typed.
 *
 * `node scripts/generate-api-types.mjs`           regenerates it
 * `node scripts/generate-api-types.mjs --check`   fails if the output is stale
 *
 * The coverage report is the part worth keeping. `data-layer` says a generated
 * client is the panel's defence against a moving contract — a breaking change
 * fails typecheck rather than surfacing in front of an operator. That is true
 * only for the operations whose responses carry a shape. Printing the number
 * means nobody reads "typed client" as "typed everywhere", and a drop in it is
 * a signal rather than a surprise.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";

/**
 * The generator's CLI, resolved rather than assumed to be at
 * `./node_modules/openapi-typescript/bin/cli.js`.
 *
 * That literal path is correct in the checkout and wrong in every git
 * worktree, which is where this repo's parallel work actually happens: a
 * worktree has no `node_modules` of its own, and Node finds the package by
 * walking up to the checkout's — but only for a *resolved* specifier. A
 * cwd-relative string never gets that walk, so `npm run verify` died here on
 * `MODULE_NOT_FOUND` before a single gate had run.
 *
 * It goes through `package.json` and reads the `bin` field rather than
 * appending `bin/cli.js`: the package's `exports` map does not expose that
 * subpath, so resolving it directly fails even where the package is installed.
 */
const require = createRequire(import.meta.url);
const manifestPath = require.resolve("openapi-typescript/package.json");
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
const binField = manifest.bin;
const OPENAPI_CLI = resolve(
  dirname(manifestPath),
  typeof binField === "string" ? binField : binField["openapi-typescript"],
);

const SPECS = [
  {
    name: "quarkino",
    spec: "src/lib/api/specs/quarkino.openapi.json",
    out: "src/lib/api/generated/quarkino.ts",
  },
];

const VERBS = new Set(["get", "post", "put", "patch", "delete"]);
const check = process.argv.includes("--check");

/** How many operations declare a success response with a shape to check against. */
function coverageOf(specPath) {
  const spec = JSON.parse(readFileSync(specPath, "utf8"));
  let operations = 0;
  let shaped = 0;
  let bodies = 0;
  let shapedBodies = 0;

  for (const methods of Object.values(spec.paths ?? {})) {
    for (const [verb, operation] of Object.entries(methods)) {
      if (!VERBS.has(verb) || typeof operation !== "object") continue;
      operations++;

      const success = Object.entries(operation.responses ?? {}).filter(([code]) =>
        String(code).startsWith("2"),
      );
      const hasShape = success.some(([, response]) => {
        const schema = response?.content?.["application/json"]?.schema;
        return Boolean(schema && (schema.properties || schema.$ref || schema.items));
      });
      if (hasShape) shaped++;

      if (verb === "get" || verb === "delete") continue;
      bodies++;
      const body = operation.requestBody?.content?.["application/json"]?.schema;
      if (body && (body.properties || body.$ref)) shapedBodies++;
    }
  }

  return {
    operations,
    shaped,
    bodies,
    shapedBodies,
    title: spec.info?.title,
    version: spec.info?.version,
  };
}

let stale = 0;
const rows = [];

for (const { name, spec, out } of SPECS) {
  const before = check ? readFileSync(out, "utf8") : null;

  execFileSync(process.execPath, [OPENAPI_CLI, spec, "-o", out], {
    stdio: ["ignore", "ignore", "inherit"],
  });

  if (check && readFileSync(out, "utf8") !== before) {
    stale++;
    console.error(`  ${out} is stale. Run: npm run api:types`);
    writeFileSync(out, before);
  }

  const c = coverageOf(spec);
  rows.push({ name, ...c, lines: readFileSync(out, "utf8").split("\n").length });
}

const pct = (part, whole) => (whole === 0 ? "—" : `${Math.round((part / whole) * 100)}%`);
console.log("\n  spec        operations   typed 2xx      typed body     generated");
for (const r of rows) {
  console.log(
    `  ${r.name.padEnd(10)}  ${String(r.operations).padStart(10)}   ` +
      `${`${r.shaped} (${pct(r.shaped, r.operations)})`.padEnd(13)}  ` +
      `${`${r.shapedBodies} (${pct(r.shapedBodies, r.bodies)})`.padEnd(13)}  ` +
      `${r.lines} lines`,
  );
}

if (stale) {
  console.error(`\n${stale} generated file(s) out of date with their spec.\n`);
  process.exit(1);
}
console.log(check ? "\n  generated types are current.\n" : "\n  regenerated.\n");
