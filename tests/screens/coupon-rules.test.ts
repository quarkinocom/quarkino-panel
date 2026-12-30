/**
 * A coupon's rules, read into rows by the rule types the server describes and
 * written back: what is kept, what is refused, and what the summary says.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { codesIn, makeCodes, writtenTwice } from "../../src/screens/coupons/codes.ts";
import { RULE_TYPES } from "../../src/lib/api/fixtures/screen-coupons.ts";
import {
  blankRow,
  humanised,
  offeredTypes,
  placeOf,
  problemsOf,
  refusedProblems,
  readRules,
  withSetting,
  writeRules,
  type Rule,
  type RulesModel,
} from "../../src/screens/coupons/rules.ts";
import { summaryOf, type Saying } from "../../src/screens/coupons/summary.ts";

const yalda: Rule[] = [
  { type: "MIN_TOTAL", config: { cents: 500_000 } },
  { type: "CUSTOMER_GROUP", config: { in: ["wholesale"] } },
  { type: "ONE_PER_CUSTOMER", config: {} },
  { type: "PERCENTAGE", config: { percent: 20 } },
];

const touched = (model: RulesModel): RulesModel => ({ ...model, dirty: true, types: RULE_TYPES });

test("each rule is drawn where its type says, and sent back as it came", () => {
  const model = readRules(yalda);
  assert.deepEqual(
    model.rows.map((row) => placeOf(row, RULE_TYPES)),
    ["gate", "gate", "gate", "effect"],
  );
  assert.equal(model.dirty, false);
  assert.deepEqual(writeRules(model), yalda);
  assert.ok(writeRules(model)[0] === yalda[0]);
});

test("a legacy rule and one of a type nobody lists are kept as they came", () => {
  const points = { type: "LOYALTY_POINTS", config: { multiplier: 2 } };
  const gift = { type: "GIFT_WITH_PURCHASE", config: { giftProductId: "p9" } };
  const model = readRules([points, gift]);
  assert.deepEqual(
    model.rows.map((row) => placeOf(row, RULE_TYPES)),
    ["kept", "kept"],
  );
  assert.deepEqual(writeRules({ ...model, dirty: true }), [points, gift]);
});

test("a legacy type is never offered for adding", () => {
  const effects = offeredTypes(RULE_TYPES, "effect").map(({ type }) => type);
  assert.ok(effects.includes("PERCENTAGE"));
  assert.ok(!effects.includes("GIFT_WITH_PURCHASE"));
  assert.ok(!offeredTypes(RULE_TYPES, "gate").some(({ kind }) => kind !== "gate"));
});

test("a setting the type does not declare survives an edit", () => {
  const model = readRules([{ type: "USAGE_LIMIT", config: { maxTotal: 50, legacyNote: "x" } }]);
  const row = model.rows[0]!;
  model.rows[0] = { ...row, config: withSetting(row.config, "maxTotal", 80), touched: true };
  assert.deepEqual(writeRules(model), [
    { type: "USAGE_LIMIT", config: { maxTotal: 80, legacyNote: "x" } },
  ]);
});

test("a setting emptied is left out, and a row with no type is not sent", () => {
  const model = readRules([]);
  model.rows.push(
    { ...blankRow("gate", "SCOPE"), config: { excludeProducts: ["ent_21"] } },
    blankRow("effect"),
  );
  assert.deepEqual(writeRules(model), [{ type: "SCOPE", config: { excludeProducts: ["ent_21"] } }]);
  assert.deepEqual(withSetting({ in: ["a"] }, "in", []), {});
});

test("what is missing or out of range is found, setting by setting", () => {
  const empty = blankRow("gate");
  const minTotal = blankRow("gate", "MIN_TOTAL");
  const percent = { ...blankRow("effect", "PERCENTAGE"), config: { percent: 120 } };
  const uses = { ...blankRow("gate", "USAGE_LIMIT"), config: { maxTotal: 0 } };
  const tiered = {
    ...blankRow("effect", "TIERED"),
    config: { tiers: [{ percent: 5 }] },
  };
  const model = touched({ rows: [empty, minTotal, percent, uses, tiered], dirty: true });
  assert.deepEqual(problemsOf(model), [
    { at: empty.id, key: "choose-what" },
    { at: `${minTotal.id}.cents`, key: "required" },
    { at: `${percent.id}.percent`, key: "between", values: { min: 0, max: 100 } },
    { at: `${uses.id}.maxTotal`, key: "at-least", values: { min: 1 } },
    { at: `${tiered.id}.tiers.0.minCents`, key: "required" },
  ]);
});

test("what the settings owe each other is found: one of two, one in each row, and an order", () => {
  const uses = blankRow("gate", "USAGE_LIMIT");
  const window = {
    ...blankRow("gate", "WINDOW"),
    config: { startsAt: "2026-12-22T00:00:00Z", endsAt: "2026-12-19T00:00:00Z" },
  };
  const tiered = { ...blankRow("effect", "TIERED"), config: { tiers: [{ minCents: 1000 }] } };
  assert.deepEqual(problemsOf(touched({ rows: [uses, window, tiered], dirty: true })), [
    { at: `${uses.id}.maxTotal`, key: "one-of" },
    { at: `${uses.id}.maxPerCustomer`, key: "one-of" },
    { at: `${window.id}.endsAt`, key: "after" },
    { at: `${tiered.id}.tiers.0.percent`, key: "one-of" },
    { at: `${tiered.id}.tiers.0.cents`, key: "one-of" },
  ]);
});

test("a refusal's path finds its row and setting among the rules that were sent", () => {
  const untyped = blankRow("gate");
  const uses = blankRow("gate", "USAGE_LIMIT");
  const model = { rows: [untyped, uses], dirty: true };
  assert.deepEqual(refusedProblems(model, { "[0].config.maxTotal": "Too few." }), [
    { at: `${uses.id}.maxTotal`, key: "refused", said: "Too few." },
  ]);
  assert.deepEqual(
    refusedProblems(model, { "[0].config.tiers[1].percent": "No." })[0]!.at,
    `${uses.id}.tiers.1.percent`,
  );
  assert.deepEqual(refusedProblems(model, { "[0].type": "No." })[0]!.at, uses.id);
  assert.deepEqual(refusedProblems(model, { "[7].config.x": "Gone." }), []);
});

test("codes are made once each, and one typed twice is found", () => {
  const codes = makeCodes("YALDA-", 200);
  assert.equal(new Set(codes).size, 200);
  assert.ok(codes.every((code) => /^YALDA-[A-HJKMNP-Z2-9]{6}$/.test(code)));
  assert.deepEqual(codesIn(" one\n\nTwo \n"), ["ONE", "TWO"]);
  assert.deepEqual(writtenTwice(["A", "B", "A"]), { code: "A", first: 1, second: 3 });
  assert.equal(writtenTwice(["A", "B"]), null);
});

test("rules nobody touched are not refused, however the form would judge them", () => {
  const model = readRules([{ type: "PERCENTAGE", config: { percent: 500 } }]);
  assert.deepEqual(problemsOf(model), []);
  assert.deepEqual(problemsOf(touched(model)), []);
  model.rows[0] = { ...model.rows[0]!, touched: true };
  assert.equal(problemsOf(touched(model)).length, 1);
});

test("a name the panel has no words for is said readably", () => {
  assert.equal(humanised("LOYALTY_POINTS"), "Loyalty points");
  assert.equal(humanised("maxPerCustomer"), "Max per customer");
});

const saying = (names: Saying["names"] = () => null): Saying => ({
  say: (key, values) => (values ? `${key}(${Object.values(values).join("|")})` : key),
  list: (items) => items.join(" & "),
  money: (minor) => `€${minor / 100}`,
  percent: (whole) => `${whole}%`,
  number: (value) => String(value),
  instant: (iso) => iso.slice(0, 10),
  label: (type) => type.type,
  setting: (setting) => setting.name,
  option: (_, value) => value,
  names,
});

test("the summary says the discounts and every condition in one sentence", () => {
  const model = readRules([...yalda, { type: "CAP", config: { maxCents: 2000 } }]);
  assert.equal(
    summaryOf(model, RULE_TYPES, saying()),
    "whole(percent(20%) & cap(€20)|subtotal(€5000) & groups-in(count.groups(1)) & once)",
  );
  assert.equal(
    summaryOf(
      model,
      RULE_TYPES,
      saying(() => ["Wholesale"]),
    ),
    "whole(percent(20%) & cap(€20)|subtotal(€5000) & groups-in(Wholesale) & once)",
  );
});

test("the summary says free delivery, tiers and buy-get", () => {
  const model = readRules([
    { type: "FREE_SHIPPING", config: {} },
    { type: "TIERED", config: { tiers: [{ minCents: 10_000, percent: 5 }] } },
    { type: "BUY_X_GET_Y", config: { buy: 2, get: 1, discountPercent: 100 } },
  ]);
  assert.equal(
    summaryOf(model, RULE_TYPES, saying()),
    "everyone(free-shipping & tiered(tier(€100|5%)) & buy-get(2|1|100%))",
  );
});

test("the summary of a code that takes nothing off says so, and counts what it keeps", () => {
  assert.equal(summaryOf(readRules([]), RULE_TYPES, saying()), "nothing");
  assert.equal(
    summaryOf(readRules([{ type: "LOYALTY_POINTS", config: {} }]), RULE_TYPES, saying()),
    "with-kept(everyone(kept-effect)|1)",
  );
});

test("a limit over the whole promotion says so", () => {
  const model = readRules([
    { type: "USAGE_LIMIT", config: { maxTotal: 500, maxPerCustomer: 1, scope: "rulebook" } },
  ]);
  assert.equal(
    summaryOf(model, RULE_TYPES, saying()),
    "nothing-with(uses-total-promotion(500) & uses-customer-promotion(1))",
  );
});

test("a type the summary has no phrase for is said by its settings", () => {
  const types = [
    ...RULE_TYPES,
    {
      type: "LOYALTY_POINTS",
      kind: "effect" as const,
      labelKey: "loyalty.rule_type.LOYALTY_POINTS",
      descriptionKey: "loyalty.rule_type.LOYALTY_POINTS.description",
      legacy: false,
      atLeastOneOf: [],
      increasing: [],
      settings: [
        {
          name: "multiplier",
          kind: "number" as const,
          type: "number" as const,
          required: true,
          labelKey: "loyalty.rule_setting.LOYALTY_POINTS.multiplier",
        },
      ],
    },
  ];
  assert.equal(
    summaryOf(readRules([{ type: "LOYALTY_POINTS", config: { multiplier: 2 } }]), types, saying()),
    "everyone(plain(LOYALTY_POINTS|setting(multiplier|2)))",
  );
});
