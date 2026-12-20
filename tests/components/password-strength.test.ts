/**
 * The four tests the source treatment shipped, and every way each of them is
 * wrong somewhere other than English.
 *
 * `PasswordInput`'s readout is a courtesy rather than a gate, which is exactly
 * why this needs holding: nothing downstream fails when a rule ticks for the
 * wrong reason, so the only place it can be caught is here.
 */
import assert from "node:assert/strict";
import test from "node:test";

import {
  assessPassword,
  meetsRule,
  ruleId,
  ruleMessage,
  type PasswordRule,
} from "../../src/components/ui/password-strength.ts";

test("length counts characters as the person who typed them counts them", () => {
  // `"👍👍👍👍".length` is 8 — four code points in sixteen-bit units. A rule
  // asking for eight characters would have been satisfied by four emoji.
  assert.equal("👍👍👍👍".length, 8);
  assert.equal(meetsRule("👍👍👍👍", { kind: "length", length: 8 }), false);
  assert.equal(meetsRule("👍👍👍👍", { kind: "length", length: 4 }), true);
  assert.equal(meetsRule("abcdefgh", { kind: "length", length: 8 }), true);
  assert.equal(meetsRule("abcdefg", { kind: "length", length: 8 }), false);
});

test("a digit is a digit in the reader's own digits", () => {
  assert.equal(meetsRule("abc1", { kind: "digit" }), true);
  // What a Persian keyboard actually sends. `/\d/` is ASCII-only and calls
  // this "no digits".
  assert.equal(meetsRule("abc۴", { kind: "digit" }), true);
  assert.equal(meetsRule("abc٤", { kind: "digit" }), true);
  assert.equal(meetsRule("abcd", { kind: "digit" }), false);
});

test("case is tested by property, not by the Latin range", () => {
  assert.equal(meetsRule("aB", { kind: "uppercase" }), true);
  assert.equal(meetsRule("aÉ", { kind: "uppercase" }), true);
  assert.equal(meetsRule("aé", { kind: "uppercase" }), false);
  assert.equal(meetsRule("Ab", { kind: "lowercase" }), true);
  assert.equal(meetsRule("AB", { kind: "lowercase" }), false);
});

test("a caseless script satisfies neither case rule, whatever is typed", () => {
  // Not a defect here: Persian has no case, so a policy carrying either rule
  // refuses a passphrase in the operator's own language. Written down as a
  // test so a fork meets it deliberately rather than in a support ticket.
  assert.equal(meetsRule("گذرواژهٔ‌بلند", { kind: "uppercase" }), false);
  assert.equal(meetsRule("گذرواژهٔ‌بلند", { kind: "lowercase" }), false);
});

test("a symbol is punctuation or a symbol, not eight chosen characters", () => {
  for (const character of ["!", "@", "#", "*"]) {
    assert.equal(meetsRule(`ab${character}`, { kind: "symbol" }), true);
  }
  // The four the source's `[!@#$%^&*]` left out, all of which a person
  // reasonably reaches for.
  for (const character of ["-", "_", ".", "+"]) {
    assert.equal(meetsRule(`ab${character}`, { kind: "symbol" }), true);
  }
  assert.equal(meetsRule("abc123", { kind: "symbol" }), false);
});

const FOUR: PasswordRule[] = [
  { kind: "length", length: 8 },
  { kind: "digit" },
  { kind: "uppercase" },
  { kind: "symbol" },
];

test("an empty field is none, and a field with something in it never is", () => {
  assert.equal(assessPassword("", FOUR).band, "none");
  // Four characters meeting no rule is *weak*, not absent. "Nothing typed yet"
  // and "what is typed is bad" are different things to tell somebody.
  assert.equal(assessPassword("abcd", FOUR).band, "weak");
});

test("the bands land on the same boundaries whatever the rule count is", () => {
  const band = (value: string, rules: PasswordRule[]) => assessPassword(value, rules).band;
  assert.equal(band("abcdefgh", FOUR), "weak"); // 1 of 4
  assert.equal(band("abcdefg1", FOUR), "fair"); // 2 of 4
  assert.equal(band("Abcdefg1", FOUR), "strong"); // 3 of 4
  assert.equal(band("Abcdefg1!", FOUR), "complete"); // 4 of 4

  const three = FOUR.slice(0, 3);
  assert.equal(band("abcdefgh", three), "weak"); // 1 of 3
  assert.equal(band("abcdefg1", three), "fair"); // 2 of 3
  assert.equal(band("Abcdefg1", three), "complete"); // 3 of 3
});

test("no rules is no assessment rather than a full one", () => {
  const assessment = assessPassword("anything", []);
  assert.equal(assessment.total, 0);
  assert.equal(assessment.met, 0);
  // Not `complete`: a policy of nothing is not a password that satisfies
  // everything, and the component draws no readout at all for it.
  assert.equal(assessment.band, "none");
});

test("every rule is reported, met or not, in the order it was given", () => {
  const { results, met, total } = assessPassword("abcdefg1", FOUR);
  assert.deepEqual(
    results.map((result) => [result.rule.kind, result.met]),
    [
      ["length", true],
      ["digit", true],
      ["uppercase", false],
      ["symbol", false],
    ],
  );
  assert.equal(met, 2);
  assert.equal(total, 4);
});

test("two length rules are two rows, which an index key could not be", () => {
  assert.notEqual(ruleId({ kind: "length", length: 8 }), ruleId({ kind: "length", length: 12 }));
  assert.equal(ruleId({ kind: "digit" }), "digit");
});

test("a rule names a message key and its values, never a sentence", () => {
  assert.deepEqual(ruleMessage({ kind: "length", length: 12 }), {
    key: "rule-length",
    values: { count: 12 },
  });
  assert.deepEqual(ruleMessage({ kind: "symbol" }), { key: "rule-symbol" });
});
