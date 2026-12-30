/**
 * One word for each thing, the one the backend's own Persian uses (its
 * `docs/persian-glossary.md`), so an operator meets the same word on every
 * screen. Only the words that are never right are refused here; the ones that
 * are right in another sense are left to a reader.
 */
import assert from "node:assert/strict";
import { test } from "node:test";

import en from "../../messages/en.json" with { type: "json" };
import fa from "../../messages/fa.json" with { type: "json" };

const NEVER: Readonly<Record<string, string>> = {
  گذرواژه: "رمز عبور",
  کوپن: "کد تخفیف",
  "بازگشت وجه": "بازپرداخت",
  اینستنس: "سامانه",
  "این نصب": "سامانه",
  آدرس: "نشانی",
  صورتحساب: "صورت‌حساب",
  کیف‌پول: "کیف پول",
  گفت‌وگو: "گفتگو",
  درون‌ریزی: "ورودی",
  برون‌بری: "خروجی",
  قانون‌نامه: "طرح تخفیف",
  پترن: "الگو",
  "یافت نشد": "پیدا نشد",
};

type Tree = { [key: string]: string | Tree };

function* sentences(words: Tree, beside: Tree, at = ""): Generator<[string, string, string]> {
  for (const [key, value] of Object.entries(words)) {
    const other = beside[key]!;
    if (typeof value === "string") yield [`${at}${key}`, value, String(other)];
    else yield* sentences(value, other as Tree, `${at}${key}.`);
  }
}
const every = [...sentences(fa as Tree, en as Tree)];

test("no sentence uses a word the glossary retired", () => {
  const found = every.flatMap(([key, text]) =>
    Object.entries(NEVER)
      .filter(([old]) => text.includes(old))
      .map(([old, word]) => `${key}: ${old} → ${word}`),
  );
  assert.deepEqual(found, []);
});

test("the instance is called سامانه", () => {
  // نمونه is a sample, and «برای نمونه» is "for example".
  const found = every.filter(
    ([, text, english]) => /\binstance\b/i.test(english) && /(?<!برای )نمونه/.test(text),
  );
  assert.deepEqual(
    found.map(([key]) => key),
    [],
  );
});
