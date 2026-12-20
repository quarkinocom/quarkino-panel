/**
 * The border/fill extraction, proved in both directions.
 *
 * The rule is a claim about class strings it has never seen, and its first
 * draft was wrong twice in ways that are worth keeping as tests:
 *
 * - it matched with a leading `(?:^|\s)`, which **consumes** the space between
 *   two utilities, so `matchAll` skipped every second one — and it never
 *   matched a class string that opens against a quote, which is most of them.
 *   It found 17 pairs where there are 79, and every one of an earlier issue's own call
 *   sites was in the 62 it missed.
 * - it reported `border-primary bg-primary` on a filled radio, a filled star
 *   and a completed stepper step: one token named twice, where the border is a
 *   size device keeping the filled control the same box as the unfilled one.
 *   Three components that work, which is how a gate gets switched off.
 */
import test from "node:test";
import assert from "node:assert/strict";

import { readClassPairs, readFillRolesAsText, type ClassUse } from "../support/token-pairs.ts";

/** The tier this fixture pretends to have. */
const TOKENS = new Set([
  "--color-border",
  "--color-border-strong",
  "--color-ring",
  "--color-surface",
  "--color-surface-raised",
  "--color-primary",
  "--color-primary-subtle",
]);

const found = (source: string): string[] =>
  readClassPairs("f.tsx", source, (token) => TOKENS.has(token)).map(
    ({ state, border, fill }: ClassUse) => `${state}|${border}|${fill}`,
  );

/* ---- What it must read ------------------------------------------------ */

const READ: Array<[name: string, source: string, expected: string[]]> = [
  [
    "a pair against the opening quote",
    '"border-border bg-surface-raised rounded border"',
    ["|--color-border|--color-surface-raised"],
  ],
  [
    "two adjacent utilities, which the consuming boundary used to swallow",
    '<div className="border-border bg-surface" />',
    ["|--color-border|--color-surface"],
  ],
  [
    "a fill that only arrives on hover, against the resting border",
    '"border-border hover:bg-surface-raised"',
    // No resting entry: there is no resting fill for the border to sit on.
    ["hover:|--color-border|--color-surface-raised"],
  ],
  [
    "a border that strengthens with the fill",
    '"border-border bg-surface hover:bg-surface-raised hover:border-border-strong"',
    ["|--color-border|--color-surface", "hover:|--color-border-strong|--color-surface-raised"],
  ],
  [
    "a bracketed variant kept apart from the resting state",
    '"border-border bg-surface data-[state=checked]:bg-primary-subtle"',
    [
      "|--color-border|--color-surface",
      "data-[state=checked]:|--color-border|--color-primary-subtle",
    ],
  ],
  [
    "the last utility winning, the way the cascade does",
    '"border-border border-border-strong bg-surface"',
    ["|--color-border-strong|--color-surface"],
  ],
  [
    "a ring as a border colour, under the state that sets it",
    '"focus:border-ring bg-surface"',
    ["focus:|--color-ring|--color-surface"],
  ],
];

for (const [name, source, expected] of READ) {
  test(`reads ${name}`, () => {
    assert.deepEqual(found(source).sort(), [...expected].sort(), `source: ${source}`);
  });
}

/* ---- What it must not read -------------------------------------------- */

const IGNORED: Array<[name: string, source: string]> = [
  ["one token named twice, which is a solid control", '"border-primary bg-primary rounded-full"'],
  ["a width", '"border-2 bg-surface"'],
  ["a side", '"border-b bg-surface"'],
  ["a style", '"border-dashed bg-surface"'],
  ["the repo's own border @utilities", '"border-control bg-surface"'],
  ["a keyword fill", '"border-border bg-transparent"'],
  ["a palette step that is not in the tier", '"border-gray-200 bg-gray-100"'],
  ["a border with no fill beside it", '"border-border rounded border"'],
  ["a fill with no border beside it", '"bg-surface-raised rounded"'],
  ["two states that never coincide", '"hover:border-border focus:bg-surface-raised"'],
];

for (const [name, source] of IGNORED) {
  test(`ignores ${name}`, () => {
    assert.deepEqual(found(source), [], `should have been ignored: ${source}`);
  });
}

/* ---- A fill role used as the colour of words -------------------------- */

const FILL_ROLES = new Set([
  "--color-primary",
  "--color-success",
  "--color-warning",
  "--color-danger",
  "--color-info",
]);

const tones = (source: string, escaped: number[] = []): string[] =>
  readFillRolesAsText("f.tsx", source, (role) => FILL_ROLES.has(role), new Set(escaped)).map(
    (use) => use.utility,
  );

const TONES_CAUGHT: Array<[name: string, source: string, expected: string[]]> = [
  ["a paragraph in a fill role", '<p className="text-danger">{message}</p>', ["text-danger"]],
  [
    "a hover that undoes a correct resting step, which is what the auth links did",
    '<Link className="text-primary-strong hover:text-primary">',
    ["hover:text-primary"],
  ],
  [
    "a fill role beside other utilities",
    '<p className="text-theme-sm text-danger mt-1.5">',
    ["text-danger"],
  ],
  ["a className with an expression container", '<p className={"text-info"}>', ["text-info"]],
];

for (const [name, source, expected] of TONES_CAUGHT) {
  test(`catches ${name}`, () => {
    assert.deepEqual(tones(source), expected, `did not catch: ${source}`);
  });
}

const TONES_PASSED: Array<[name: string, source: string]> = [
  ["the -strong step", '<p className="text-danger-strong">{message}</p>'],
  ["a foreground step", '<p className="text-foreground-muted">{message}</p>'],
  ["the ink on a solid fill", '<span className="text-on-danger">{count}</span>'],
  // The nine glyph call sites are all one of these two shapes, which is what
  // makes the rule able to tell a word from an icon without being told.
  ["a tone chosen per variant, in a lookup", '  error: "text-danger",'],
  ["a tone in a ternary", '  filled ? "text-primary" : "text-foreground-subtle"'],
  ["a fill utility, which is what these roles are for", '<div className="bg-danger">'],
  ["a text size", '<p className="text-theme-sm">'],
];

for (const [name, source] of TONES_PASSED) {
  test(`lets through ${name}`, () => {
    assert.deepEqual(tones(source), [], `should have passed: ${source}`);
  });
}

test("an escape covers the line it sits on", () => {
  assert.deepEqual(tones('<Icon className="text-danger" />', [1]), []);
});
