/** A shipping rule: what keeps the server from taking it, and the line that says what it does. */
import assert from "node:assert/strict";
import test from "node:test";

import type { Reading } from "../../src/lib/pages/binding.ts";
import {
  asRules,
  problemsOf,
  rulesAreValid,
  summaryOf,
  type Rule,
} from "../../src/screens/shipping/rules.ts";

/** Each word as its key and what it was given, so a test reads which sentence was chosen. */
const reading: Reading = {
  locale: "en",
  words: (key, values) => (values ? `${key} ${JSON.stringify(values)}` : key),
  money: (minor, currency) => `${minor} ${currency}`,
};
const sum = (rule: Rule) => summaryOf(rule, { reading, shop: "IRT" });
const keys = (rule: Rule) => problemsOf(rule).map(({ key }) => key);

test("a rule a module added is kept as it came, and is never held against the form", () => {
  const rule = { type: "lottery", config: { odds: 3 } };
  assert.deepEqual(asRules([rule, { config: {} }, null]), [rule]);
  assert.deepEqual(problemsOf(rule), []);
  assert.equal(sum(rule), "sum.module");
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

test("a range needs one end, and its ends must not cross", () => {
  assert.deepEqual(keys({ type: "weight_range", config: {} }), ["problem.one-of"]);
  assert.deepEqual(keys({ type: "item_count", config: { min: 5, max: 2 } }), ["problem.range"]);
  assert.deepEqual(keys({ type: "flat", config: {} }), ["problem.required"]);
  assert.deepEqual(
    keys({ type: "volumetric_weight", config: { amountMinorPerKg: 1, divisor: 0 } }),
    ["problem.divisor"],
  );
  assert.equal(rulesAreValid([{ type: "flat", config: { amountMinor: 0 } }]), true);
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
