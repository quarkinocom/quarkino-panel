#!/usr/bin/env node
/**
 * Fails on physical-direction utilities in components.
 *
 * The base is direction-agnostic (.claude/skills/a11y-rtl/SKILL.md). A physical
 * property does not error in a right-to-left layout — it silently produces a
 * mirrored-wrong screen, which nobody notices until a Persian-speaking operator
 * does. That makes it exactly the class of mistake a machine should catch.
 */
import { readFileSync } from "node:fs";
import { glob } from "node:fs/promises";

const RULES = [
  // The value shape is spelled out rather than left as "any word characters":
  // an inset takes a number, a fraction, auto/full/px, or a bracketed value.
  // Matching anything at all meant a message key called "right-click-here"
  // failed the build — a checker that cries wolf gets switched off.
  //
  // `left-1/2` paired with `-translate-x-1/2` is a centring idiom: symmetric,
  // correct in both directions, and broken by converting it. Allowed.
  {
    re: /(?<![\w-])((?:sm:|md:|lg:|xl:|2xl:|dark:|hover:|focus:|group-hover:|rtl:|ltr:)*)-?(?:left|right)-(?!1\/2\b)(?:auto|full|px|\d+(?:\.\d+)?(?:\/\d+)?|\[[^\]]+\]|\(--[\w-]+\))(?![\w-])/g,
    hint: "use start-* / end-*",
  },
  { re: /(?<![\w-])-?((?:sm:|md:|lg:|xl:|2xl:)*)[mp][lr]-[a-z0-9.]+/g, hint: "use ms/me/ps/pe-*" },
  { re: /(?<![\w-])text-(?:left|right)\b/g, hint: "use text-start / text-end" },
  { re: /(?<![\w-])rounded-[lr]-[a-z0-9]+/g, hint: "use rounded-s-* / rounded-e-*" },
  { re: /(?<![\w-])border-[lr]\b/g, hint: "use border-s / border-e" },
  { re: /(?<![\w-])(?:float|origin)-(?:left|right)\b/g, hint: "use the -start / -end form" },
];

const rootFlag = process.argv.indexOf("--root");
const root = rootFlag === -1 ? "src" : process.argv[rootFlag + 1];

const files = [];
// `{ts,tsx}`, not `.tsx`. A component is told to put its direction logic in a
// plain module beside it — `editor-direction.ts`, `button-group-join.ts` — so
// the file most likely to hold a `rounded-l-lg` was the one file this never
// opened. `check-z-index` and `check-brand-palette` already read both.
for await (const f of glob(`${root}/**/*.{ts,tsx}`)) files.push(f);

const offences = [];
for (const file of files) {
  const raw = readFileSync(file, "utf8");
  const lineAt = (i) => raw.slice(0, i).split("\n").length;
  // Blank out comments before scanning. Prose says things like "right-to-left"
  // and a checker that reads its own explanation is a checker nobody keeps.
  const source = raw
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "))
    .replace(/\/\/[^\n]*/g, (m) => " ".repeat(m.length));

  for (const { re, hint } of RULES) {
    for (const m of source.matchAll(re)) {
      // a directional transform is fine when it is already paired with an rtl: variant
      if (/(?:rtl|ltr):/.test(m[0])) continue;
      offences.push(`${file}:${lineAt(m.index)}  ${m[0]}   → ${hint}`);
    }
  }
}

if (offences.length) {
  console.error(`\n${offences.length} physical-direction utility/utilities found.\n`);
  offences.forEach((o) => console.error("  " + o));
  process.exit(1);
}
console.log(`logical properties clean across ${files.length} files.`);
