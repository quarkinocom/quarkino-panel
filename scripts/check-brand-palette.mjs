#!/usr/bin/env node
/**
 * Fails on a component that names a raw colour scale instead of a semantic token.
 *
 * Two shapes, one rule. The first is the brand palette, below. The second is a
 * Tailwind stock palette — `text-amber-300`, `bg-emerald-500` — which was found
 * during the component batch and is worse, because *every gate passed it*: it is
 * not a hex, so the no-literals test misses it; not an arbitrary value, so the
 * same test misses it again; not `--color-brand-*`, so the rule below missed it.
 * `globals.css` resets `--font-*` and `--breakpoint-*` to `initial` and does not
 * reset `--color-*`, so Tailwind's own amber resolves and paints, in both themes,
 * for ever. It sits exactly where a pasted snippet puts colour.
 *
 * `design-system` states the rule and CLAUDE.md repeats it — *nothing outside
 * `@theme` may reference `--color-brand-*`; a component that does will not
 * re-theme* — and until recently nothing enforced it. Twenty-three places did.
 *
 * The cost is not hypothetical and was measured in a browser: a panel started
 * with a teal `BRANDING_CONFIG_URL` resolved `--color-primary-strong` to
 * `#0d786c`, and `/signin`'s sign-up link still computed to `rgb(70, 95, 255)`
 * — the base's indigo — because that link named `text-brand-500` directly.
 * The *token* follows the brand; this makes the components use it.
 *
 * The primitive scale itself is not the enemy. It is the input to the accent,
 * declared once in `@theme` and mapped to `--app-primary*` in the override
 * surface. A fork replaces the scale and everything downstream moves — except
 * whatever reached past the mapping, which is what this finds.
 */
import { readFileSync } from "node:fs";
import { glob } from "node:fs/promises";

/**
 * Blank every comment, keeping line breaks so line numbers survive.
 *
 * The other five scanners all do this and this one did not — and it went
 * unnoticed while the rule only matched `brand`, a word that rarely turns up in
 * prose. The stock-palette rule matches any colour name, and prose is full of
 * them: the first merge request it ran against explained *"the source treatment
 * got right: `bg-blue-500/20` under `bg-blue-500`"* in a doc comment, over code
 * that correctly used `bg-info/20`. The rule reported the explanation.
 *
 * `check-hardcoded-strings` states the reason it matters: a rule that flags its
 * own explanation is a rule people delete the explanation from.
 */
function blankComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "))
    .replace(/\/\/[^\n]*/g, (m) => " ".repeat(m.length));
}

const rootFlag = process.argv.indexOf("--root");
const root = rootFlag === -1 ? "src" : process.argv[rootFlag + 1];

/**
 * The stylesheet is where the scale is *declared* and mapped, so it is the one
 * file allowed to name it. Everything else goes through the semantic tier.
 */
const DECLARES_THE_SCALE = /(^|\/)globals\.css$/;

/**
 * A Tailwind utility built on the brand scale — `bg-brand-500`,
 * `dark:focus:border-brand-800`, `checked:bg-brand-500/10`.
 *
 * Anchored on a word boundary so a message key like `brand-voice` or a comment
 * about `--color-brand-*` in prose is not a violation. The rule is about a
 * class that paints, and a class that paints ends in a scale step.
 */
const UTILITY =
  /(?<![\w-])((?:[a-z-]+:)*)((?:bg|text|border|ring|fill|stroke|from|via|to|outline|decoration|accent|caret|divide|shadow)(?:-[a-z]+)?)-brand-(\d{2,3})(\/\d+)?(?![\w-])/g;

/** The direct variable, which is the same mistake without Tailwind. */
const VARIABLE = /var\(\s*--color-brand-\d{2,3}\s*\)/g;

/**
 * Every palette name `globals.css` actually declares, read from the file rather
 * than listed here.
 *
 * That matters: a hardcoded list would be a second description of the palette,
 * and the first thing a fork does is replace the first one. `bg-gray-100` is a
 * token in this repo because the stylesheet says so; `bg-slate-100` is not,
 * because nothing does.
 */
function declaredPalettes(stylesheet) {
  const names = new Set();
  for (const m of stylesheet.matchAll(/^\s+--color-([a-z][a-z-]*?)-\d{2,3}\s*:/gm)) {
    names.add(m[1]);
  }
  return names;
}

/** Any utility built on a `<name>-<step>` scale, whoever declared it. */
const SCALE_UTILITY =
  /(?<![\w-])((?:[a-z-]+:)*)(?:bg|text|border|ring|fill|stroke|from|via|to|outline|decoration|accent|caret|divide|shadow|placeholder)-([a-z][a-z-]*?)-(\d{2,3})(\/\d+)?(?![\w-])/g;

const files = [];
for await (const file of glob(`${root}/**/*.{ts,tsx,css}`)) files.push(file);

/**
 * Always the repo's own stylesheet, never one found inside `--root`.
 *
 * The palette is a property of this repository; `--root` only says which files
 * to scan. Deriving it from the root instead meant the fixtures — which have no
 * stylesheet of their own — reported `bg-gray-100` as Tailwind's, and the
 * known-good fixture failed. That is the fixture doing its job.
 */
const STYLESHEET = "src/app/globals.css";
const palettes = declaredPalettes(readFileSync(STYLESHEET, "utf8"));

const offences = [];
for (const file of files) {
  if (DECLARES_THE_SCALE.test(file)) continue;
  const source = blankComments(readFileSync(file, "utf8"));

  for (const pattern of [UTILITY, VARIABLE]) {
    pattern.lastIndex = 0;
    let match;
    while ((match = pattern.exec(source)) !== null) {
      const line = source.slice(0, match.index).split("\n").length;
      offences.push({ file, line, text: match[0], kind: "brand" });
    }
  }

  SCALE_UTILITY.lastIndex = 0;
  let scale;
  while ((scale = SCALE_UTILITY.exec(source)) !== null) {
    const name = scale[2];
    // A scale the stylesheet declares is this repo's own and re-themes with it.
    // `brand` is caught above with a better message; everything else that the
    // stylesheet never declared is Tailwind's, and is frozen.
    if (name === "brand" || palettes.has(name)) continue;
    const line = source.slice(0, scale.index).split("\n").length;
    offences.push({ file, line, text: scale[0], kind: "stock" });
  }
}

if (offences.length === 0) {
  console.log(`brand palette clean across ${files.length} files.`);
  process.exit(0);
}

for (const { file, line, text, kind } of offences) {
  console.error(
    `  ${file}:${line}  ${text}${kind === "stock" ? "   (not a scale this repo declares)" : ""}`,
  );
}

if (offences.some((o) => o.kind === "stock")) {
  console.error(
    `\n  A scale the stylesheet never declared is Tailwind's own, and it is\n` +
      `  frozen: it paints the same hue in both themes, in every fork, for ever.\n` +
      `  It also passes every other gate — it is not a hex and not an arbitrary\n` +
      `  value — which is why this one has to see it.\n` +
      `\n` +
      `    text-amber-300   ->  text-warning-strong\n` +
      `    bg-emerald-500   ->  bg-success\n` +
      `    border-rose-400  ->  border-danger\n` +
      `\n` +
      `  If the colour genuinely has no semantic meaning, it still does not\n` +
      `  belong in a component: declare it in @theme and use the token.\n`,
  );
}

console.error(
  `\n${offences.length} use(s) of a raw colour scale outside the token layer.\n` +
    `\n` +
    `  The accent is a *semantic* token, and these reach past it:\n` +
    `\n` +
    `    bg-brand-500        ->  bg-primary\n` +
    `    hover:bg-brand-600  ->  hover:bg-primary-hover\n` +
    `    bg-brand-50         ->  bg-primary-subtle\n` +
    `    text-brand-500      ->  text-primary-strong   (readable as text in both themes)\n` +
    `    focus:border-brand-300, focus:ring-brand-500/10\n` +
    `                        ->  focus:border-ring, focus:ring-primary/10\n` +
    `\n` +
    `  A fork re-brands by replacing --color-brand-* in @theme. Anything that\n` +
    `  names the scale directly keeps the base's colour, and no gate but this\n` +
    `  one can see it: the values stay perfectly readable, they are simply the\n` +
    `  wrong hue. See .claude/skills/design-system/SKILL.md.\n`,
);
process.exit(1);
