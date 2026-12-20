/**
 * What the state components must keep true, checked by reading them.
 *
 * The type-level half of an earlier issue — required action, unretryable refusals — lives in
 * `tests/types/state-components.ts` and is enforced by `tsc`. This file covers
 * the two things a type cannot say:
 *
 * 1. **No product vocabulary.** CLAUDE.md's first non-negotiable, and the earlier
 *    DoD asks for it by name. `StatusChip` is where it would go wrong first:
 *    the temptation is to name a tone after the state a product happens to
 *    call it, and the moment one does, another fork cannot take the file.
 * 2. **One way of saying it.** `Section` used to carry its own error markup.
 *    If it grows another copy, the panel is back to two ways of announcing a
 *    failure that drift apart — which is the whole reason this issue exists.
 */
import test from "node:test";
import assert from "node:assert/strict";

import { readSourceFiles } from "../support/files.ts";

const STATE_COMPONENTS = [
  "src/components/ui/empty-state.tsx",
  "src/components/ui/error-state.tsx",
  "src/components/ui/status-chip.tsx",
  "src/components/ui/status-steps.tsx",
];

const files = readSourceFiles(["src/components/ui"]).filter((file) =>
  STATE_COMPONENTS.includes(file.path),
);

const read = (path: string) => {
  const file = files.find((candidate) => candidate.path === path);
  assert.ok(file, `${path} is missing`);
  return file.source;
};

test("the four state components are all present", () => {
  // A filter that silently matches nothing is how this file would go green
  // while covering none of them.
  assert.deepEqual(files.map((file) => file.path).sort(), [...STATE_COMPONENTS].sort());
});

/**
 * Product names CLAUDE.md warns about, plus the ones a state machine invites.
 *
 * Matched on word boundaries, because `border` and `reorder` are legitimate
 * and a rule that reports them gets switched off within a week.
 */
const PRODUCT_WORDS = [
  "order",
  "orders",
  "coupon",
  "invoice",
  "shipment",
  "deployment",
  "subscription",
];

/**
 * Comments are blanked, not removed, so line numbers still point at the file.
 *
 * The distinction is not pedantry. "The stages, in order" is English prose
 * about a sequence; `orders` in an identifier or a class name is Quarkino's
 * resource. Scanning both reported three sentences on the first run — which is
 * precisely the crying-wolf failure that got `check-hardcoded-strings` rewritten
 * twice. A rule nobody trusts is a rule nobody keeps.
 */
function withoutComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, (match) => match.replace(/[^\n]/g, " "))
    .replace(/\/\/[^\n]*/g, (match) => " ".repeat(match.length));
}

test("no state component names a product's vocabulary", () => {
  const offences: string[] = [];

  for (const path of STATE_COMPONENTS) {
    const lines = withoutComments(read(path)).split("\n");
    lines.forEach((line, index) => {
      for (const word of PRODUCT_WORDS) {
        if (new RegExp(`\\b${word}\\b`, "i").test(line)) {
          offences.push(`  ${path}:${index + 1}  "${word}"  ${line.trim()}`);
        }
      }
    });
  }

  assert.deepEqual(
    offences,
    [],
    `\nA state component named a product's vocabulary. The test for the base is\nwhether the file could drop into another fork unchanged.\n\n${offences.join("\n")}\n`,
  );
});

test("StatusChip declares exactly the six semantic tones", () => {
  const source = read("src/components/ui/status-chip.tsx");
  const declaration = source.match(/export type StatusTone =([^;]+);/);
  assert.ok(declaration, "StatusTone is no longer a declared union");

  const tones = [...declaration[1].matchAll(/"([a-z-]+)"/g)].map((match) => match[1]);
  assert.deepEqual(tones, ["neutral", "info", "progress", "success", "warning", "danger"]);
});

test("Section says a failure through ErrorState rather than its own markup", () => {
  const [section] = readSourceFiles(["src/components/ui"]).filter(
    (file) => file.path === "src/components/ui/section.tsx",
  );
  assert.ok(section, "src/components/ui/section.tsx is missing");

  assert.match(
    section.source,
    /<ErrorState\b/,
    "Section no longer renders its error state through ErrorState.",
  );
  assert.doesNotMatch(
    section.source,
    /role="alert"/,
    'Section has grown its own role="alert" panel again — that is a second way of announcing a failure, and the two will drift.',
  );
});
