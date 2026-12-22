/**
 * A coupon's rules, read into rows and written back: what is kept, what is
 * refused, and what the summary says.
 */
import assert from "node:assert/strict";
import test from "node:test";

import {
  blankCondition,
  problemsOf,
  readRules,
  writeRules,
  type Rule,
} from "../../src/screens/coupons/rules.ts";
import { summaryOf, type Saying } from "../../src/screens/coupons/summary.ts";

const yalda: Rule[] = [
  { type: "MIN_TOTAL", config: { cents: 500_000 } },
  { type: "CUSTOMER_GROUP", config: { in: ["wholesale"] } },
  { type: "ONE_PER_CUSTOMER", config: {} },
  { type: "PERCENTAGE", config: { percent: 20 } },
];

test("rules the form draws are read into rows and written back as they came", () => {
  const model = readRules(yalda);
  assert.deepEqual(
    model.conditions.map(({ what }) => what),
    ["subtotal", "groups", "once"],
  );
  assert.equal(model.discount.kind, "percent");
  assert.equal(model.discount.percent, 20);
  assert.equal(model.dirty, false);
  assert.deepEqual(model.kept, []);
  assert.deepEqual(writeRules(model), [yalda[0], yalda[1], yalda[2], yalda[3]]);
});

test("a rule the form does not know is kept, and so is a rule it cannot draw whole", () => {
  const points = { type: "LOYALTY_POINTS", config: { multiplier: 2 } };
  const both = { type: "SCOPE", config: { includeProducts: ["p1"], excludeBrands: ["b1"] } };
  const gift = { type: "GIFT_WITH_PURCHASE", config: { giftProductId: "p9" } };
  const model = readRules([points, both, gift]);
  assert.deepEqual(model.kept, [points, both, gift]);
  assert.deepEqual(model.conditions, []);
  assert.deepEqual(writeRules(model), [points, both, gift]);
});

test("a setting the form has no control for survives an edit", () => {
  const model = readRules([{ type: "USAGE_LIMIT", config: { maxTotal: 50, scope: "rulebook" } }]);
  model.conditions[0] = { ...model.conditions[0]!, maxTotal: 80, maxPerCustomer: 2 };
  assert.deepEqual(writeRules(model), [
    { type: "USAGE_LIMIT", config: { maxTotal: 80, scope: "rulebook", maxPerCustomer: 2 } },
  ]);
});

test("an older name and an older shape stay what they were", () => {
  const model = readRules([
    { type: "NEW_CUSTOMER", config: {} },
    { type: "CURRENCY", config: { currency: "EUR" } },
  ]);
  assert.deepEqual(
    model.conditions.map(({ what }) => what),
    ["first-order", "currency"],
  );
  model.conditions[1] = { ...model.conditions[1]!, ids: ["EUR", "USD"] };
  assert.deepEqual(writeRules(model), [
    { type: "NEW_CUSTOMER", config: {} },
    { type: "CURRENCY", config: { in: ["EUR", "USD"] } },
  ]);
});

test("leaving products out is written as an exclusion of its own", () => {
  const model = readRules([]);
  model.conditions.push({ ...blankCondition("products"), pick: "not-in", ids: ["ent_21"] });
  assert.deepEqual(writeRules(model), [{ type: "SCOPE", config: { excludeProducts: ["ent_21"] } }]);
});

test("a cap is kept whatever the discount, and free delivery is its own rule", () => {
  const tiered = { type: "TIERED", config: { tiers: [{ minCents: 100, percent: 5 }] } };
  const model = readRules([tiered, { type: "CAP", config: { maxCents: 900 } }]);
  assert.equal(model.discount.kind, "none");
  model.discount = { ...model.discount, freeShipping: true };
  assert.deepEqual(writeRules(model), [
    { type: "CAP", config: { maxCents: 900 } },
    { type: "FREE_SHIPPING", config: {} },
    tiered,
  ]);
});

test("what is missing or wrong is found, row by row", () => {
  const model = readRules([]);
  const empty = blankCondition();
  const dates = {
    ...blankCondition("dates"),
    startsAt: "2026-12-30T00:00:00.000Z",
    endsAt: "2026-12-01T00:00:00.000Z",
  };
  const groups = blankCondition("groups");
  const uses = { ...blankCondition("uses"), maxTotal: 0 };
  model.conditions = [empty, dates, groups, uses];
  model.discount = { ...model.discount, kind: "percent", percent: 120, cap: 0 };
  model.dirty = true;
  assert.deepEqual(problemsOf(model), [
    { at: empty.id, key: "choose-what" },
    { at: dates.id, key: "dates-order" },
    { at: groups.id, key: "pick-needed" },
    { at: uses.id, key: "uses-whole" },
    { at: "discount", key: "percent-range" },
    { at: "cap", key: "cap-positive" },
  ]);
  assert.deepEqual(problemsOf(readRules(yalda)), []);
});

const saying = (names: Saying["names"] = () => null): Saying => ({
  say: (key, values) => (values ? `${key}(${Object.values(values).join("|")})` : key),
  list: (items) => items.join(" & "),
  money: (minor) => `€${minor / 100}`,
  percent: (whole) => `${whole}%`,
  instant: (iso) => iso.slice(0, 10),
  names,
});

test("the summary says the discount and every condition in one sentence", () => {
  const model = readRules([
    ...yalda.slice(0, 3),
    { type: "PERCENTAGE", config: { percent: 10 } },
    { type: "CAP", config: { maxCents: 2000 } },
  ]);
  assert.equal(
    summaryOf(model, saying()),
    "whole(capped(percent(10%)|€20)|subtotal(€5000) & groups-in(count.groups(1)) & once)",
  );
  assert.equal(
    summaryOf(
      model,
      saying(() => ["Wholesale"]),
    ),
    "whole(capped(percent(10%)|€20)|subtotal(€5000) & groups-in(Wholesale) & once)",
  );
});

test("the summary of a code that takes nothing off says so, and counts what it keeps", () => {
  assert.equal(summaryOf(readRules([]), saying()), "nothing");
  assert.equal(
    summaryOf(readRules([{ type: "LOYALTY_POINTS", config: {} }]), saying()),
    "with-kept(everyone(kept-effect)|1)",
  );
});

test("rules nobody touched are not refused, however the form would judge them", () => {
  const model = readRules([{ type: "PERCENTAGE", config: { percent: 0 } }]);
  assert.deepEqual(problemsOf(model), []);
  assert.deepEqual(problemsOf({ ...model, dirty: true }), [
    { at: "discount", key: "percent-range" },
  ]);
});

test("a VIP rule with a tag is kept, and a limit over the whole promotion says so", () => {
  const tagged = { type: "VIP_ONLY", config: { tag: "gold" } };
  assert.deepEqual(readRules([tagged]).kept, [tagged]);
  const model = readRules([
    { type: "USAGE_LIMIT", config: { maxTotal: 500, maxPerCustomer: 1, scope: "rulebook" } },
  ]);
  assert.equal(
    summaryOf(model, saying()),
    "nothing-with(uses-total-promotion(500) & uses-customer-promotion(1))",
  );
});
