/**
 * A currency's and a country's name come from `Intl` in the reader's language, and the
 * server's name stands for a code `Intl` does not know.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { currencyName, regionName } from "../../src/lib/format.ts";

test("an ISO currency is named in the reader's language, not the server's", () => {
  assert.equal(currencyName("EUR", "Euro", { locale: "fa" }), "یورو");
  assert.equal(currencyName("EUR", "Euro", { locale: "en" }), "Euro");
});

test("a currency Intl does not know keeps the server's name, and then its code", () => {
  assert.equal(currencyName("IRT", "Toman", { locale: "fa" }), "Toman");
  assert.equal(currencyName("IRT", null, { locale: "fa" }), "IRT");
  assert.equal(currencyName("pts", "Points", { locale: "fa" }), "Points");
});

test("a country is named in the reader's language", () => {
  assert.equal(regionName("IR", "Iran", { locale: "fa" }), "ایران");
  assert.equal(regionName("ZZZ", "Somewhere", { locale: "fa" }), "Somewhere");
});
