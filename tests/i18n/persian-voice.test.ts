/**
 * The Persian voice, held.
 *
 * `i18n`'s *Persian voice* section is the decision: one register (the polite
 * plural a person is addressed in, never the familiar one), the Academy's
 * orthography, and a short list of tells. This is what keeps that decision
 * after the issue that made it is closed. It is `ICON_HALO`'s bargain: decide
 * once, then make the decision cheap to keep.
 *
 * Every rule here is a pattern that cannot be right in this panel's copy, not
 * a style preference a reviewer could argue either way. Word choice beyond that
 * (the glossary) is the skill's to state and a reviewer's to hold. A lexical
 * gate that tried would report correct sentences, and a gate that cries wolf
 * gets switched off.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { repoRoot } from "../support/files.ts";

type Messages = { [key: string]: string | Messages };

function strings(messages: Messages, prefix = ""): [string, string][] {
  return Object.entries(messages).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return typeof value === "string" ? [[path, value]] : strings(value, path);
  });
}

const fa = strings(JSON.parse(readFileSync(`${repoRoot}/messages/fa.json`, "utf8")) as Messages);
const globalError = JSON.parse(readFileSync(`${repoRoot}/messages/global-error.json`, "utf8")) as {
  fa: Messages;
};
const COPY: [string, string][] = [...fa, ...strings(globalError.fa, "global-error.fa")];

if (fa.length < 500) {
  throw new Error(`messages/fa.json read as ${fa.length} strings. This check is reading nothing.`);
}

/** A whole word: not joined to a Persian letter or a ZWNJ on either side. */
const word = (alternatives: string[]) =>
  new RegExp(
    `(?<![\\u0600-\\u06FF\\u200c])(?:${alternatives.join("|")})(?![\\u0600-\\u06FF\\u200c])`,
    "u",
  );

/**
 * The rules. Each says what is wrong, what is right, and why it is not a
 * matter of taste.
 */
const RULES: { name: string; pattern: RegExp; instead: string }[] = [
  {
    name: "a familiar imperative",
    // The second-person-singular forms an interface is most likely to reach
    // for. The panel addresses an operator in the polite plural.
    pattern: word([
      "کن",
      "نکن",
      "بکن",
      "برو",
      "بده",
      "بزن",
      "بگیر",
      "ببین",
      "بخوان",
      "بنویس",
      "بساز",
      "بفرست",
      "بیا",
      "بمان",
      "بگذار",
      "بردار",
      "بگو",
      "ببند",
      "باش",
      "بیاور",
    ]),
    instead:
      "a button is an action noun (ذخیره، حذف، تلاش دوباره), and an instruction in a sentence is the polite plural (…کنید)",
  },
  {
    name: "the ezafe after a silent heh written «ه‌ی»",
    pattern: new RegExp("\\u0647\\u200c\\u06cc(?![\\u0600-\\u06FF])", "u"),
    instead: "«هٔ», which is the form the Academy's دستور خط prescribes: صفحهٔ بعد, همهٔ رکوردها",
  },
  {
    name: "an Arabic yeh or kaf",
    pattern: new RegExp("[\\u064A\\u0643\\u0649]", "u"),
    instead: "the Persian letters ی (U+06CC) and ک (U+06A9); the Arabic ones break search and sort",
  },
  {
    // Persian digits in prose are right ("سرتیتر ۱", "۹+"): a value goes
    // through a typed ICU argument, and a figure that is part of a
    // sentence is written in the reader's digits. The Arabic-Indic set is
    // never right, because its ٤ ٥ ٦ are different glyphs from ۴ ۵ ۶.
    name: "an Arabic-Indic digit",
    pattern: new RegExp("[\\u0660-\\u0669]", "u"),
    instead: "the Persian digits ۰–۹ (U+06F0–U+06F9)",
  },
  {
    name: "Latin punctuation beside a Persian letter",
    pattern: new RegExp("[\\u0600-\\u06FF][,;?]|[,;?]\\s*[\\u0600-\\u06FF]", "u"),
    instead: "، ؛ ؟. A Latin run keeps its own punctuation",
  },
  {
    name: "a detached «می» or «نمی»",
    pattern: new RegExp("(?<![\\u0600-\\u06FF\\u200c])\\u0646?\\u0645\\u06cc ", "u"),
    instead: "a zero-width non-joiner: می‌شود, نمی‌توان",
  },
  {
    name: "a hamza-less spelling the Academy corrects",
    pattern: word(["جستجو", "تایید", "لطفا", "تاثیر", "تاخیر", "مساله"]),
    instead: "جست‌وجو، تأیید، لطفاً، تأثیر، تأخیر، مسئله",
  },
  {
    name: "a bureaucratic tell",
    pattern: word(["می‌باشد", "می‌باشند", "در راستای", "اقدام به", "نمایید", "بفرمایید"]),
    instead: "the plain verb: است، هستند، برای، …کنید",
  },
  {
    name: "an exclamation mark",
    pattern: /!/u,
    instead: "a full stop. An error is not louder for it, and a success does not need it",
  },
];

test("the Persian copy keeps one register and the Academy's orthography", () => {
  const offences: string[] = [];

  for (const [path, value] of COPY) {
    for (const rule of RULES) {
      const match = value.match(rule.pattern);
      if (!match) continue;
      offences.push(`  ${path}: ${rule.name} («${match[0]}») — use ${rule.instead}`);
    }
  }

  assert.deepEqual(
    offences,
    [],
    `\nThe Persian voice is in .claude/skills/i18n/SKILL.md.\n\n${offences.join("\n")}\n`,
  );
});

test("each rule still reaches what it forbids", () => {
  const cases: [string, string][] = [
    ["a familiar imperative", "پیش‌فرض کن"],
    ["the ezafe after a silent heh written «ه‌ی»", "صفحه‌ی بعد"],
    ["an Arabic yeh or kaf", "كاربر"],
    ["an Arabic-Indic digit", "صفحهٔ ٤"],
    ["Latin punctuation beside a Persian letter", "ادامه دهید?"],
    ["a detached «می» or «نمی»", "ذخیره می شود"],
    ["a hamza-less spelling the Academy corrects", "تایید"],
    ["a bureaucratic tell", "این فیلد الزامی می‌باشد"],
    ["an exclamation mark", "خطا!"],
  ];
  for (const [name, sample] of cases) {
    const rule = RULES.find((candidate) => candidate.name === name);
    assert.ok(rule, `no rule named ${name}`);
    assert.match(sample, rule.pattern, `${name} no longer reaches «${sample}»`);
  }
  // And the words it must leave alone: a familiar form inside a longer word, a
  // «جهت» that means a direction, the polite plural itself.
  for (const fine of [
    "کنید",
    "برگردید",
    "سرتیتر ۱",
    "کلیدهای جهت‌نما",
    "کنترل",
    "بدهید",
    "صفحهٔ بعد",
  ]) {
    for (const rule of RULES) {
      assert.doesNotMatch(fine, rule.pattern, `${rule.name} reports «${fine}»`);
    }
  }
});
