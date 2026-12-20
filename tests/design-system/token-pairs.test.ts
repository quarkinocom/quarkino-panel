/**
 * No component asks for a border and is drawn none.
 *
 * `--app-border` and `--app-surface-raised` are both `--color-gray-800`
 * in dark, so ten class strings across eight files paired them and drew an
 * edge the colour of the thing it was edging. Six were permanent — every key
 * legend in the panel, the bulk-action bar, a window's title bar — and four
 * lost their edge only while a pointer was on them.
 *
 * Every gate was green and each had a reason to be. Both sides are correct
 * semantic tokens, so `check-brand-palette` has nothing to say. The visual
 * suite records both computed values and has no rule that two of them must
 * differ. It is not a WCAG failure — a `<kbd>` box is not a control boundary,
 * and the text on it measures 9.97:1 — so the a11y sweep does not look. This
 * is the same shape as `text-amber-300`: a class in the source, no effect on
 * the screen, nothing red.
 *
 * The rule is in `tests/support/token-pairs.ts` and proved in both directions
 * by `tests/gates/token-pair-rule.test.ts`.
 */
import test from "node:test";
import assert from "node:assert/strict";

import { readSourceFiles } from "../support/files.ts";
import { ESCAPE_MARKER } from "../support/literals.ts";
import { readClassPairs, readFillRolesAsText, type ClassUse } from "../support/token-pairs.ts";
import {
  composite,
  declarationsFor,
  parseColour,
  resolveValue,
  semanticTokenNames,
  type Rgba,
  type Theme,
} from "../support/css-tokens.ts";

/**
 * The same directories `no-literals` scans, plus `src/app`.
 *
 * `src/app` is in because the chrome that lost an edge is a layout concern as
 * often as a component one — `AppHeader.tsx` was one of the ten — and out for
 * `src/demo`, which a fork deletes wholesale.
 */
const SCANNED = ["src/components", "src/layout", "src/catalog", "src/app"];

const themes: Theme[] = ["light", "dark"];
const tokens = new Set(semanticTokenNames());

const files = readSourceFiles(SCANNED);
const pairs = files.flatMap(({ path, source }) =>
  readClassPairs(path, source, (token) => tokens.has(token)),
);

function sameColour(a: Rgba, b: Rgba): boolean {
  return a.r === b.r && a.g === b.g && a.b === b.b && a.a === b.a;
}

function collisionsIn(theme: Theme): ClassUse[] {
  const declarations = declarationsFor(theme);
  const colour = (name: string) => parseColour(resolveValue(name, declarations));
  const page = colour("--color-background");
  const opaque = (name: string) => {
    const value = colour(name);
    return value.a === 1 ? value : composite(value, page);
  };

  return pairs.filter(({ border, fill }) => {
    const under = opaque(fill);
    // Composited, not string-compared: a border at zero alpha over its fill
    // *is* that fill, however the two are spelled.
    return sameColour(composite(colour(border), under), under);
  });
}

test("the rule has class strings to run against", () => {
  // A scan that silently matches nothing is how a gate goes green covering
  // nothing at all, which has happened here before.
  assert.ok(files.length > 300, `only ${files.length} files found under ${SCANNED.join(", ")}`);
  assert.ok(pairs.length > 40, `only ${pairs.length} border/fill pairs found across them`);
});

for (const theme of themes) {
  test(`no border is drawn in the colour of its own fill in ${theme}`, () => {
    const offences = collisionsIn(theme).map(
      ({ path, line, state, border, fill }) =>
        `  ${path}:${line}  ${state ? `under ${state}` : "at rest"}\n` +
        `      ${border} on ${fill} — one colour`,
    );

    assert.deepEqual(
      offences,
      [],
      `${offences.length} class string(s) name a border and a fill that are the\n` +
        `same colour in ${theme}:\n\n${offences.join("\n")}\n\n` +
        `The component is asking for an edge and being drawn none, with every\n` +
        `other gate green. Fix it at the call site: pair a raised fill with\n` +
        `\`border-border-strong\`, the way toggle.tsx and checkbox.tsx do, and a\n` +
        `fill that only arrives on hover with \`hover:border-border-strong\`, so\n` +
        `the edge strengthens with the thing that would swallow it.\n\n` +
        `Moving the token instead moves every edge in the theme. The resolved\n` +
        `values are recorded under "### edges" in\n` +
        `tests/design-system/__snapshots__/palette.txt — read them first.`,
    );
  });
}

/**
 * The tones that are a fill, not a word. `-strong` is the step for text.
 *
 * Derived from the tier: every status role that has a `-strong` sibling is by
 * construction a fill, because that sibling exists precisely so the fill is not
 * read. `--color-primary` is in for the same reason, and the auth forms proved
 * it belongs there — both sign-in links carried `hover:text-primary` after a
 * correct `text-primary-strong`, so the link *lost* contrast under the pointer,
 * 6.2 down to 3.7 on the page in dark.
 *
 * `--color-border` is the one token the derivation catches and must not keep:
 * it has a `-strong` sibling for an unrelated reason — a stronger *edge*, added
 * for an earlier issue — and `text-border` is not a thing anybody writes. Named rather than
 * pattern-matched away, so a second stroke role has to be looked at.
 */
const STROKE_ROLES = new Set(["--color-border"]);
const FILL_ROLES = new Set(
  [...tokens].filter(
    (token) =>
      tokens.has(`${token}-strong`) && !token.endsWith("-subtle") && !STROKE_ROLES.has(token),
  ),
);

/** An escape covers the line it sits on and the next line that carries code. */
function escapedLines(source: string): Set<number> {
  const lines = source.split("\n");
  const escaped = new Set<number>();
  lines.forEach((line, index) => {
    if (!line.includes(ESCAPE_MARKER)) return;
    escaped.add(index + 1);
    for (let next = index + 1; next < lines.length; next += 1) {
      if (lines[next].trim() === "") continue;
      escaped.add(next + 1);
      break;
    }
  });
  return escaped;
}

test("the fill roles are the ones with a -strong sibling", () => {
  assert.deepEqual(
    [...FILL_ROLES].sort(),
    ["--color-danger", "--color-info", "--color-primary", "--color-success", "--color-warning"],
    "the tier moved, and this rule is derived from it",
  );
});

test("no fill role is written as the colour of words", () => {
  const offences = files.flatMap(({ path, source }) =>
    readFillRolesAsText(path, source, (role) => FILL_ROLES.has(role), escapedLines(source)).map(
      ({ line, utility }) => `  ${path}:${line}  ${utility}`,
    ),
  );

  assert.deepEqual(
    offences,
    [],
    `${offences.length} fill role(s) used as text:\n\n${offences.join("\n")}\n\n` +
      `A fill role is under 4.5:1 on at least one of this panel's four grounds —\n` +
      `\`text-danger\` is 4.2 on a card in dark and \`text-primary\` is 3.0 on a\n` +
      `raised one. Use the \`-strong\` step, which clears AA on all four; the\n` +
      `numbers are in tests/design-system/__snapshots__/palette.txt.\n\n` +
      `If this is a *glyph* rather than a word it is WCAG 1.4.11 at 3:1, which\n` +
      `every tone clears, and the rule cannot tell the two apart from a class\n` +
      `string. Say so on the line:\n\n` +
      `  // ${ESCAPE_MARKER} <why this is a graphic and not text>\n\n` +
      `The nine that already exist — toast.tsx's icon tones and sparkline.tsx's\n` +
      `strokes — need no escape: a tone chosen per variant lives in a lookup\n` +
      `object, which is not a class-string literal.`,
  );
});
