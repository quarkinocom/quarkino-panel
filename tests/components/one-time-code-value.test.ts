/**
 * `OneTimeCodeInput`'s value rules.
 *
 * `.test.ts`, so no DOM: none of this needs one, and the paste rule in
 * particular is the half a rendered component cannot be asked about — the
 * failure is a field that quietly filled itself with the *wrong* code, which
 * is correct in every screenshot ever taken of it.
 *
 * The cases that matter are the ones the source blocks and the package get
 * wrong: block 45 sets no filter at all, so a code field accepts a space and
 * an emoji; `input-otp`'s own `REGEXP_ONLY_DIGITS` is `^\d+$`, and `\d` in
 * JavaScript is ASCII, so a Persian keypad types into it and nothing appears.
 */
import assert from "node:assert/strict";
import test from "node:test";

import {
  acceptCodeCharacter,
  codeInputMode,
  extractCode,
  isCodeComplete,
  normalizeCode,
} from "@/components/ui/one-time-code-value";

test("a digit mode takes digits and nothing else", () => {
  assert.equal(acceptCodeCharacter("7", "digits"), "7");
  assert.equal(acceptCodeCharacter("A", "digits"), null);
  assert.equal(acceptCodeCharacter(" ", "digits"), null);
  assert.equal(acceptCodeCharacter("-", "digits"), null);
});

test("both Persian digit sets are the digits they say they are", () => {
  // Extended Arabic-Indic, which is what a Persian keyboard and `Intl` produce.
  assert.equal(normalizeCode("۱۲۳۴۵۶", "digits", 6), "123456");
  // Arabic-Indic, which some keyboards send instead.
  assert.equal(normalizeCode("١٢٣٤٥٦", "digits", 6), "123456");
  // And mixed, because a pasted message can carry both.
  assert.equal(normalizeCode("۱2٣4", "digits", 6), "1234");
});

test("alphanumeric takes letters and digits, upper-cased", () => {
  assert.equal(normalizeCode("k7q2xm", "alphanumeric", 6), "K7Q2XM");
  assert.equal(normalizeCode("k-7 q", "alphanumeric", 6), "K7Q");
  // A letter outside the Latin alphabet is not one of the glyphs a code is
  // printed in, and a box drawn for `K` is not a box for `ک`.
  assert.equal(normalizeCode("ک7", "alphanumeric", 6), "7");
});

test("nothing longer than the code the field is asking for gets in", () => {
  assert.equal(normalizeCode("1234567890", "digits", 6), "123456");
  assert.equal(normalizeCode("", "digits", 6), "");
  assert.equal(normalizeCode("abc", "digits", 6), "");
});

/* ---- The paste rule, which is the one that is silently wrong ------------ */

test("a pasted code is the code", () => {
  assert.equal(extractCode("482915", "digits", 6), "482915");
});

test("a pasted message is not its digits", () => {
  /**
   * The defect this function exists for. Filtering the sentence down to digits
   * gives `2482915`, which truncates to `248291` — six digits, in the boxes,
   * and wrong. The first run long enough to be the code wins instead.
   */
  assert.equal(extractCode("You have 2 messages. Code 482915", "digits", 6), "482915");
  assert.equal(extractCode("<#> 482915 is your code. 4/Ab1cD", "digits", 6), "482915");
  assert.equal(extractCode("Code: 482915 (expires in 5 minutes)", "digits", 6), "482915");
});

test("a grouped code still joins up, because no run is long enough on its own", () => {
  assert.equal(extractCode("482 915", "digits", 6), "482915");
  assert.equal(extractCode("482-915", "digits", 6), "482915");
  assert.equal(extractCode("48\t29\n15", "digits", 6), "482915");
});

test("the first long-enough run wins, not the longest and not the last", () => {
  // Two candidates. The one a person's eye lands on first is the one they
  // meant, and a "longest run" rule would take the account number.
  assert.equal(extractCode("482915 for account 1234567890", "digits", 6), "482915");
});

test("a run longer than the code is cut, not refused", () => {
  // An eight-digit run in a six-box field is still that field's best guess:
  // refusing it would leave the operator pasting a code the field can see.
  assert.equal(extractCode("48291577", "digits", 6), "482915");
});

test("the paste rule speaks the same alphabets the filter does", () => {
  assert.equal(extractCode("کد شما ۴۸۲۹۱۵ است", "digits", 6), "482915");
  assert.equal(extractCode("your code is k7q2xm", "alphanumeric", 6), "K7Q2XM");
});

test("a message with nothing in it produces nothing", () => {
  assert.equal(extractCode("no code here", "digits", 6), "");
  assert.equal(extractCode("", "digits", 6), "");
});

/* ---- The two small ones ------------------------------------------------- */

test("the keyboard follows the mode, and is derived rather than passed", () => {
  assert.equal(codeInputMode("digits"), "numeric");
  // `input-otp` defaults to `numeric` whatever it was given, which is a keypad
  // that cannot type half of an alphanumeric code.
  assert.equal(codeInputMode("alphanumeric"), "text");
});

test("complete means the whole code, and an empty field is never complete", () => {
  assert.equal(isCodeComplete("482915", 6), true);
  assert.equal(isCodeComplete("48291", 6), false);
  assert.equal(isCodeComplete("", 0), false);
});
