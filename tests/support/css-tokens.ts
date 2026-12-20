/**
 * Resolving the token layer without a browser.
 *
 * The semantic tier is three hops deep on purpose — `bg-surface` reads
 * `--color-surface`, which reads `--app-surface`, which reads a palette step —
 * and that indirection is exactly what makes a change to it hard to see in a
 * diff. Reading `globals.css` and following the chain is what turns a palette
 * change back into something reviewable.
 *
 * This is a parser for the shape this repo's stylesheet actually has, not a
 * CSS engine. It knows about `@theme`, `:root` and `.dark` because those are
 * the three blocks the design system defines, and it fails loudly rather than
 * guessing when it meets something else.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { repoRoot } from "./files.ts";

export type Theme = "light" | "dark";

/** A colour with the alpha kept separate, because contrast needs to composite. */
export interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

const STYLESHEET = resolve(repoRoot, "src/app/globals.css");

/**
 * Pull the declarations out of one top-level block.
 *
 * Nested rules inside the block (`&::-webkit-scrollbar { … }`) are skipped by
 * tracking depth, so a declaration inside a nested selector cannot be mistaken
 * for one on the block itself.
 */
function declarationsIn(css: string, selector: string): Map<string, string> {
  const start = css.indexOf(selector);
  if (start === -1) throw new Error(`globals.css has no ${selector} block.`);

  let depth = 0;
  let body = "";
  for (let i = css.indexOf("{", start); i < css.length; i++) {
    const char = css[i];
    if (char === "{") {
      depth++;
      if (depth === 1) continue;
    }
    if (char === "}") {
      depth--;
      if (depth === 0) break;
    }
    body += char;
  }

  const declarations = new Map<string, string>();
  let nesting = 0;
  for (const line of body.split("\n")) {
    const stripped = line.replace(/\/\*.*?\*\//g, "");
    nesting += (stripped.match(/{/g) ?? []).length - (stripped.match(/}/g) ?? []).length;
    if (nesting > 0) continue;
    const match = /^\s*(--[\w-]+)\s*:\s*([^;]+);/.exec(stripped);
    if (match) declarations.set(match[1], match[2].trim());
  }
  return declarations;
}

/** Every custom property in force under one theme, in cascade order. */
export function declarationsFor(theme: Theme): Map<string, string> {
  const css = readFileSync(STYLESHEET, "utf8");
  const merged = new Map([
    ...declarationsIn(css, "@theme static"),
    ...declarationsIn(css, "\n:root {"),
  ]);
  if (theme === "dark") {
    // Inside `@media not print` since then: dark is a screen theme.
    // `declarationsIn` opens at the first brace after the match, so the match
    // starts inside the wrapper, at `.dark` itself.
    const opening = "@media not print {";
    const wrapper = css.indexOf(`${opening}\n  .dark {`);
    if (wrapper === -1) throw new Error("globals.css has no screen-only .dark block.");
    for (const [name, value] of declarationsIn(css.slice(wrapper + opening.length), ".dark {"))
      merged.set(name, value);
  }
  return merged;
}

/** Follow `var()` indirections until a literal value is left. */
export function resolveValue(
  name: string,
  declarations: Map<string, string>,
  seen = new Set<string>(),
): string {
  if (seen.has(name)) throw new Error(`${name} resolves in a circle.`);
  seen.add(name);

  const value = declarations.get(name);
  if (value === undefined) throw new Error(`${name} is declared nowhere.`);

  const indirection = /^var\((--[\w-]+)\)$/.exec(value.trim());
  return indirection ? resolveValue(indirection[1], declarations, seen) : value.trim();
}

/**
 * The semantic tier, discovered rather than listed.
 *
 * A hand-kept list would silently stop covering a token the day someone adds
 * one — which is the same failure as a component that has no catalogue entry.
 */
export function semanticTokenNames(): string[] {
  const css = readFileSync(STYLESHEET, "utf8");
  const theme = declarationsIn(css, "@theme static");
  return [...theme]
    .filter(([name, value]) => name.startsWith("--color-") && /^var\(--app-/.test(value))
    .map(([name]) => name);
}

/* ---- Colour maths ------------------------------------------------------ */

export function parseColour(value: string): Rgba {
  const hex = /^#([0-9a-fA-F]{3,8})$/.exec(value.trim());
  if (hex) {
    const digits = hex[1];
    const expand = (part: string) => parseInt(part.length === 1 ? part + part : part, 16);
    const step = digits.length <= 4 ? 1 : 2;
    const at = (index: number) => expand(digits.slice(index * step, index * step + step));
    const alpha = digits.length === 4 || digits.length === 8 ? at(3) / 255 : 1;
    return { r: at(0), g: at(1), b: at(2), a: alpha };
  }

  const rgb = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)\s*(?:[/,]\s*([\d.%]+))?\s*\)$/.exec(
    value.trim(),
  );
  if (rgb) {
    const alpha =
      rgb[4] === undefined
        ? 1
        : rgb[4].endsWith("%")
          ? Number.parseFloat(rgb[4]) / 100
          : Number.parseFloat(rgb[4]);
    return { r: +rgb[1], g: +rgb[2], b: +rgb[3], a: alpha };
  }

  throw new Error(`cannot read "${value}" as a colour.`);
}

/** Paint a translucent colour onto an opaque one, the way a browser would. */
export function composite(over: Rgba, under: Rgba): Rgba {
  const mix = (a: number, b: number) => Math.round(a * over.a + b * (1 - over.a));
  return { r: mix(over.r, under.r), g: mix(over.g, under.g), b: mix(over.b, under.b), a: 1 };
}

function relativeLuminance({ r, g, b }: Rgba): number {
  const channel = (value: number) => {
    const scaled = value / 255;
    return scaled <= 0.03928 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** WCAG 2.1 contrast ratio, rounded the way the skill's table records it. */
export function contrastRatio(foreground: Rgba, background: Rgba): number {
  const front = relativeLuminance(composite(foreground, background));
  const back = relativeLuminance(background);
  const [light, dark] = front > back ? [front, back] : [back, front];
  return Math.round(((light + 0.05) / (dark + 0.05)) * 10) / 10;
}
