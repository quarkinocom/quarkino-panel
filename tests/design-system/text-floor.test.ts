/**
 * No text the panel draws is under 12px, at any density.
 *
 * The owner's number: `--app-text-floor` is `0.75rem`, and every size token in
 * `@theme` is `max()` of it and its scaled self. The shipped density put two
 * steps under it — `xs` at 10.2px and `theme-sm` at 11.9px — and a fork that
 * turns the density further down would have put more there. So this resolves
 * every token at the density the panel ships, and at densities it does not,
 * rather than checking the spelling of one declaration.
 *
 * A line-height is held too: a floored size inside an unfloored line is text
 * taller than the line that holds it.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { repoRoot } from "../support/files.ts";

// Comments blanked first: the file's prose quotes declarations, and
// `--app-type-density: 1` inside a sentence is not the density.
const css = readFileSync(`${repoRoot}/src/app/globals.css`, "utf8").replace(
  /\/\*[\s\S]*?\*\//g,
  "",
);

/** Every `--name: value;` in the stylesheet, first declaration wins. */
const declared = new Map<string, string>();
for (const [, name, value] of css.matchAll(/(--[a-z0-9-]+):\s*([^;{}]+);/g)) {
  if (name !== undefined && value !== undefined && !declared.has(name)) {
    declared.set(name, value.trim());
  }
}

/**
 * A value in rem, with `var()` substituted, `calc()` and `max()` evaluated.
 * Only what the type scale is written in — anything else throws, so a token
 * spelled some new way fails here rather than resolving to nonsense.
 */
function rem(value: string, overrides: Record<string, string>): number {
  let expression = value;
  for (let depth = 0; depth < 8 && expression.includes("var("); depth++) {
    expression = expression.replace(/var\((--[a-z0-9-]+)\)/g, (_, name: string) => {
      const next = overrides[name] ?? declared.get(name);
      if (next === undefined) throw new Error(`${name} is declared nowhere`);
      return `(${next})`;
    });
  }
  const arithmetic = expression
    .replace(/\bcalc\(/g, "(")
    .replace(/\bmax\(/g, "Math.max(")
    .replace(/(\d*\.?\d+)rem\b/g, "$1");
  if (!/^[\d.\s()*+,/-]*(Math\.max[\d.\s()*+,/-]*)*$/.test(arithmetic)) {
    throw new Error(`cannot resolve ${value} (as ${arithmetic})`);
  }
  return Number(new Function(`return ${arithmetic}`)());
}

const tokens = [...declared.keys()].filter(
  (name) => /^--text-[a-z0-9-]+$/.test(name) && !name.endsWith("--line-height"),
);

test("the floor is the owner's 12px, in rem", () => {
  assert.equal(declared.get("--app-text-floor"), "0.75rem");
});

test("the type scale is read in full", () => {
  // Fourteen steps today. Fewer means the pattern stopped reaching them.
  assert.ok(tokens.length >= 14, `found only ${tokens.join(", ")}`);
});

for (const density of [undefined, "1", "0.85", "0.6", "0.4"]) {
  const label = density === undefined ? "the shipped density" : `density ${density}`;
  const overrides: Record<string, string> =
    density === undefined ? {} : { "--app-type-density": density };

  test(`at ${label}, no text token resolves under 0.75rem`, () => {
    const under = tokens
      .map((name) => [name, rem(declared.get(name)!, overrides)] as const)
      .filter(([, size]) => size < 0.75 - 1e-9)
      .map(([name, size]) => `${name} = ${size.toFixed(4)}rem`);
    assert.deepEqual(under, []);
  });

  test(`at ${label}, no line is shorter than the text it holds`, () => {
    const short = tokens
      .filter((name) => declared.has(`${name}--line-height`))
      .map((name) => ({
        name,
        size: rem(declared.get(name)!, overrides),
        line: rem(declared.get(`${name}--line-height`)!, overrides),
      }))
      .filter(({ size, line }) => line < size * 1.2 - 1e-9)
      .map(({ name, size, line }) => `${name}: ${size}rem in a ${line}rem line`);
    assert.deepEqual(short, []);
  });
}

test("at 0.85 the floor is what lifts xs, and nothing above it moves", () => {
  // The two steps that were under 12px land on it; the rest are their scaled
  // selves, so the floor changed two sizes and no others.
  const at = (name: string) => rem(declared.get(name)!, { "--app-type-density": "0.85" });
  assert.equal(at("--text-theme-xs"), 0.75);
  assert.equal(at("--text-xs"), 0.75);
  assert.ok(Math.abs(at("--text-theme-lg") - 1.125 * 0.85) < 1e-9);
});
