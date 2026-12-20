/**
 * The ink a class string names, measured against the fill it names — in every
 * state the string declares, not only at rest.
 *
 * `Button`'s primary variant is `bg-primary text-on-primary
 * hover:bg-primary-hover`, and in dark `--app-primary-hover` was
 * `--color-brand-400`, which is **2.9:1** under white. Every gate here had a
 * reason to be green and the list is the argument for this file:
 *
 * | | |
 * |---|---|
 * | `tokens.test.ts` | measures the *tier*: `on-primary` on `primary`, and every other pairing a token table can state. A hover fill is not a pairing the tier declares; it is one a component declares |
 * | `e2e/a11y.spec.ts` | axe walks a page as loaded. Nothing is hovered |
 * | `e2e/visual.spec.ts` | photographs a resting frame, and records a colour without judging it |
 * | `token-pairs.test.ts` | reads exactly these class strings, for a border against its fill. One property over |
 *
 * It was found by accident, and the accident is the reason this file exists:
 * The earlier route sweep clicked a dialog trigger, Playwright left the pointer
 * where it had clicked, and the *next* combination measured `/calendar`'s *Add
 * event* at 2.87:1. The sweep moves the pointer away now — correctly, because a
 * comparison between combinations is worth nothing unless every combination
 * starts from the same page — so after that fix **no gate in this repository
 * measured a hover colour at all.** A number nothing can measure is a number
 * that comes back.
 *
 * A static rule can, and cheaply: a hover fill is a token, the ink over it is a
 * token, and both are written on one line. 146 pairs across 457 files, 54 of
 * them in a state other than rest, and on its first run it reported two — the
 * two this issue is about, in `button.tsx` and `alert-dialog.tsx`, and nothing
 * else. A rule that reports only the defect is the kind that stays switched on.
 */
import test from "node:test";
import assert from "node:assert/strict";

import { readSourceFiles } from "../support/files.ts";
import { readInkFills, type InkUse } from "../support/token-pairs.ts";
import {
  composite,
  contrastRatio,
  declarationsFor,
  parseColour,
  resolveValue,
  semanticTokenNames,
  type Theme,
} from "../support/css-tokens.ts";

/**
 * The same directories `token-pairs` scans — **plus the stylesheet**.
 *
 * `globals.css` holds `.fc-addEventButton-button`, which is one of the four
 * primary fills an earlier issue counted, and it is written in `@apply` rather than in a
 * `className`. That file being opened by no scanner has cost this repository
 * something three times now, so the
 * extension list is where this rule differs from its neighbour.
 */
const SCANNED = ["src/components", "src/layout", "src/catalog", "src/app"];
const EXTENSIONS = [".tsx", ".ts", ".css"];

/** WCAG 1.4.3 for normal text. */
const AA_NORMAL_TEXT = 4.5;

const themes: Theme[] = ["light", "dark"];
const tokens = new Set(semanticTokenNames());

const files = readSourceFiles(SCANNED, EXTENSIONS);
const uses = files.flatMap(({ path, source }) =>
  readInkFills(path, source, (token) => tokens.has(token)),
);

function ratio(use: InkUse, theme: Theme): number {
  const declarations = declarationsFor(theme);
  const value = (name: string) => resolveValue(name, declarations);
  const page = parseColour(value("--color-background"));
  const fill = parseColour(value(use.fill));
  return contrastRatio(parseColour(value(use.ink)), fill.a === 1 ? fill : composite(fill, page));
}

test("the rule has class strings to run against", () => {
  // A scan that silently matches nothing is how a gate goes green covering
  // nothing at all, which has happened here before.
  assert.ok(files.length > 400, `only ${files.length} files found under ${SCANNED.join(", ")}`);
  assert.ok(uses.length > 100, `only ${uses.length} ink/fill pairs found across them`);
});

test("it still reads the stylesheet, and it still reads a state", () => {
  // Two separate ways this rule can quietly stop covering what it was written
  // for, neither of which the count above would notice.
  const css = uses.filter((use) => use.path.endsWith(".css"));
  assert.ok(css.length > 0, "no ink/fill pair found in a stylesheet — is @apply still read?");

  const moved = uses.filter((use) => use.state !== "");
  assert.ok(
    moved.length > 20,
    `only ${moved.length} pairs in a state other than rest — the variant half of this rule ` +
      `is what this is about, and a count near zero means it has stopped parsing prefixes.`,
  );
});

for (const theme of themes) {
  test(`every ink clears AA on the fill named beside it in ${theme}`, () => {
    const failures = uses
      .map((use) => ({ use, measured: ratio(use, theme) }))
      .filter(({ measured }) => measured < AA_NORMAL_TEXT)
      .map(
        ({ use, measured }) =>
          `  ${use.path}:${use.line} [${use.state || "rest"}] ` +
          `${use.ink} on ${use.fill}: ${measured.toFixed(1)}:1`,
      );

    assert.deepEqual(
      failures,
      [],
      `${failures.length} ink/fill pair(s) below AA in ${theme}:\n\n${failures.join("\n")}\n\n` +
        `A state is a colour a person reads text on, so it is WCAG 1.4.3 like any\n` +
        `other. Move the fill, not the threshold — and if the fill has to cross\n` +
        `the ink, the honest answer is a second ink token rather than a lower bar.`,
    );
  });
}
