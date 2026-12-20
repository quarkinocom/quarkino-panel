/**
 * No component carries a hex value or an arbitrary Tailwind value.
 *
 * `design-system` states the rule; `testing` names this test as its
 * enforcement. Both were review responsibilities until now, which is another
 * way of saying both were violated: this test found 54 of them on its first
 * run, including a `#F04438` painted into an alert glyph that then ignored
 * every theme, and eight copies of Google's brand palette pasted into two
 * sign-in forms.
 *
 * The rule itself lives in `tests/support/literals.ts` and is proved in both
 * directions by `tests/gates/literals-rule.test.ts`.
 */
import test from "node:test";
import assert from "node:assert/strict";

import { readSourceFiles } from "../support/files.ts";
import { ESCAPE_MARKER, scanForLiterals } from "../support/literals.ts";

/**
 * Everything a person sees, and nothing a fork throws away.
 *
 * `src/demo/` is out of scope for the same reason it is out of scope for the
 * string check: a fork deletes it wholesale, and re-tokenising content that is
 * about to be removed is waste.
 */
const SCANNED = ["src/components", "src/layout", "src/catalog"];

const files = readSourceFiles(SCANNED);
const scans = files.map((file) => ({ ...file, ...scanForLiterals(file.source) }));

test("the rule has files to run against", () => {
  // A glob that silently matches nothing is the failure mode that makes a
  // green gate meaningless. It has happened here before.
  assert.ok(files.length > 40, `only ${files.length} files found under ${SCANNED.join(", ")}`);
});

test("no component carries a hex, a colour function, or an arbitrary value", () => {
  const offences = scans.flatMap(({ path, literals }) =>
    literals.map(({ line, text, hint }) => `  ${path}:${line}  ${text}\n      → ${hint}`),
  );

  assert.deepEqual(
    offences,
    [],
    `${offences.length} literal(s) in components.\n\n${offences.join("\n")}\n\n` +
      `Every value a component draws with comes from the token layer in\n` +
      `src/app/globals.css — a semantic colour token, a step on a Tailwind\n` +
      `scale, or an @utility when the scale genuinely has no step for it.\n\n` +
      `If the value is truly outside the design system — a third-party brand\n` +
      `mark, or a number only a library knows at runtime — put it behind an\n` +
      `escape and say why:\n\n` +
      `  // ${ESCAPE_MARKER} <the reason this cannot be a token>\n\n` +
      `The escape covers the line it sits on and the next line of code.\n` +
      `See .claude/skills/design-system/SKILL.md.`,
  );
});

test("every escape carries a reason worth reviewing", () => {
  const thin = scans.flatMap(({ path, unexplained }) =>
    unexplained.map(({ line, reason }) => `  ${path}:${line}  "${reason}"`),
  );

  assert.deepEqual(
    thin,
    [],
    `${thin.length} escape(s) with no real reason.\n\n${thin.join("\n")}\n\n` +
      `An escape with nothing after the marker is a literal with extra steps.\n` +
      `Say what the value is and why no token can hold it.`,
  );
});

test("escapes stay rare", () => {
  const escapes = scans.flatMap(({ path, escapes: found }) =>
    found.map(({ line, reason }) => `  ${path}:${line}  ${reason}`),
  );

  // Not a style rule — a tripwire. The escape hatch exists so one genuinely
  // outside-the-system value does not force the gate off; a dozen of them
  // would mean the token layer is missing something and nobody noticed,
  // which is the exact failure this gate was built to make visible.
  assert.ok(
    escapes.length <= 5,
    `${escapes.length} escapes, which is more than this rule should ever need.\n\n` +
      `${escapes.join("\n")}\n\n` +
      `Look for the token they all want to be.`,
  );
});
