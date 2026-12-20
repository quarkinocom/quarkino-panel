import assert from "node:assert/strict";
import { test } from "node:test";

import {
  foldWithOrigins,
  matchRange,
  matchScore,
  matches,
  normaliseForSearch,
} from "../../src/lib/search/normalise.ts";

test("Arabic and Persian spellings of the same word match", () => {
  // The four ways the same Persian word arrives. An operator typing any of
  // them is not making a mistake, and a search that returns nothing reads as
  // broken rather than as a spelling difference.
  assert.ok(matches("کاربران", "كاربران")); // Arabic kaf typed
  assert.ok(matches("مشتری", "مشتري")); // Arabic yeh typed
  assert.ok(matches("می‌رود", "میرود")); // stored with a ZWNJ, typed without
  assert.ok(matches("میرود", "می‌رود")); // and the other way round
});

test("diacritics on a stored value do not hide it", () => {
  assert.ok(matches("مُحَمَّد", "محمد"));
});

test("Latin folds too, so an accent is not a wall", () => {
  assert.ok(matches("Ünal", "unal"));
  assert.ok(matches("São Paulo", "sao"));
});

test("normalising twice changes nothing", () => {
  const once = normaliseForSearch("مُحَمَّدِ ي كريم");
  assert.equal(normaliseForSearch(once), once);
});

test("an unrelated term still does not match", () => {
  // The fold is not a fuzzy match. Widening it until everything matches is the
  // failure mode on the other side.
  assert.equal(matches("کاربران", "سفارش"), false);
  assert.equal(matches("Dashboard", "zzz"), false);
});

test("typing the whole name puts that thing first", () => {
  // Exact beats prefix beats substring — three tiers, nothing cleverer. A
  // scorer that ranks by term frequency puts an unrelated row on top because
  // it shared three letters, and the operator stops trusting the first result.
  assert.ok(matchScore("Users", "users") > matchScore("Users and roles", "users"));
  assert.ok(matchScore("Users and roles", "users") > matchScore("Active users", "users"));
  assert.equal(matchScore("Settings", "users"), 0);
});

test("an empty term matches everything, so an unfiltered palette is not empty", () => {
  assert.ok(matches("anything", ""));
  assert.equal(matchScore("anything", "   "), 1);
});

/**
 * A Persian keyboard types `۱۴۰۵`, some keyboards `١٤٠٥`, and the record
 * holds `1405` — in either direction, all three are one search.
 */
const DIGIT_ROWS: { haystack: string; needle: string }[] = [
  { haystack: "سفارش 1405", needle: "۱۴۰۵" },
  { haystack: "سفارش ۱۴۰۵", needle: "1405" },
  { haystack: "سفارش 1405", needle: "١٤٠٥" },
  { haystack: "سفارش ١٤٠٥", needle: "۱۴۰۵" },
  { haystack: "Invoice #24011", needle: "۲۴۰۱۱" },
  { haystack: "۰۹۱۲ ۳۴۵ ۶۷۸۹", needle: "0912 345" },
];

test("the three digit sets are one digit set", () => {
  assert.equal(normaliseForSearch("۱۴۰۵"), "1405");
  assert.equal(normaliseForSearch("١٤٠٥"), "1405");
  assert.equal(normaliseForSearch("1405"), "1405");
  for (const { haystack, needle } of DIGIT_ROWS) {
    assert.ok(matches(haystack, needle), `${haystack} ∌ ${needle}`);
  }
});

test("folded digits rank like any other text", () => {
  assert.equal(matchScore("1405", "۱۴۰۵"), 3);
  assert.equal(matchScore("1405 سفارش", "۱۴۰"), 2);
  assert.equal(matchScore("سفارش 1405", "۴۰۵"), 1);
  assert.equal(matchScore("سفارش 1405", "۱۴۰۶"), 0);
});

test("the fold keeps where each character came from, and agrees with normaliseForSearch", () => {
  for (const sample of [
    "  مي‌رود   به   خانه ",
    "كتاب‌ها",
    "Ünal Öztürk",
    "سال ۱۴۰۵ و ١٤٠٥",
    "مُحَمَّد",
    "",
  ]) {
    const { folded, origin } = foldWithOrigins(sample);
    assert.equal(folded, normaliseForSearch(sample), `«${sample}» folds differently`);
    assert.equal(origin.length, folded.length);
  }
});

test("a match is marked in the original text, across a ZWNJ, a diacritic and a digit set", () => {
  const range = (haystack: string, needle: string) => {
    const at = matchRange(haystack, needle);
    return at && haystack.slice(...at);
  };
  // Typed with an Arabic yeh; the record has the Persian one and a ZWNJ.
  assert.equal(range("کتاب‌های من", "هاي"), "های");
  assert.equal(range("می‌رود", "میر"), "می‌ر");
  // The shadda after the last matched letter goes with it.
  assert.equal(range("مُحَمَّد رضا", "محم"), "مُحَمَّ");
  assert.equal(range("سفارش ۱۴۰۵", "1405"), "۱۴۰۵");
  assert.equal(range("Ünal", "un"), "Ün");
  assert.equal(range("کتاب", "قلم"), null);
  assert.equal(range("کتاب", "  "), null);
});
