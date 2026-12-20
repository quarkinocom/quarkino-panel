#!/usr/bin/env node
/**
 * Ask the registry whether any dependency has a published advisory.
 *
 * `npm ci` runs with `--no-audit`, deliberately — an audit inside the install
 * makes the install depend on the registry's advisory service — so this is the
 * one place the question is asked. The policy is `audit-policy.mjs`; this runs
 * npm twice (what ships, then everything) and prints the verdict.
 *
 * Exit codes are the contract with CI:
 *
 * | | |
 * |---|---|
 * | 0 | nothing that fails the policy |
 * | 1 | a shipped high or critical advisory, or a bad exception record |
 * | 2 | npm printed no report and the registry was not the reason — broken |
 * | 3 | **could not reach the registry** — the one failure that may not block a merge |
 *
 * The `audit` CI job allows exit code 3 and nothing else.
 *
 * It needs no `node_modules`: `npm audit` reads `package-lock.json` and sends
 * it to the registry. So the job installs nothing, and the only network it
 * depends on is the one it is reporting on.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { classify, judge } from "./audit-policy.mjs";

const root = process.cwd();
const EXCEPTIONS = join(root, "audit-exceptions.json");

if (!existsSync(join(root, "package-lock.json"))) {
  console.error("audit: no package-lock.json here — there is nothing to audit.");
  process.exit(2);
}

function audit(extra) {
  const run = spawnSync(
    "npm",
    ["audit", "--json", "--fetch-retries=3", "--fetch-timeout=60000", ...extra],
    { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  let output;
  try {
    output = JSON.parse(run.stdout);
  } catch {
    output = { message: (run.stderr || run.stdout || "").trim().split("\n").pop() };
  }
  const verdict = classify(output);
  if (verdict.kind === "unreachable") {
    console.error(`audit: could not reach the registry — ${verdict.message}`);
    console.error("audit: this says nothing about the dependencies. Run it again when it answers.");
    process.exit(3);
  }
  if (verdict.kind === "broken") {
    console.error(`audit: npm printed no report — ${verdict.message}`);
    process.exit(2);
  }
  return output;
}

const production = audit(["--omit=dev"]);
const all = audit([]);
const exceptions = existsSync(EXCEPTIONS) ? JSON.parse(readFileSync(EXCEPTIONS, "utf8")) : [];
const today = new Date().toISOString().slice(0, 10);

const { failures, excused, reported, shipped, devOnly } = judge({
  production,
  all,
  exceptions,
  today,
});

const counts = all.metadata?.dependencies ?? {};
console.log(
  `audit: ${counts.prod ?? "?"} production and ${counts.dev ?? "?"} dev dependencies asked about; ` +
    `${shipped} advisories reach what ships, ${devOnly} only the tooling. ` +
    `${exceptions.length} recorded exception${exceptions.length === 1 ? "" : "s"}.`,
);
for (const line of reported) console.log(`  reported  ${line}`);
for (const line of excused) console.log(`  recorded  ${line}`);
for (const line of failures) console.error(`  FAILS     ${line}`);

if (failures.length) {
  console.error(
    "\naudit: a high or critical advisory reaches what ships, or an exception is stale. " +
      "Update the dependency; if no fix exists, record it in audit-exceptions.json with a " +
      "reason and an expiry.",
  );
  process.exit(1);
}
console.log("audit: nothing that ships carries a high or critical advisory.");
