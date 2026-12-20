#!/usr/bin/env node
/**
 * The stylesheet, read as CSS.
 *
 * `globals.css` was the one file nothing read as a stylesheet. `check-radius`
 * opens it for corners and `check-z-index` for layers; nothing asked whether
 * its declarations are *CSS* — and it has cost this repository three times:
 * `--text-theme-lg` was read and never declared, so a whole `font-size` was
 * invalid and dropped; `--font-*: initial` wiped `font-mono`; and `!important`
 * in it outranked what a component handed a library.
 *
 * Five rules, each measured on the tree before it was kept, and each reporting
 * nothing there — a gate that cries wolf gets switched off:
 *
 * | rule | what it catches |
 * |---|---|
 * | unknown property | a typo the browser drops without a word |
 * | invalid value | a value its property's grammar refuses, which the browser also drops |
 * | duplicate selector | the same selector twice in one scope, where the second silently wins |
 * | `!important` without a reason | an override with no comment on it, its rule or its block |
 * | `var()` to nothing | a custom property no stylesheet, no Tailwind default and no component declares |
 *
 * Validation is `css-tree`'s lexer — the CSS grammar as data, the way
 * `calendar.ts` asks `Intl` rather than carrying a table. Not stylelint: that is
 * a framework, a config and a plugin ecosystem for five rules, and the lexer
 * does the part that is hard.
 *
 * **The declared set is derived, never listed.** A property counts as declared
 * if any stylesheet here declares it, if Tailwind's own `theme.css` does (the
 * defaults the build emits), or if the application writes it by name — an
 * inline style, `setProperty`, an arbitrary property in a class. `--radix-*`
 * and `--tw-*` are set at runtime by the two libraries that own them.
 *
 *   node scripts/check-css.mjs [--root dir]
 */
import { readFileSync } from "node:fs";
import { glob } from "node:fs/promises";
import { resolve } from "node:path";
import postcss from "postcss";
import * as csstree from "css-tree";

const rootFlag = process.argv.indexOf("--root");
const root = rootFlag === -1 ? "src" : process.argv[rootFlag + 1];
const repo = resolve(import.meta.dirname, "..");

/**
 * Values the lexer cannot judge, so it is not asked to. `var()` and `env()`
 * resolve at runtime; `--spacing()`, `--alpha()` and `theme()` are Tailwind's
 * and gone by build time; and `css-tree` 2.3's grammar predates `min()`,
 * `max()` and `clamp()` nested as another function's argument — measured, it
 * refused `minmax(min(12rem, 100%), 1fr)`, which every browser here accepts.
 */
const UNJUDGED = /var\(|env\(|--[\w-]+\(|theme\(|\b(?:min|max|clamp)\(/;

/** Set at runtime by the libraries that own them. */
const RUNTIME_PREFIXES = ["--radix-", "--tw-"];

const stylesheets = [];
for await (const file of glob(`${root}/**/*.css`)) stylesheets.push(file);
const scripts = [];
for await (const file of glob(`${root}/**/*.{ts,tsx}`)) scripts.push(file);

const parsed = stylesheets.map((file) => ({
  file,
  tree: postcss.parse(readFileSync(file, "utf8"), { from: file }),
}));

// Every custom property something declares.
const declared = new Set();
const collect = (tree) =>
  tree.walkDecls((decl) => {
    // A block body, not `startsWith(…) && add(…)`: a walker that receives
    // `false` stops walking, and that shape stopped this one at the first
    // ordinary property.
    if (decl.prop.startsWith("--")) declared.add(decl.prop);
  });
collect(postcss.parse(readFileSync(resolve(repo, "node_modules/tailwindcss/theme.css"), "utf8")));
for (const { tree } of parsed) collect(tree);
for (const file of scripts) {
  // A name in quotes, a template, or an arbitrary property `[--name:…]`.
  for (const match of readFileSync(file, "utf8").matchAll(/["'`[](--[\w-]+)["'`:\]]/g)) {
    declared.add(match[1]);
  }
}

const offences = [];
const at = (file, node) => `${file}:${node.source?.start?.line ?? "?"}`;

const overrides = (rule) => rule.some((child) => child.type === "decl" && child.important);

/**
 * A comment before this declaration, its rule, or any block around it — where
 * "before" steps back over a run of sibling rules **that override too**,
 * because one comment heading eight overrides that answer one question is one
 * reason, not eight missing ones. Only overrides: stepping back over any rule
 * let the first comment in a file excuse every `!important` below it.
 */
function hasReason(decl) {
  for (let node = decl; node && node.type !== "root"; node = node.parent) {
    let before = node.prev();
    while (node.type === "rule" && before?.type === "rule" && overrides(before)) {
      before = before.prev();
    }
    if (before?.type === "comment") return true;
  }
  return false;
}

for (const { file, tree } of parsed) {
  tree.walkDecls((decl) => {
    const { prop, value } = decl;

    for (const match of value.matchAll(/var\(\s*(--[\w-]+)/g)) {
      const name = match[1];
      if (!declared.has(name) && !RUNTIME_PREFIXES.some((prefix) => name.startsWith(prefix))) {
        offences.push(`${at(file, decl)}  var(${name}) — declared by nothing`);
      }
    }

    if (decl.important && !hasReason(decl)) {
      offences.push(`${at(file, decl)}  ${prop} !important — say why in a comment`);
    }

    if (prop.startsWith("--")) return;
    if (!csstree.lexer.getProperty(prop)) {
      offences.push(`${at(file, decl)}  ${prop} — not a CSS property`);
      return;
    }
    if (UNJUDGED.test(value)) return;
    let ast;
    try {
      ast = csstree.parse(value, { context: "value" });
    } catch {
      offences.push(`${at(file, decl)}  ${prop}: ${value} — does not parse`);
      return;
    }
    const match = csstree.lexer.matchProperty(prop, ast);
    if (match.error) offences.push(`${at(file, decl)}  ${prop}: ${value} — not a valid value`);
  });

  // `walk` visits descendants only, so the root is checked by hand — without
  // it, the one scope most rules live in was never compared.
  const scopes = [tree];
  tree.walk((node) => {
    if (node.nodes) scopes.push(node);
  });
  for (const node of scopes) {
    const seen = new Map();
    for (const child of node.nodes) {
      if (child.type !== "rule") continue;
      const first = seen.get(child.selector);
      if (first) {
        offences.push(
          `${at(file, child)}  ${child.selector.replace(/\s+/g, " ")} — the same selector as line ${first}, in the same scope`,
        );
      } else seen.set(child.selector, child.source?.start?.line);
    }
  }
}

if (offences.length) {
  console.error(
    `\nThe stylesheet has ${offences.length} problem(s) a browser would not report:\n` +
      offences.map((offence) => `  ${offence}`).join("\n"),
  );
  process.exit(1);
}
console.log(
  `stylesheets clean: ${stylesheets.length} file(s), ${declared.size} custom properties declared across the tree.`,
);
