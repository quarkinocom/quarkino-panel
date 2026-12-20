/**
 * What the message catalogues have to keep true.
 *
 * Two rules, both found by reading a rendered screen rather than by review.
 *
 * **A number in a message needs `, number`.** ICU treats a bare `{count}` as a
 * simple argument and substitutes it with `String(value)` — no `NumberFormat`,
 * so no locale digits. The Persian panel therefore rendered `صفحه‌ی 1 از 6`
 * and `3 موفق · 2 ناموفق` in Latin digits, beside a count from `formatNumber`
 * in Persian ones, in the same bar. `a11y-rtl` is explicit that digits are a
 * locale concern and never a per-call-site `.replace()`; this is the same rule
 * one level up, in the string itself.
 *
 * **Both locales carry the same placeholders.** A translation that drops a
 * variable renders the sentence with a hole in it, and one that invents a
 * variable throws at runtime for a value nobody passes.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { repoRoot } from "../support/files.ts";

type Messages = { [key: string]: string | Messages };

const load = (locale: string): Messages =>
  JSON.parse(readFileSync(resolve(repoRoot, `messages/${locale}.json`), "utf8")) as Messages;

const LOCALES = ["en", "fa"];

function flatten(messages: Messages, prefix = ""): Map<string, string> {
  const flat = new Map<string, string>();
  for (const [key, value] of Object.entries(messages)) {
    if (typeof value === "string") flat.set(prefix + key, value);
    else for (const [k, v] of flatten(value, `${prefix}${key}.`)) flat.set(k, v);
  }
  return flat;
}

const catalogues = new Map(LOCALES.map((locale) => [locale, flatten(load(locale))]));

/**
 * Placeholder names that **always** carry a number.
 *
 * Always, not usually, and the difference is the whole value of the list. Two
 * names have been removed from it for that reason:
 *
 * - `amount` and `value` — those call sites pass an already-formatted currency
 *   or percentage, which is `format.ts`' job and would be double-formatted.
 * - `size` — a dashboard widget's size is `S`, `M`, `L` or `XL`. It reads like
 *   a number and is a letter, and the rule reported it. A gate that fires on a
 *   name which is only *usually* numeric is a gate somebody switches off, and
 *   then the cases it was right about go with it.
 *
 * `max`, `min`, `days` and `row` joined it in an earlier issue, once they were made
 * always-numeric: the upload limits that passed a formatted byte string under
 * `{max}` say `{size}` now, and `Rating` passes its numbers rather than
 * strings it had formatted itself.
 */
const NUMERIC_NAMES = [
  "count",
  "total",
  "page",
  "pages",
  "shown",
  "n",
  "max",
  "min",
  "days",
  "row",
];

/** `{name}` — a simple argument, with no type and therefore no formatting. */
const BARE_PLACEHOLDER = /\{([a-zA-Z]+)\}/g;
/** Every argument name, typed or not, including inside a plural. */
const ANY_PLACEHOLDER = /\{\s*([a-zA-Z]+)\s*(?:,|\})/g;

test("both catalogues have the same keys", () => {
  const [en, fa] = LOCALES.map((locale) => [...catalogues.get(locale)!.keys()].sort());
  assert.deepEqual(fa, en);
});

test("a numeric placeholder declares itself a number", () => {
  const offences: string[] = [];
  for (const locale of LOCALES) {
    for (const [key, text] of catalogues.get(locale)!) {
      // An email address is a Latin identifier; its digits do not localise.
      if (key.endsWith("member-desc")) continue;
      for (const match of text.matchAll(BARE_PLACEHOLDER)) {
        if (NUMERIC_NAMES.includes(match[1])) {
          offences.push(`  messages/${locale}.json  ${key}  {${match[1]}} → {${match[1]}, number}`);
        }
      }
    }
  }
  assert.deepEqual(
    offences,
    [],
    `\nICU substitutes a bare {count} with String(value), so it renders Latin digits\nin a Persian panel. Say {count, number} — or {count, plural, ...} where the\nwording changes with it.\n\n${offences.join("\n")}\n`,
  );
});

test("a translation neither drops nor invents a placeholder", () => {
  const names = (text: string) =>
    [...new Set([...text.matchAll(ANY_PLACEHOLDER)].map((match) => match[1]))].sort();

  const offences: string[] = [];
  const en = catalogues.get("en")!;
  for (const locale of LOCALES.filter((l) => l !== "en")) {
    for (const [key, text] of catalogues.get(locale)!) {
      const source = en.get(key);
      if (source === undefined) continue;
      const expected = names(source);
      const actual = names(text);
      if (JSON.stringify(expected) !== JSON.stringify(actual)) {
        offences.push(`  ${locale}  ${key}  expected [${expected}] but has [${actual}]`);
      }
    }
  }
  assert.deepEqual(offences, []);
});

/**
 * How each argument in a message is typed: `number`, `plural`, `date`, …, or
 * `""` for a bare `{name}`. A name can appear more than once, so it is a set.
 */
function argumentTypes(text: string): Map<string, Set<string>> {
  const types = new Map<string, Set<string>>();
  for (const match of text.matchAll(/\{\s*([a-zA-Z]+)\s*(?:,\s*([a-zA-Z]+))?\s*[,}]/g)) {
    const [, name, type = ""] = match;
    if (!name) continue;
    const seen = types.get(name) ?? new Set<string>();
    seen.add(type);
    types.set(name, seen);
  }
  return types;
}

/** The types that put a number through `Intl.NumberFormat`. */
const FORMATS_A_NUMBER = new Set(["number", "plural", "selectordinal"]);

test("a number in one locale is a number in the other", () => {
  /**
   * The list above holds names that are *always* numbers, and it could not
   * see `{max}`, `{days}` or `{row}`: names that are usually, not always,
   * numbers. The Persian panel then drew «یک داشبورد 1 کارت می‌گیرد»,
   * «7 روز گذشته» and «حذف ردیف 2» in Latin digits.
   *
   * The pattern behind all three is a translation rather than a name. English
   * says `{max, plural, one {# card} other {# cards}}`. Persian has no plural
   * forms, so the translator wrote `{max}` — and the number formatting left
   * with the plural. So the rule compares the locales, and needs no list: if
   * one catalogue formats an argument as a number, every catalogue must.
   */
  const offences: string[] = [];
  const typed = new Map<string, Map<string, Set<string>>>();
  for (const locale of LOCALES) {
    for (const [key, text] of catalogues.get(locale)!) {
      for (const [name, types] of argumentTypes(text)) {
        if ([...types].some((type) => FORMATS_A_NUMBER.has(type))) {
          const byKey = typed.get(key) ?? new Map<string, Set<string>>();
          byKey.set(name, new Set([...(byKey.get(name) ?? []), locale]));
          typed.set(key, byKey);
        }
      }
    }
  }
  for (const [key, names] of typed) {
    for (const [name] of names) {
      for (const locale of LOCALES) {
        const types = argumentTypes(catalogues.get(locale)!.get(key) ?? "").get(name);
        if (types && ![...types].some((type) => FORMATS_A_NUMBER.has(type))) {
          offences.push(`  messages/${locale}.json  ${key}  {${name}} → {${name}, number}`);
        }
      }
    }
  }
  assert.deepEqual(
    offences,
    [],
    `\nAnother locale formats these as numbers, so this one must too — a bare\n{name} renders String(value), which is Latin digits under fa.\n\n${offences.join("\n")}\n`,
  );
});

test("the rule has messages to run against", () => {
  // A catalogue that failed to parse would pass every test above in silence.
  assert.ok(catalogues.get("en")!.size > 200, `only ${catalogues.get("en")!.size} keys found`);
});
