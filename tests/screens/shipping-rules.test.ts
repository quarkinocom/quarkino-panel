/**
 * A shipping rule, drawn from the server's description of its type: what keeps
 * the server from taking it, and the line that says what it does.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { DESCRIPTORS } from "../../src/lib/api/fixtures/screen-shipping.ts";
import type { Reading } from "../../src/lib/pages/binding.ts";
import {
  asRules,
  controlOf,
  offeredTypes,
  problemsOf,
  rulesAreValid,
  rulesOf,
  typeOf,
  type Rule,
} from "../../src/screens/shipping/rules.ts";
import { summaryOf } from "../../src/screens/shipping/summary.ts";

const types = DESCRIPTORS.ruleTypes;

/** Each word as its key and what it was given, so a test reads which sentence was chosen. */
const reading: Reading = {
  locale: "en",
  words: (key, values) => (values ? `${key} ${JSON.stringify(values)}` : key),
  money: (minor, currency) => `${minor} ${currency}`,
};
/** The screen has words of its own for the core's types, and none for a module's. */
const core = new Set(types.map(({ type }) => type).filter((type) => type !== "pallet_surcharge"));
const words = { has: (key: string) => core.has(key.split(".")[1] ?? "") };
const sum = (rule: Rule) => summaryOf(rule, { reading, types, shop: "IRT", words });
const keys = (rule: Rule) => problemsOf(rule, typeOf(types, rule.type)).map(({ key }) => key);

test("a rule the server does not describe is kept as it came, and is never held against the form", () => {
  const rule = { type: "lottery", config: { odds: 3 } };
  assert.deepEqual(asRules([rule, { config: {} }, null]), [rule]);
  assert.deepEqual(keys(rule), []);
  assert.deepEqual(keys({ type: "nowhere", config: {} }), []);
  assert.equal(sum(rule), "sum.module");
  // Nothing can be added of a type that describes nothing to fill in.
  assert.ok(!offeredTypes(types, "rate").some(({ type }) => type === "lottery"));
});

test("the rules come back whether the form holds them alone or with their types", () => {
  const rules = [{ type: "flat", config: { amountMinor: 1 } }];
  assert.deepEqual(rulesOf(rules), rules);
  assert.deepEqual(rulesOf({ rules, types }), rules);
  assert.deepEqual(rulesOf(null), []);
});

test("each field's control follows from how the server describes it", () => {
  const field = (type: string, key: string) =>
    typeOf(types, type)!.fields!.find((one) => one.key === key)!;
  assert.equal(controlOf(field("flat", "amountMinor")), "money");
  assert.equal(controlOf(field("flat", "currency")), "currency");
  assert.equal(controlOf(field("weight_range", "minGrams")), "weight");
  assert.equal(controlOf(field("dimension_limit", "maxMm")), "length");
  assert.equal(controlOf(field("percent_of_subtotal", "basisPoints")), "percent");
  assert.equal(controlOf(field("product_kind", "kinds")), "kinds");
  assert.equal(controlOf(field("category_allow", "collections")), "entries");
  assert.equal(controlOf(field("destination", "regions")), "regions");
  assert.equal(controlOf(field("provider_quote", "carrierKey")), "carrier");
  assert.equal(controlOf(field("tiered_by_weight", "tiers")), "rows");
  assert.equal(controlOf(field("pallet_surcharge", "lift")), "yes-no");
});

test("a band of a tiered rule climbs, and only the last is left open", () => {
  const tiered = (tiers: object[]) => ({ type: "tiered_by_weight", config: { tiers } });
  assert.deepEqual(keys(tiered([])), ["problem.no-tiers"]);
  assert.deepEqual(keys(tiered([{ upToGrams: 2000 }])), ["problem.tier-fee"]);
  assert.deepEqual(keys(tiered([{ amountMinor: 1 }, { upToGrams: 2, amountMinor: 2 }])), [
    "problem.open-tier",
  ]);
  assert.deepEqual(
    keys(
      tiered([
        { upToGrams: 5000, amountMinor: 1 },
        { upToGrams: 2000, amountMinor: 2 },
      ]),
    ),
    ["problem.tier-order"],
  );
  assert.deepEqual(keys(tiered([{ upToGrams: 2000, amountMinor: 1 }, { amountMinor: 2 }])), []);
});

test("a range needs one end, its ends must not cross, and a bound the server holds is kept", () => {
  assert.deepEqual(keys({ type: "weight_range", config: {} }), ["problem.one-of"]);
  assert.deepEqual(keys({ type: "item_count", config: { min: 5, max: 2 } }), ["problem.range"]);
  assert.deepEqual(keys({ type: "flat", config: {} }), ["problem.required"]);
  assert.deepEqual(
    keys({ type: "volumetric_weight", config: { amountMinorPerKg: 1, divisor: 0 } }),
    ["problem.at-least"],
  );
  assert.deepEqual(keys({ type: "pallet_surcharge", config: { amountMinor: 1, pallets: 41 } }), [
    "problem.at-most",
  ]);
  assert.equal(rulesAreValid([{ type: "flat", config: { amountMinor: 0 } }], types), true);
});

test("a summary says the rule in its own units, and an unfinished one says so", () => {
  assert.equal(sum({ type: "flat", config: {} }), "sum.unfinished");
  assert.equal(
    sum({ type: "free_over_threshold", config: { thresholdMinor: 3_000_000 } }),
    'sum.free_over_threshold {"amount":"3000000 IRT"}',
  );
  assert.equal(
    sum({ type: "weight_range", config: { maxGrams: 30_000 } }),
    'sum.weight-to {"to":30}',
  );
  assert.equal(
    sum({ type: "item_count", config: { min: 2, max: 5 } }),
    'sum.items-between {"from":2,"to":5}',
  );
  // A rule that names its currency is read in it, not in the shop's.
  assert.equal(
    sum({ type: "flat", config: { amountMinor: 500, currency: "EUR" } }),
    'sum.flat {"amount":"500 EUR"}',
  );
});

test("a module's rule is summed up from what it declares, in the server's words", () => {
  const line = sum({
    type: "pallet_surcharge",
    config: { amountMinor: 900, pallets: 2, lift: true },
  });
  assert.ok(line.startsWith("sum.plain "));
  const { rule, settings } = JSON.parse(line.slice("sum.plain ".length)) as Record<string, string>;
  assert.equal(rule, "Pallet surcharge");
  assert.ok(settings!.includes('"setting":"Fee per pallet","value":"900 IRT"'));
  assert.ok(settings!.includes('"setting":"Pallets","value":"2"'));
  assert.ok(settings!.includes('"setting":"Tail lift","value":"setting-yes"'));
});
