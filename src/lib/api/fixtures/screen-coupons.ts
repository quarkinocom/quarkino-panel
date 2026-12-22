import {
  createCoupon,
  deleteCoupon,
  getCoupon,
  listCouponRuleTypes,
  listCoupons,
  updateCoupon,
} from "../generated/quarkino-operations.ts";
import type { Answer } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Coupon = Answer<"getCoupon">["coupon"];
type RuleType = Answer<"listCouponRuleTypes">["items"][number];
type Setting = RuleType["settings"][number];

/* ---- The rule types, as core's registry describes them ----------------- */

type Shape = Omit<Setting, "labelKey" | "required" | "currency"> & { required?: boolean };

const setting = (type: string, shape: Shape, under?: string): Setting => {
  const { required = false, ...rest } = shape;
  return {
    ...rest,
    required,
    labelKey: `coupon.rule_setting.${type}.${under ? `${under}.` : ""}${shape.name}`,
    ...(shape.unit === "minor" && { currency: "order" as const }),
  };
};
const minor = (name: string, required = true): Shape => ({
  name,
  kind: "number",
  type: "number",
  required,
  min: 0,
  unit: "minor",
});
const count = (name: string, min = 1, required = true): Shape => ({
  name,
  kind: "number",
  type: "number",
  required,
  min,
  unit: "count",
});
const percent = (name: string, required = true): Shape => ({
  name,
  kind: "number",
  type: "number",
  required,
  min: 0,
  max: 100,
  unit: "percent",
});
const ids = (name: string, refersTo: Setting["refersTo"], required = false): Shape => ({
  name,
  kind: "list",
  type: "string[]",
  required,
  refersTo,
});
const instant = (name: string): Shape => ({
  name,
  kind: "text",
  type: "string",
  unit: "datetime",
});

const ruleType = (
  type: string,
  kind: RuleType["kind"],
  shapes: Shape[],
  more: { legacy?: boolean; rows?: Record<string, Shape[]> } = {},
): RuleType => ({
  type,
  kind,
  labelKey: `coupon.rule_type.${type}`,
  descriptionKey: `coupon.rule_type.${type}.description`,
  legacy: more.legacy ?? false,
  settings: shapes.map((shape) => {
    const made = setting(type, shape);
    const rows = more.rows?.[shape.name];
    return rows ? { ...made, fields: rows.map((inner) => setting(type, inner, shape.name)) } : made;
  }),
});

/** Every rule type core registers, sorted by type as it answers them. */
export const RULE_TYPES: RuleType[] = [
  ruleType("AUDIENCE", "gate", []),
  ruleType("BUY_X_GET_Y", "effect", [count("buy"), count("get"), percent("discountPercent")]),
  ruleType("CAP", "effect", [minor("maxCents")]),
  ruleType("COUNTRY", "gate", [ids("in", "country"), ids("notIn", "country")]),
  ruleType("CURRENCY", "gate", [
    { name: "currency", kind: "text", type: "string", refersTo: "currency" },
    ids("in", "currency"),
  ]),
  ruleType("CUSTOMER_ALLOWLIST", "gate", [ids("userIds", "user", true)]),
  ruleType("CUSTOMER_GROUP", "gate", [ids("in", "customer_group"), ids("notIn", "customer_group")]),
  ruleType("FIRST_ORDER", "gate", []),
  ruleType("FIXED", "effect", [minor("cents")]),
  ruleType("FREE_SHIPPING", "effect", []),
  ruleType(
    "GIFT_WITH_PURCHASE",
    "effect",
    [
      { name: "giftProductId", kind: "text", type: "string", required: true, refersTo: "product" },
      minor("minCents", false),
    ],
    { legacy: true },
  ),
  ruleType("MIN_ITEMS", "gate", [count("count")]),
  ruleType("MIN_TOTAL", "gate", [minor("cents")]),
  ruleType("NEW_CUSTOMER", "gate", []),
  ruleType("ONE_PER_CUSTOMER", "gate", []),
  ruleType("PERCENTAGE", "effect", [percent("percent")]),
  ruleType("SCOPE", "gate", [
    ids("includeProducts", "product"),
    ids("includeCollections", "collection"),
    ids("includeBrands", "brand"),
    ids("excludeProducts", "product"),
    ids("excludeCollections", "collection"),
    ids("excludeBrands", "brand"),
  ]),
  ruleType("SHIP_TO_DIVISION", "gate", [ids("divisionIds", "division", true)]),
  ruleType(
    "TIERED",
    "effect",
    [{ name: "tiers", kind: "rows", type: "object[]", required: true }],
    { rows: { tiers: [minor("minCents"), percent("percent", false), minor("cents", false)] } },
  ),
  ruleType("USAGE_LIMIT", "gate", [
    count("maxTotal", 1, false),
    count("maxPerCustomer", 1, false),
    { name: "scope", kind: "select", type: "string", options: ["code", "rulebook"] },
  ]),
  ruleType("VIP_ONLY", "gate", [{ name: "tag", kind: "text", type: "string" }]),
  ruleType("WINDOW", "gate", [instant("startsAt"), instant("endsAt")]),
];

const coupon = (id: string, code: string, more: Partial<Coupon> = {}): Coupon => ({
  id,
  code,
  isActive: true,
  description: null,
  rules: [],
  rulebookId: `rb_${id}`,
  rulebookPublishedVersionId: null,
  timesUsed: 0,
  createdAt: "2026-12-16T08:00:00.000Z",
  updatedAt: "2026-12-19T08:00:00.000Z",
  ...more,
});

/** Invented codes, with rules of the kinds the server registers. */
const seed = (): Coupon[] => [
  coupon("cpn_yalda", "YALDA20", {
    description: "A night-long offer",
    rules: [
      { type: "MIN_TOTAL", config: { cents: 500_000 } },
      { type: "CUSTOMER_GROUP", config: { in: ["wholesale"] } },
      { type: "ONE_PER_CUSTOMER", config: {} },
      { type: "PERCENTAGE", config: { percent: 20 } },
    ],
    timesUsed: 148,
  }),
  coupon("cpn_ship", "FREESHIP", {
    description: "Delivery on the house",
    rules: [
      { type: "MIN_TOTAL", config: { cents: 1_000_000 } },
      { type: "FREE_SHIPPING", config: {} },
    ],
    timesUsed: 12,
  }),
  coupon("cpn_old", "OLDONE", { isActive: false, timesUsed: 3 }),
  // A rule of a module's own and a legacy one, which the form keeps without drawing.
  coupon("cpn_points", "POINTS2X", {
    rules: [
      { type: "FIXED", config: { cents: 50_000 } },
      { type: "TIERED", config: { tiers: [{ minCents: 2_000_000, percent: 10 }] } },
      { type: "LOYALTY_POINTS", config: { multiplier: 2 } },
      { type: "GIFT_WITH_PURCHASE", config: { giftProductId: "ent_mug", minCents: 1_000_000 } },
    ],
  }),
  // Its promotion's published rules decide this code, not its own.
  coupon("cpn_promotion", "SPRING10", {
    rulebookPublishedVersionId: "rbv_spring_1",
    rules: [{ type: "PERCENTAGE", config: { percent: 10 } }],
    timesUsed: 40,
  }),
];

export function couponAnswers(): FixtureAnswer[] {
  let coupons = seed();
  let made = 0;
  const find = (id: string | undefined) => coupons.find((one) => one.id === id);
  const missing = () => refuse(404, "NOT_FOUND", "coupons.not_found", "There is no such code.");
  const taken = (code: unknown, except?: string) =>
    typeof code === "string" && coupons.some((one) => one.code === code && one.id !== except);
  const codeTaken = () =>
    refuse(409, "CONFLICT", "coupons.code_taken", "This code is already taken.");
  const governedByCampaign = () =>
    refuse(
      409,
      "CONFLICT",
      "coupon.rules_governed_by_rulebook",
      "This code's rules come from its promotion. Change them there.",
    );
  const keep = (next: Coupon): Coupon => {
    coupons = coupons.map((one) => (one.id === next.id ? next : one));
    return next;
  };

  return [
    [listCoupons, (request) => paged("coupons", coupons, request)],
    [listCouponRuleTypes, () => ok({ items: RULE_TYPES })],
    [
      getCoupon,
      ({ params }) => {
        const found = find(params.id);
        return found ? ok({ coupon: found }) : missing();
      },
    ],
    [
      createCoupon,
      ({ body }) => {
        if (taken(body.code)) return codeTaken();
        made += 1;
        const created = coupon(`cpn_new_${made}`, String(body.code), {
          ...(body as Partial<Coupon>),
        });
        coupons = [...coupons, created];
        return ok({ coupon: created }, 201);
      },
    ],
    [
      updateCoupon,
      ({ params, body }) => {
        const found = find(params.id);
        if (!found) return missing();
        if (taken(body.code, found.id)) return codeTaken();
        if (body.rules !== undefined && found.rulebookPublishedVersionId)
          return governedByCampaign();
        return ok({ coupon: keep({ ...found, ...(body as Partial<Coupon>) }) });
      },
    ],
    [
      deleteCoupon,
      ({ params }) => {
        if (!find(params.id)) return missing();
        coupons = coupons.filter((one) => one.id !== params.id);
        return ok(null, 204);
      },
    ],
  ];
}
