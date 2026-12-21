/**
 * The six types the design asks for, at the boundary where they meet a server:
 * what they parse, what they call empty, and what they refuse.
 */
import test from "node:test";
import assert from "node:assert/strict";

import {
  validateColor,
  validateKeyValue,
  validateRange,
  validateSlug,
} from "../../src/components/fields/validators.ts";
import { isColor, normaliseColor, pickerColor } from "../../src/lib/forms/color.ts";
import { fromPairs, hasDuplicateKeys, toPairs } from "../../src/lib/forms/key-value.ts";
import { isRangeReversed, toRange } from "../../src/lib/forms/range.ts";
import { missingTranslations, toTranslations } from "../../src/lib/forms/translations.ts";

/* ---- Colour ------------------------------------------------------------ */

test("a colour has one spelling: # and six upper-case digits", () => {
  assert.equal(normaliseColor("#4f46e5"), "#4F46E5");
  assert.equal(normaliseColor("4F46E5"), "#4F46E5");
  assert.equal(normaliseColor("  #4af "), "#44AAFF");
  assert.equal(normaliseColor("#4F46E5FF"), null);
  assert.equal(normaliseColor("#4F46"), null);
  assert.equal(normaliseColor("blue"), null);
  assert.equal(normaliseColor(""), null);
  assert.equal(isColor("#abc"), true);
});

test("a native picker is always handed lower-case six digits, even for nothing", () => {
  assert.equal(pickerColor("#4AF"), "#44aaff");
  assert.match(pickerColor(""), /^#[0-9a-f]{6}$/);
  assert.match(pickerColor("nonsense"), /^#[0-9a-f]{6}$/);
});

test("a colour rule is a key, not a message", () => {
  assert.equal(validateColor("#4F46E5"), null);
  assert.deepEqual(validateColor("#4F46"), { key: "invalid-color" });
});

/* ---- Slug -------------------------------------------------------------- */

test("a slug rule is a key too", () => {
  assert.equal(validateSlug("spring-sale"), null);
  assert.deepEqual(validateSlug("Spring Sale"), { key: "invalid-slug" });
});

/* ---- Pairs -------------------------------------------------------------- */

test("pairs are read from an object or a list, and nothing else", () => {
  assert.deepEqual(toPairs({ a: "1", b: 2, c: null }), [
    { key: "a", value: "1" },
    { key: "b", value: "2" },
    { key: "c", value: "" },
  ]);
  assert.deepEqual(toPairs([{ key: "a", value: "1" }, { key: 3 }, null, "x"]), [
    { key: "a", value: "1" },
  ]);
  assert.deepEqual(toPairs("nope"), []);
  assert.deepEqual(toPairs(null), []);
});

test("an object is made from the pairs, skipping rows with no key", () => {
  assert.deepEqual(
    fromPairs([
      { key: " a ", value: "1" },
      { key: "", value: "dropped" },
      { key: "b", value: "2" },
    ]),
    { a: "1", b: "2" },
  );
});

test("two rows under one key are reported, a blank key is not", () => {
  assert.equal(
    hasDuplicateKeys([
      { key: "a", value: "" },
      { key: " a", value: "" },
    ]),
    true,
  );
  assert.equal(
    hasDuplicateKeys([
      { key: "", value: "" },
      { key: "", value: "" },
    ]),
    false,
  );
  assert.equal(
    hasDuplicateKeys([
      { key: "a", value: "" },
      { key: "A", value: "" },
    ]),
    false,
  );
  assert.deepEqual(
    validateKeyValue([
      { key: "a", value: "" },
      { key: "a", value: "" },
    ]),
    {
      key: "duplicate-keys",
    },
  );
  assert.equal(validateKeyValue([{ key: "a", value: "" }]), null);
});

/* ---- Translations ------------------------------------------------------- */

test("translations are the strings of an object, and nothing else", () => {
  assert.deepEqual(toTranslations({ en: "a", fa: "ب", n: 3, nested: {} }), { en: "a", fa: "ب" });
  assert.deepEqual(toTranslations(["a"]), {});
  assert.deepEqual(toTranslations(null), {});
});

test("a language is missing when it is blank, in the order asked", () => {
  assert.deepEqual(missingTranslations({ en: "a", fa: "  " }, ["fa", "en", "de"]), ["fa", "de"]);
});

/* ---- Range -------------------------------------------------------------- */

test("a range is read from an object or a pair, and an open end is null, not zero", () => {
  assert.deepEqual(toRange({ from: 1, to: "5" }), { from: 1, to: 5 });
  assert.deepEqual(toRange({ min: 0, max: null }), { from: 0, to: null });
  assert.deepEqual(toRange([2, 9]), { from: 2, to: 9 });
  assert.deepEqual(toRange({ from: "", to: "x" }), { from: null, to: null });
  assert.deepEqual(toRange(undefined), { from: null, to: null });
});

test("only a start past the end is reversed; equal ends and open ends are not", () => {
  assert.equal(isRangeReversed({ from: 9, to: 2 }), true);
  assert.equal(isRangeReversed({ from: 2, to: 2 }), false);
  assert.equal(isRangeReversed({ from: 9, to: null }), false);
  assert.equal(isRangeReversed({ from: null, to: 2 }), false);
  assert.deepEqual(validateRange({ from: 9, to: 2 }), { key: "range-order" });
  assert.equal(validateRange({ from: 0, to: 0 }), null);
});
