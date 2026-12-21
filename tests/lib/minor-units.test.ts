/**
 * Money as this backend sends it, and the divisor that is not 100.
 *
 * An earlier issue proposed recognising a `_cents` suffix on a unit string. Measured
 * against the vendored spec before it was written: **there is no such string
 * anywhere in it.** What Quarkino has is a field-name convention —
 * `totalCents`, `subtotalCents`, `discountCents`, `amountMinor`,
 * `balanceMinor`, `availableMinor`, every one `type: integer`, with a sibling
 * `currency` or `currencyCode`. A rule looking for
 * `EUR_cents` would never once have fired here.
 *
 * The part worth a test is the divisor. Dividing by 100 is right for most of
 * the world and confidently wrong twice: JPY has no minor unit and KWD has
 * three digits, so a hardcoded rule renders ¥123,456 as ¥1,234.56 and
 * د.ك123.456 as a figure a thousand times too large. `Intl` already knows
 * both — the same reason `calendar.ts` asks it about Jalali leap years rather
 * than keeping a table that rots.
 */
import assert from "node:assert/strict";
import test from "node:test";

import {
  formatCurrency,
  majorToMinorUnits,
  minorToMajorUnits,
  minorUnitsToMajor,
} from "../../src/lib/format.ts";

test("the exponent comes from the currency, not from a constant", () => {
  assert.equal(minorUnitsToMajor(123456, { locale: "en", currency: "USD" }), 1234.56);
  assert.equal(
    minorUnitsToMajor(123456, { locale: "en", currency: "JPY" }),
    123456,
    "JPY has no minor unit",
  );
  assert.equal(
    minorUnitsToMajor(123456, { locale: "en", currency: "KWD" }),
    123.456,
    "KWD has three",
  );
});

test("a currency this panel has never heard of prints its code, which is not an error", () => {
  // The right answer for an unknown three-letter code: two digits, and `Intl`
  // falls back to the code itself instead of inventing a symbol.
  assert.equal(minorUnitsToMajor(123456, { locale: "en", currency: "ZZZ" }), 1234.56);
  assert.match(formatCurrency(1234.56, { locale: "en", currency: "ZZZ" }), /ZZZ/);
});

test("zero and negative amounts survive the conversion", () => {
  assert.equal(minorUnitsToMajor(0, { locale: "en", currency: "USD" }), 0);
  assert.equal(minorUnitsToMajor(-500, { locale: "en", currency: "USD" }), -5);
});

test("what is typed goes to the smallest unit whole, and comes back the same", () => {
  for (const [major, currency, minor] of [
    [12.5, "EUR", 1250],
    [1.005, "KWD", 1005],
    [4.35, "USD", 435],
    [500, "JPY", 500],
    [50000, "IRT", 50000],
  ] as const) {
    assert.equal(majorToMinorUnits(major, currency), minor, currency);
    assert.equal(minorToMajorUnits(minor, currency), major, currency);
  }
  // The backend may keep a currency at another scale than ICU's.
  assert.equal(majorToMinorUnits(2, "USD", 3), 2000);
});
