/**
 * The Iranian identifiers, table-driven in both digit sets.
 *
 * The valid values were computed outside this implementation (a separate
 * script applying each published algorithm), so a mistake in the code cannot
 * also be the mistake in its expected answers. Each invalid row changes one
 * thing about a valid one, which is the typo the check digit exists to catch.
 */
import assert from "node:assert/strict";
import test from "node:test";

import {
  cardBank,
  isCardNumber,
  isIranMobile,
  isNationalId,
  isPostalCode,
  isSheba,
  normalizeIranMobile,
  normalizeNationalId,
  normalizeSheba,
  shebaBank,
} from "../../src/lib/locale/ir/identifiers.ts";
import {
  validateCardNumber,
  validateIranMobile,
  validateNationalId,
  validatePostalCode,
  validateSheba,
} from "../../src/lib/locale/ir/validators.ts";
import { CARD_BANKS, SHEBA_BANKS } from "../../src/lib/locale/ir/banks.ts";

/** The same string in Persian digits, which is what a Persian keyboard types. */
const persian = (value: string) =>
  value.replace(/\d/g, (d) => String.fromCharCode(0x06f0 + Number(d)));
/** And in Arabic-Indic digits, which is what some keyboards and pastes carry. */
const arabic = (value: string) =>
  value.replace(/\d/g, (d) => String.fromCharCode(0x0660 + Number(d)));

function holds(check: (value: string) => boolean, valid: string[], invalid: string[]) {
  for (const value of valid) {
    for (const form of [value, persian(value), arabic(value)]) {
      assert.equal(check(form), true, `should accept ${form}`);
    }
  }
  for (const value of invalid) {
    for (const form of [value, persian(value)]) {
      assert.equal(check(form), false, `should refuse ${form}`);
    }
  }
}

test("national ID: the weighted mod-11 check digit, leading zeros kept", () => {
  holds(
    isNationalId,
    ["0012345679", "1234567891", "0087654326", "4561237895", "0000000191", "001-234567-9"],
    [
      "0012345678", // the check digit off by one
      "0012345697", // two digits transposed
      "1111111111", // a repdigit, never issued
      "0000000000",
      "012345679", // nine digits
      "00123456790", // eleven
      "",
    ],
  );
  assert.equal(normalizeNationalId("۰۰۱-۲۳۴۵۶۷-۹"), "0012345679");
});

test("Sheba: ISO 13616 mod 97, with or without IR, spaced or not", () => {
  holds(
    isSheba,
    [
      "IR110170000000123456789001",
      "IR750120000000123456789001",
      "ir55 0560 0000 0012 3456 7890 01",
      "110170000000123456789001",
    ],
    [
      "IR120170000000123456789001", // a check digit changed
      "IR110170000000123456789010", // two digits transposed
      "IR11017000000012345678900", // 23 digits
      "DE110170000000123456789001", // another country
      "",
    ],
  );
  assert.equal(normalizeSheba("ir ۱۱ ۰۱۷۰ ۰۰۰۰ ۰۰۱۲ ۳۴۵۶ ۷۸۹۰ ۰۱"), "IR110170000000123456789001");
});

test("a Sheba names its bank when the code is in the table, and never when it is not valid", () => {
  assert.equal(shebaBank("IR110170000000123456789001"), "melli");
  assert.equal(shebaBank("IR750120000000123456789001"), "mellat");
  assert.equal(shebaBank("IR550560000000123456789001"), "saman");
  // Valid, and a code no source agrees on: a label is withheld, not guessed.
  assert.equal(shebaBank("IR329990000000123456789001"), null);
  assert.equal(isSheba("IR329990000000123456789001"), true);
  // Invalid: no label, even though the code is a known bank's.
  assert.equal(shebaBank("IR120170000000123456789001"), null);
});

test("card number: Luhn over sixteen digits", () => {
  holds(
    isCardNumber,
    ["6037991234567893", "6104339876543210", "6219 8600 0011 1121", "9999991234567893"],
    ["6037991234567894", "6037991234567839", "603799123456789", "60379912345678930", ""],
  );
  assert.equal(cardBank("6037-9912-3456-7893"), "melli");
  assert.equal(cardBank("6104339876543210"), "mellat");
  assert.equal(cardBank("9999991234567893"), null);
  assert.equal(cardBank("6037991234567894"), null);
});

test("mobile: 9 and nine more digits, after any country or trunk prefix", () => {
  holds(
    isIranMobile,
    [
      "09121234567",
      "9121234567",
      "+989121234567",
      "00989121234567",
      "989121234567",
      "0912 123 4567",
    ],
    ["0212345678", "08121234567", "0912123456", "091212345678", "+19121234567", ""],
  );
  assert.equal(normalizeIranMobile("+۹۸ ۹۱۲ ۱۲۳ ۴۵۶۷"), "9121234567");
});

test("postal code: ten digits and nothing invented beyond that", () => {
  holds(
    isPostalCode,
    ["1234567890", "12345-67890"],
    ["123456789", "12345678901", "", "12345a7890"],
  );
});

test("each is a validation rule: a key, never a sentence, and nothing for an empty value", () => {
  const rules = [
    [validateNationalId, "0012345678", "invalid-national-id"],
    [validateSheba, "IR120170000000123456789001", "invalid-sheba"],
    [validateCardNumber, "6037991234567894", "invalid-card-number"],
    [validateIranMobile, "0212345678", "invalid-mobile"],
    [validatePostalCode, "123", "invalid-postal-code"],
  ] as const;
  for (const [rule, bad, key] of rules) {
    assert.deepEqual(rule(bad), { key });
    assert.equal(rule(""), null);
    assert.equal(rule("   "), null);
  }
  assert.equal(validateNationalId("۰۰۱۲۳۴۵۶۷۹"), null);
});

test("the bank tables hold well-formed keys only", () => {
  for (const code of Object.keys(SHEBA_BANKS)) assert.match(code, /^\d{3}$/);
  for (const prefix of Object.keys(CARD_BANKS)) assert.match(prefix, /^\d{6}$/);
});
