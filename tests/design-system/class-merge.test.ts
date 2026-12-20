/**
 * The token layer has to survive `cn()`.
 *
 * `design-system` says a component references semantic tokens and the scales in
 * `@theme`. What it could not say, until this test, is that those class names
 * reach the DOM: `cn()` runs every class string through tailwind-merge, which
 * sorts classes into groups it knows and drops the loser of any pair in the
 * same group. It knows Tailwind's default scales and nothing else.
 *
 * So `text-theme-sm` — a font size — was read as a text colour, judged to
 * conflict with `text-foreground-muted` beside it, and removed. Accordion
 * triggers and bodies rendered at 16px instead of 14px for as long as they have
 * existed. Nothing failed: the build was green, the class was right there in
 * the source, and every check passed. It was found by reading a computed style
 * in a browser.
 *
 * This test is the version of that browser reading that runs on every commit.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { repoRoot } from "../support/files.ts";
import { cn, customClassNames } from "../../src/lib/cn.ts";

const stylesheet = readFileSync(resolve(repoRoot, "src/app/globals.css"), "utf8");

/**
 * The same file with its comments taken out, which is what every extractor
 * below reads.
 *
 * `THE OVERRIDE SURFACE` block carries a worked example of a fork re-branding
 * itself — four `--radius-*` lines a fork is meant to copy — and a rule that
 * reads a documented example as a declaration reports four corner roles this
 * repo does not have. Every scanner here strips comments before concluding
 * anything for the same reason; this is the test half of that habit.
 */
const declarations = stylesheet.replace(/\/\*[\s\S]*?\*\//g, "");

const registered = new Set(Object.values(customClassNames).flat());

/**
 * The custom class names `globals.css` creates that tailwind-merge could
 * mis-sort — every one whose prefix is also a Tailwind prefix.
 */
/**
 * Tailwind's own font-size scale, which `globals.css` re-declares.
 *
 * Re-declaring one of these changes a **value**, not a class name:
 * `text-sm` is a name tailwind-merge ships knowing, so it sorts into the
 * font-size group whatever `--text-sm` happens to resolve to. The failure this
 * test exists to catch is a name tailwind-merge has *never heard of* being
 * mis-sorted by its prefix, and that cannot happen to these six.
 *
 * They are re-declared because the density knob multiplies every size in the
 * panel, and Tailwind's defaults are the only sizes the panel uses that the
 * panel does not itself declare. Registering them in `cn.ts` would be the
 * wrong fix — it would tell tailwind-merge about names it already owns.
 */
const TAILWIND_FONT_SIZES = new Set([
  "xs",
  "sm",
  "base",
  "lg",
  "xl",
  "2xl",
  "3xl",
  "4xl",
  "5xl",
  "6xl",
  "7xl",
  "8xl",
  "9xl",
]);

function declaredInStylesheet(): string[] {
  const names: string[] = [];

  for (const [, name] of declarations.matchAll(/^\s*--text-([a-z0-9-]+):/gm)) {
    // `--text-theme-sm--line-height` is the same token's line height, not a
    // second size.
    if (name.endsWith("--line-height") || TAILWIND_FONT_SIZES.has(name)) continue;
    names.push(`text-${name}`);
  }
  // The corner roles. `--radius-*: initial` above them removes Tailwind own
  // scale, so `rounded-surface` has no default group to be sorted into and
  // every one of these is a name tailwind-merge has never heard of. The
  // asterisk in `--radius-*` is not in the character class, so the reset line
  // is not read as a role.
  for (const [, name] of declarations.matchAll(/^\s*--radius-([a-z0-9-]+):/gm)) {
    names.push(`rounded-${name}`);
  }
  for (const [, name] of declarations.matchAll(/^\s*--shadow-([a-z0-9-]+):/gm)) {
    names.push(`shadow-${name}`);
  }
  for (const [, name] of declarations.matchAll(/^\s*--blur-([a-z0-9-]+):/gm)) {
    names.push(`blur-${name}`, `backdrop-blur-${name}`);
  }
  for (const [, name] of declarations.matchAll(/^@utility\s+([a-z0-9-]+)\s*\{/gm)) {
    // A utility whose name does not start with a Tailwind prefix — `menu-item`,
    // `no-scrollbar` — is in no group and cannot be dropped by a merge.
    if (/^(border|max-h|max-w|blur|backdrop-blur|text|shadow|p|m)-/.test(name)) names.push(name);
  }

  return [...new Set(names)];
}

test("every custom scale in globals.css is registered with tailwind-merge", () => {
  const missing = declaredInStylesheet().filter((name) => !registered.has(name));

  assert.deepEqual(
    missing,
    [],
    `${missing.length} custom class name(s) that cn() does not know about:\n\n` +
      `${missing.map((name) => `  ${name}`).join("\n")}\n\n` +
      `tailwind-merge will sort each of these by its prefix — a font size into\n` +
      `the text-colour group, a border width into the border-colour group — and\n` +
      `silently drop it when a component writes both. Add it to the lists in\n` +
      `src/lib/cn.ts.`,
  );
});

/** Each pair sets two *different* properties, so both classes must survive. */
const MUST_KEEP_BOTH: Array<[string, string]> = [
  ["text-theme-sm", "text-foreground-muted"],
  ["text-theme-xs", "text-foreground-subtle"],
  ["text-theme-xl", "text-foreground"],
  ["text-title-sm", "text-foreground"],
  ["text-title-2xl", "text-primary"],
  ["shadow-theme-xs", "shadow-primary/20"],
  ["border-control", "border-border-strong"],
  ["border-indicator", "border-surface"],
  // Two corners of the same box. Without a group per side, tailwind-merge
  // sorts every unknown `rounded-*` into one bucket and keeps the last —
  // which is how a card gets its top corners and loses its bottom ones.
  ["rounded-t-control", "rounded-b-surface"],
  ["rounded-ss-mark", "rounded-ee-panel"],
];

for (const [custom, neighbour] of MUST_KEEP_BOTH) {
  test(`\`${custom}\` survives beside \`${neighbour}\``, () => {
    const merged = cn(custom, neighbour);
    assert.ok(
      merged.includes(custom),
      `cn("${custom}", "${neighbour}") dropped the first one — it came out as "${merged}".\n` +
        `These set different properties; losing one is the accordion bug again.`,
    );
    assert.ok(merged.includes(neighbour), `cn dropped "${neighbour}": "${merged}"`);
  });
}

/** And each must still lose to a later class that sets the *same* property. */
const MUST_KEEP_LAST: Array<[string, string]> = [
  ["text-theme-sm", "text-theme-xs"],
  ["border-control", "border-2"],
  ["max-h-sheet", "max-h-96"],
  ["backdrop-blur-scrim", "backdrop-blur-sm"],
  ["shadow-theme-xs", "shadow-theme-xl"],
  ["rounded-control", "rounded-surface"],
  ["rounded-t-control", "rounded-t-surface"],
  // A role must still lose to the two shapes that are off the scale on
  // purpose: a pill and a square corner are decisions, not tiers.
  ["rounded-control", "rounded-full"],
  ["rounded-surface", "rounded-none"],
];

for (const [earlier, later] of MUST_KEEP_LAST) {
  test(`\`${later}\` still overrides \`${earlier}\``, () => {
    // Registering a name must not turn merging off for it: a caller passing
    // className last has to be able to override the default.
    assert.equal(cn(earlier, later), later);
  });
}

test("every corner role is registered on all fifteen of its side variants", () => {
  // The list in `cn.ts` builds the variants from the roles mechanically, so
  // this cannot drift by hand — what it catches is the mechanism being
  // replaced by a hand-written list, which is how it started.
  const roles = [...declarations.matchAll(/^\s*--radius-([a-z0-9-]+):/gm)].map((match) => match[1]);
  assert.ok(roles.length >= 4, `only ${roles.length} corner role(s) found in globals.css`);

  const missing: string[] = [];
  for (const role of roles) {
    for (const side of ["s", "e", "t", "b", "ss", "se", "es", "ee"]) {
      if (!registered.has(`rounded-${side}-${role}`)) missing.push(`rounded-${side}-${role}`);
    }
  }

  assert.deepEqual(
    missing,
    [],
    `${missing.length} side variant(s) cn() does not know about:\n\n` +
      `${missing.map((name) => `  ${name}`).join("\n")}\n\n` +
      `A component that rounds two corners differently would keep whichever\n` +
      `came last. Add them to RADIUS_SIDES in src/lib/cn.ts.`,
  );
});
