/**
 * The resolved palette, in both themes, written down.
 *
 * `design-system` asks that changing a colour be a deliberate act with a
 * visible diff. Today it is not: a value lives three `var()` hops from the
 * name a component uses, so a one-character edit to `--color-gray-600` moves
 * every muted label in the panel and shows up in review as a one-character
 * edit to `--color-gray-600`.
 *
 * The snapshot is what makes that legible. It records what each semantic token
 * actually resolves to in light and in dark, and — for the text steps — what
 * that measures against the surface behind it, so a palette change and its
 * accessibility consequence appear in the same diff.
 *
 * To update it after a deliberate change:  UPDATE_SNAPSHOTS=1 npm test
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

import { repoRoot } from "../support/files.ts";
import {
  composite,
  contrastRatio,
  declarationsFor,
  parseColour,
  resolveValue,
  semanticTokenNames,
  type Rgba,
  type Theme,
} from "../support/css-tokens.ts";

const SNAPSHOT = resolve(repoRoot, "tests/design-system/__snapshots__/palette.txt");

/**
 * The text steps, each against the surface it is read on.
 *
 * `design-system` records these as measured numbers. Recording them is not the
 * same as keeping them true: the third step was once `gray-400` and measured
 * 2.58, which fails even the large-text threshold. This is that table, run.
 */
/**
 * Every role a component puts on *text*, against every ground the panel has.
 *
 * Generated rather than listed, and the four grounds are the point. This table
 * used to name `--color-surface` and `--color-background` and stop there, so
 * `--color-surface-raised` and `--color-surface-sunken` — a card inside a card,
 * and the well a code block or a table header sits in — were measured by
 * nothing. Thirteen pairs where there are thirty-two.
 *
 * A base cannot know what a fork puts a `FormField` inside: a card, a sheet, a
 * popover, a modal. So a token used as text has to clear AA on all four, and
 * That is what the narrower table let through — `text-danger` reads 4.2 on a
 * card in dark and 4.7 on the page, and the a11y sweep is green because
 * `PreviewFrame` paints its cell `bg-background`. The gate was aimed at the one
 * ground the defect is not on.
 */
const TEXT_ROLES = [
  "--color-foreground",
  "--color-foreground-muted",
  "--color-foreground-subtle",
  // The `-strong` half of each status role. The bare `--color-success` and its
  // siblings are deliberately **not** here: they are fill roles, and `-strong`
  // exists because an earlier issue measured five of six `StatusChip` tones between 3.34 and
  // 4.44 while they were being used as text. Asserting the fills at 4.5 would
  // report nineteen numbers, nineteen components that work, and one defect.
  "--color-primary-strong",
  "--color-success-strong",
  "--color-warning-strong",
  "--color-danger-strong",
  "--color-info-strong",
];

const GROUNDS = [
  "--color-background",
  "--color-surface",
  "--color-surface-raised",
  "--color-surface-sunken",
];

const CONTRAST_PAIRS = [
  ...TEXT_ROLES.flatMap((foreground) => GROUNDS.map((background) => ({ foreground, background }))),
  // The tint each `-strong` step was named for.
  //
  // `StatusChip` first shipped pairing `bg-*-subtle` with `text-*`, and this
  // is what stops that pairing quietly regressing to the fill colour again.
  { foreground: "--color-primary-strong", background: "--color-primary-subtle" },
  { foreground: "--color-success-strong", background: "--color-success-subtle" },
  { foreground: "--color-warning-strong", background: "--color-warning-subtle" },
  { foreground: "--color-danger-strong", background: "--color-danger-subtle" },
  { foreground: "--color-info-strong", background: "--color-info-subtle" },
  // Ink on the solid fill — the half this table did not have until then.
  //
  // It recorded `on-primary` on `primary` and stopped there, so white on the
  // four status fills was green in this file the whole time it was 2.3-3.8:1
  // on screen. The a11y sweep found it in twelve components before the
  // snapshot that exists to guard the palette found it in one.
  { foreground: "--color-on-primary", background: "--color-primary" },
  // And on the fill the same class string names one word later.
  //
  // `bg-primary text-on-primary hover:bg-primary-hover` is one ink and
  // two fills, and only the resting one was ever a row here. In dark the other
  // one was `brand-400` and read 2.9:1 under white for as long as this table
  // has existed. The pairing is as much a property of the tier as the resting
  // one is — `--color-primary-hover` is a semantic token and
  // `--color-on-primary` is the ink named for it — so it belongs in the
  // snapshot, where a palette change shows what it did to the hover as well as
  // to the rest. What is *not* a property of the tier is which components pair
  // them, and that is `ink-on-fill.test.ts`.
  { foreground: "--color-on-primary", background: "--color-primary-hover" },
  { foreground: "--color-on-success", background: "--color-success" },
  { foreground: "--color-on-warning", background: "--color-warning" },
  { foreground: "--color-on-danger", background: "--color-danger" },
  { foreground: "--color-on-info", background: "--color-info" },
];

/**
 * The same tones where they are a **glyph** rather than a word.
 *
 * `toast.tsx`'s `variantIconClasses` is an icon on a `bg-*-subtle` fill and
 * `sparkline.tsx`'s `TONE_CLASS` is an SVG stroke on whatever ground the row
 * sits on — nine call sites in all, and nothing measured any of them. They are
 * WCAG 1.4.11 at 3:1, not 1.4.3 at 4.5:1, and a class string cannot say which
 * of the two a `text-danger` is: the same utility is a paragraph in
 * `form-field.tsx` and an icon in `toast.tsx`. So the split is a judgement
 * recorded here rather than a heuristic that would report the toast icons.
 *
 * All twenty-five clear the bar. The floor is exactly 3.0 — `--color-primary`
 * on `--color-surface-raised` in dark — which is worth knowing before anyone
 * moves the brand step.
 */
const GLYPH_TONES = [
  "--color-primary",
  "--color-success",
  "--color-warning",
  "--color-danger",
  "--color-info",
];

/**
 * The focus ring, against every ground it can be drawn over.
 *
 * Separate from the tones above because it has no `-subtle` step, and here at
 * all because of the third criterion: *focus and active states are measured
 * at the same time, nothing has ever looked at those either.* It clears the
 * bar comfortably — 4.4 is the floor, `--color-ring` on
 * `--color-surface-raised` in light — and the number worth knowing is one this
 * table cannot state: **the ring and `--color-primary` are the same colour**,
 * 1.0:1, so a focus ring drawn flush against a primary-filled button would be
 * invisible. Every primary-filled focusable in the panel carries
 * `outline-offset-2`, and the 2px gap showing the ground is the only reason
 * the ring is visible at all. That is a fact about a call site rather than
 * about the tier, and reading it out of a class string is not possible here:
 * `pagination.tsx` writes the outline and its offset on two different lines.
 *
 * There is no *active* row, and that is the measurement rather than an
 * omission: nothing in this repository declares a pressed fill. The only
 * `active:` utilities in the tree are two `cursor-grabbing`s and FullCalendar's
 * own prev/next overrides, so a pressed primary button is still wearing its
 * hover colour, and the row above is its number.
 */
const FOCUS_PAIRS = GROUNDS.map((background) => ({ foreground: "--color-ring", background }));

const GLYPH_PAIRS = [
  ...GLYPH_TONES.flatMap((foreground) => GROUNDS.map((background) => ({ foreground, background }))),
  ...GLYPH_TONES.map((foreground) => ({ foreground, background: `${foreground}-subtle` })),
  ...FOCUS_PAIRS,
];

const AA_NORMAL_TEXT = 4.5;
/** WCAG 1.4.11: a graphic that carries meaning needs 3:1, not 4.5:1. */
const AA_NON_TEXT = 3;

const themes: Theme[] = ["light", "dark"];
const tokens = semanticTokenNames();

/**
 * Every border token against every fill it can be drawn on — recorded, not
 * asserted, and the difference is the whole of an earlier issue.
 *
 * In dark, `--color-border` **is** `--color-surface-raised`, both
 * `--color-gray-800`. That is arguably the tier working as designed:
 * `design-system` says dark separates surfaces by lightness rather than by
 * border. So there is no assertion here. Moving the token to satisfy one
 * would move every edge in the theme, and would collapse `--color-border`
 * into `--color-border-strong` on the way.
 *
 * What is asserted is one file over, in `token-pairs.test.ts`, and it is
 * about **call sites**: a component may not name two different tokens as a
 * border and the fill beneath it and be handed one colour. Ten class strings
 * were doing exactly that.
 *
 * Generated rather than listed, because a hand-written list of pairs is the
 * thing an earlier issue already caught drifting: two border tokens and four fills is
 * eight pairs a theme, and a ninth arrives here on its own.
 */
const BORDER_TOKENS = tokens.filter((name) => name.startsWith("--color-border"));
const FILL_TOKENS = tokens.filter(
  (name) => name === "--color-background" || name.startsWith("--color-surface"),
);
const EDGE_PAIRS = BORDER_TOKENS.flatMap((border) => FILL_TOKENS.map((fill) => ({ border, fill })));

/** Two resolved colours are the same paint, whatever they are spelled as. */
function sameColour(a: Rgba, b: Rgba): boolean {
  return a.r === b.r && a.g === b.g && a.b === b.b && a.a === b.a;
}

function measure(theme: Theme) {
  const declarations = declarationsFor(theme);
  const value = (name: string) => resolveValue(name, declarations);
  const opaque = (name: string) => {
    const colour = parseColour(value(name));
    // A translucent surface has nothing behind it but the page, and the page is
    // the background token. Nothing in this tier is translucent today; this is
    // here so that the day one is, the number stays honest.
    return colour.a === 1 ? colour : composite(colour, parseColour(value("--color-background")));
  };

  return {
    values: tokens.map((name) => [name, value(name)] as const),
    contrasts: CONTRAST_PAIRS.map(({ foreground, background }) => ({
      foreground,
      background,
      ratio: contrastRatio(parseColour(value(foreground)), opaque(background)),
    })),
    glyphs: GLYPH_PAIRS.map(({ foreground, background }) => ({
      foreground,
      background,
      ratio: contrastRatio(parseColour(value(foreground)), opaque(background)),
    })),
    edges: EDGE_PAIRS.map(({ border, fill }) => {
      const drawn = parseColour(value(border));
      const under = opaque(fill);
      return {
        border,
        fill,
        ratio: contrastRatio(drawn, under),
        // Composited first: a translucent border over its fill *is* that fill
        // when the alpha is zero, and the string comparison would miss it.
        identical: sameColour(composite(drawn, under), under),
      };
    }),
  };
}

const measured = new Map(themes.map((theme) => [theme, measure(theme)]));

function render(): string {
  const lines = [
    "The resolved semantic palette.",
    "",
    "Generated by tests/design-system/tokens.test.ts — do not edit by hand.",
    "A diff here means a colour changed. That is allowed; it is meant to be seen.",
    "Update with:  UPDATE_SNAPSHOTS=1 npm test",
    "",
  ];

  const width = Math.max(...tokens.map((name) => name.length));
  for (const theme of themes) {
    lines.push(`## ${theme}`, "");
    for (const [name, value] of measured.get(theme)!.values) {
      lines.push(`${name.padEnd(width)}  ${value}`);
    }
    lines.push("", `### contrast (${theme})`, "");
    for (const { foreground, background, ratio } of measured.get(theme)!.contrasts) {
      lines.push(
        `${`${foreground} on ${background}`.padEnd(width * 2 + 4)}  ${ratio.toFixed(1)}:1`,
      );
    }
    lines.push("", `### glyphs (${theme}) — WCAG 1.4.11, 3:1`, "");
    for (const { foreground, background, ratio } of measured.get(theme)!.glyphs) {
      lines.push(
        `${`${foreground} on ${background}`.padEnd(width * 2 + 4)}  ${ratio.toFixed(1)}:1`,
      );
    }
    lines.push("", `### edges (${theme})`, "");
    for (const { border, fill, ratio, identical } of measured.get(theme)!.edges) {
      lines.push(
        `${`${border} on ${fill}`.padEnd(width * 2 + 4)}  ${ratio.toFixed(1)}:1` +
          (identical ? "  IDENTICAL" : ""),
      );
    }
    lines.push("");
  }
  return lines.join("\n");
}

test("every semantic token resolves to a literal in both themes", () => {
  assert.ok(
    tokens.length >= 20,
    `only ${tokens.length} semantic tokens found — did the tier move?`,
  );
  for (const theme of themes) {
    for (const [name, value] of measured.get(theme)!.values) {
      assert.doesNotMatch(
        value,
        /var\(/,
        `${name} still contains a var() in ${theme}: ${value}.\n` +
          `A token that does not resolve is a token Tailwind emits empty.`,
      );
    }
  }
});

test("the palette matches the recorded snapshot", () => {
  const rendered = render();

  if (process.env.UPDATE_SNAPSHOTS) {
    writeFileSync(SNAPSHOT, rendered);
    return;
  }

  let committed: string;
  try {
    committed = readFileSync(SNAPSHOT, "utf8");
  } catch {
    writeFileSync(SNAPSHOT, rendered);
    assert.fail(
      `No palette snapshot existed, so one was written to\n  ${SNAPSHOT}\nRead it, then commit it.`,
    );
  }

  assert.equal(
    rendered,
    committed,
    `The resolved palette no longer matches the snapshot.\n\n` +
      `If you changed a colour on purpose, that is what this test is for — read\n` +
      `the diff, check the contrast numbers moved the way you expected, then:\n\n` +
      `  UPDATE_SNAPSHOTS=1 npm test\n\n` +
      `If you did not, something upstream moved: a palette step, a --app-*\n` +
      `binding, or the tier itself. See .claude/skills/design-system/SKILL.md.`,
  );
});

for (const theme of themes) {
  test(`every text step clears WCAG AA in ${theme}`, () => {
    const failures = measured
      .get(theme)!
      .contrasts.filter(({ ratio }) => ratio < AA_NORMAL_TEXT)
      .map(
        ({ foreground, background, ratio }) =>
          `  ${foreground} on ${background}: ${ratio.toFixed(1)}:1 (needs ${AA_NORMAL_TEXT}:1)`,
      );

    assert.deepEqual(
      failures,
      [],
      `${failures.length} text step(s) below AA in ${theme}:\n\n${failures.join("\n")}\n\n` +
        `A colour that looks like a plausible step is not one until it has been\n` +
        `measured. Move the step, do not lower the threshold.`,
    );
  });
}

for (const theme of themes) {
  test(`every glyph tone clears the non-text bar in ${theme}`, () => {
    const failures = measured
      .get(theme)!
      .glyphs.filter(({ ratio }) => ratio < AA_NON_TEXT)
      .map(
        ({ foreground, background, ratio }) =>
          `  ${foreground} on ${background}: ${ratio.toFixed(1)}:1 (needs ${AA_NON_TEXT}:1)`,
      );

    assert.deepEqual(
      failures,
      [],
      `${failures.length} glyph tone(s) below the non-text bar in ${theme}:\n\n` +
        `${failures.join("\n")}\n\n` +
        `These are the tones a toast icon and a sparkline stroke are drawn in.\n` +
        `The floor across the table is 3.0, so a step moved by one notch is\n` +
        `enough to break it — check the snapshot before changing a brand or\n` +
        `status step.`,
    );
  });
}
