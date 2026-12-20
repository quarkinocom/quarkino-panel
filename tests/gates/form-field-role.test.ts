/**
 * Every `useFormField()` caller declares the role it presents, or is named
 * here with the reason it need not.
 *
 * The hook applies `aria-required` when `role === undefined`, on the claim
 * that "no role" means a native input, textarea or select. That claim was an
 * assumption, and it went false silently twice: an earlier issue fixed `DatePicker`
 * spreading the attribute onto a `button`, and the sweep that fixed it did
 * not survive as anything — so `Slider` and `Select` were added afterwards
 * with bare calls, and `Slider` put `aria-required` back on an element with
 * no role at all. A sweep that lapsed once will lapse again; this is the
 * sweep as a build failure, the same trade earlier issues made when their counts
 * kept moving.
 *
 * A test rather than a scanner for `state-union-parity`'s reason: the thing
 * being checked is a relationship between call sites, not a per-file rule,
 * and the allowlist below is the written half of AC 1 — an entry names its
 * file *and* its reason, and an entry whose file stops calling bare fails,
 * because an unused excuse is a hole waiting to be widened (the
 * `a11y-suppressions` rule).
 *
 * Limits, stated rather than implied: the gate reads the literal name
 * `useFormField(` after comment-stripping. An aliased import would evade it —
 * nothing here aliases it, and a reviewer reading a diff that renames a hook
 * import has bigger questions to ask.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

import { stripComments } from "../support/type-union.ts";

/** The definition itself — a signature, not a caller. */
const DEFINITION = join("src", "components", "ui", "form-field.tsx");

/**
 * The callers allowed to omit `role`, each with its reason. The reason lives
 * here as well as at the call site so the failure message can say *why* the
 * next bare caller is not automatically fine.
 */
const BARE_CALLERS: ReadonlyMap<string, string> = new Map([
  [
    join("src", "components", "ui", "native-select.tsx"),
    "a native <select>: implicit role combobox, or listbox under `multiple`, " +
      "and both take aria-required — declaring either role would be wrong for " +
      "the other half",
  ],
]);

export interface CallSite {
  /** The argument text between the call's parentheses, comments removed. */
  argument: string;
  /** `declared` when a role is passed; `bare` when the call is empty. */
  kind: "declared" | "bare" | "unreadable";
}

/**
 * Every `useFormField(...)` call in one file's source, classified.
 *
 * Throws on an argument it cannot classify rather than guessing: a computed
 * or spread argument is a caller this gate cannot audit, and the fix is to
 * write the call so it can be — the same refusal `check-messages` makes for a
 * key it cannot follow.
 */
export function callSites(source: string): CallSite[] {
  const clean = stripComments(source);
  const sites: CallSite[] = [];
  const call = /useFormField\s*\(([^)]*)\)/g;
  for (const match of clean.matchAll(call)) {
    const argument = match[1].trim();
    if (argument === "") {
      sites.push({ argument, kind: "bare" });
    } else if (/^\{\s*role\s*:/.test(argument)) {
      sites.push({ argument, kind: "declared" });
    } else {
      sites.push({ argument, kind: "unreadable" });
    }
  }
  return sites;
}

function sourceFiles(root: string): string[] {
  return readdirSync(root, { recursive: true, encoding: "utf8" })
    .filter((path) => /\.(ts|tsx)$/.test(path))
    .map((path) => join(root, path));
}

test("every useFormField() caller declares its role or carries a written reason", () => {
  const failures: string[] = [];
  const bare: string[] = [];
  let found = 0;

  for (const file of sourceFiles("src")) {
    if (file === DEFINITION) continue;
    for (const site of callSites(readFileSync(file, "utf8"))) {
      found += 1;
      if (site.kind === "declared") continue;
      if (site.kind === "unreadable") {
        failures.push(
          `${file} calls useFormField(${site.argument}) — an argument this gate cannot ` +
            `read. Pass a literal \`{ role: "…" }\`, or nothing plus an entry in ` +
            `BARE_CALLERS with the reason.`,
        );
        continue;
      }
      bare.push(file);
      if (!BARE_CALLERS.has(file)) {
        failures.push(
          `${file} calls useFormField() with no role. The hook then assumes a native ` +
            `input and applies aria-required as an attribute — which put it on a ` +
            `role-less <span> once already. Declare the role the element ` +
            `presents, or add this file to BARE_CALLERS with the reason it is native.`,
        );
      }
    }
  }

  // An extractor that finds nothing is the failure wearing its other hat: the
  // hook renamed, the glob wrong, the gate green over a list nobody reads.
  assert.ok(found > 0, "no useFormField() call sites found anywhere under src/ — has it moved?");
  assert.ok(found >= 11, "the caller count has shrunk — is that a removed control, deliberately?");

  for (const [file, reason] of BARE_CALLERS) {
    if (!bare.includes(file)) {
      failures.push(
        `BARE_CALLERS excuses ${file} (${reason}), but it no longer calls useFormField() ` +
          `bare. An unused excuse fails, so the list cannot quietly outlive its subjects.`,
      );
    }
  }

  assert.deepEqual(failures, [], failures.join("\n\n"));
});

/* ---- Proved in both directions, against fixtures ------------------------ */

test("a bare call is bare, a declared call is declared", () => {
  assert.deepEqual(callSites(`const field = useFormField();`), [{ argument: "", kind: "bare" }]);
  assert.deepEqual(callSites(`const field = useFormField({ role: "switch" });`), [
    { argument: `{ role: "switch" }`, kind: "declared" },
  ]);
});

test("a destructured call still reads as its argument", () => {
  const sites = callSites(
    `const { "aria-readonly": inherited, ...field } = useFormField({ role: "textbox" });`,
  );
  assert.deepEqual(
    sites.map((site) => site.kind),
    ["declared"],
  );
});

test("an argument the gate cannot read is refused, not guessed at", () => {
  assert.deepEqual(
    callSites(`useFormField(options)`).map((site) => site.kind),
    ["unreadable"],
  );
  assert.deepEqual(
    callSites(`useFormField({ ...options })`).map((site) => site.kind),
    ["unreadable"],
  );
});

test("a mention in a comment is prose, not a call", () => {
  assert.deepEqual(callSites(`// the controls read useFormField() themselves`), []);
  assert.deepEqual(callSites(`/** spreads useFormField({ role: "checkbox" }) */`), []);
});
