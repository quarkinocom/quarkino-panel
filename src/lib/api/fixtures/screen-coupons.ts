import {
  createCoupon,
  createCouponRulebook,
  deleteCoupon,
  getCoupon,
  getCouponRulebook,
  listCouponRulebooks,
  listCouponRuleTypes,
  listCoupons,
  mintRulebookCoupons,
  previewCouponRulebook,
  publishCouponRulebook,
  updateCoupon,
  updateCouponRulebook,
} from "../generated/quarkino-operations.ts";
import type { Answer } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Coupon = Answer<"getCoupon">["coupon"];
type Rulebook = Answer<"getCouponRulebook">["rulebook"];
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
  more: {
    legacy?: boolean;
    rows?: Record<string, Shape[]>;
    /** Of which one is needed: among the settings, or in each row of one. */
    oneOf?: string[];
    rowsOneOf?: string[];
    increasing?: string[][];
  } = {},
): RuleType => ({
  type,
  kind,
  labelKey: `coupon.rule_type.${type}`,
  descriptionKey: `coupon.rule_type.${type}.description`,
  legacy: more.legacy ?? false,
  atLeastOneOf: more.oneOf ?? [],
  increasing: more.increasing ?? [],
  settings: shapes.map((shape) => {
    const made = setting(type, shape);
    const rows = more.rows?.[shape.name];
    if (!rows) return made;
    return {
      ...made,
      ...(more.rowsOneOf && { atLeastOneOf: more.rowsOneOf }),
      fields: rows.map((inner) => setting(type, inner, shape.name)),
    };
  }),
});

/** Every rule type core registers, sorted by type as it answers them. */
export const RULE_TYPES: RuleType[] = [
  ruleType("AUDIENCE", "gate", []),
  ruleType("BUY_X_GET_Y", "effect", [count("buy"), count("get"), percent("discountPercent")]),
  ruleType("CAP", "effect", [minor("maxCents")]),
  ruleType("COUNTRY", "gate", [ids("in", "country"), ids("notIn", "country")], {
    oneOf: ["in", "notIn"],
  }),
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
    {
      rows: { tiers: [minor("minCents"), percent("percent", false), minor("cents", false)] },
      rowsOneOf: ["percent", "cents"],
    },
  ),
  ruleType(
    "USAGE_LIMIT",
    "gate",
    [
      count("maxTotal", 1, false),
      count("maxPerCustomer", 1, false),
      { name: "scope", kind: "select", type: "string", options: ["code", "rulebook"] },
    ],
    { oneOf: ["maxTotal", "maxPerCustomer"] },
  ),
  ruleType("VIP_ONLY", "gate", [{ name: "tag", kind: "text", type: "string" }]),
  ruleType("WINDOW", "gate", [instant("startsAt"), instant("endsAt")], {
    increasing: [["startsAt", "endsAt"]],
  }),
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
    rulebookId: "rb_yalda",
    rulebookPublishedVersionId: "rbv_yalda_3",
    rules: [{ type: "PERCENTAGE", config: { percent: 10 } }],
    timesUsed: 40,
  }),
];

export function couponAnswers(): FixtureAnswer[] {
  let coupons = seed();
  let made = 0;
  const find = (id: string | undefined) => coupons.find((one) => one.id === id);
  const missing = () => refuse(404, "NOT_FOUND", "coupon.not_found", "There is no such code.");
  const taken = (code: unknown, except?: string) =>
    typeof code === "string" && coupons.some((one) => one.code === code && one.id !== except);
  const codeTaken = () =>
    refuse(409, "CONFLICT", "coupon.code_exists", "This code is already taken.");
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
    [
      listCoupons,
      (request) => {
        const { isActive, rulebookId } = request.query;
        const found = coupons.filter(
          (one) =>
            (!rulebookId || one.rulebookId === rulebookId) &&
            (!isActive || String(one.isActive) === isActive),
        );
        return paged("coupons", found, request);
      },
    ],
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

/* ---- Promotions --------------------------------------------------------- */

const person = (id: string, displayName: string) => ({
  id,
  displayName,
  avatarUrl: null,
  deleted: false,
});

const rulebook = (id: string, name: string, more: Partial<Rulebook> = {}): Rulebook => ({
  id,
  name,
  audienceViewId: null,
  draftRules: [],
  publishedVersion: null,
  hasUnpublishedChanges: false,
  createdAt: "2026-12-11T08:00:00.000Z",
  updatedAt: "2026-12-19T08:00:00.000Z",
  ...more,
});

const YALDA_RULES = [
  { type: "MIN_TOTAL", config: { cents: 500_000 } },
  { type: "PERCENTAGE", config: { percent: 20 } },
];

/** Invented promotions: one published whose draft has moved on, one never published. */
const rulebookSeed = (): Rulebook[] => [
  rulebook("rb_yalda", "Yalda", {
    audienceViewId: "svw_customers",
    draftRules: [...YALDA_RULES, { type: "ONE_PER_CUSTOMER", config: {} }],
    publishedVersion: {
      id: "rbv_yalda_3",
      version: 3,
      rules: YALDA_RULES,
      audience: { name: "My customers", query: { filters: { role: "CUSTOMER" } } },
      publishedAt: "2026-12-17T10:12:00.000Z",
      publishedByUserId: "usr_sara",
      publishedBy: person("usr_sara", "Sara Mohammadi"),
    },
    hasUnpublishedChanges: true,
  }),
  rulebook("rb_fair", "December fair", {
    // True before the first publish.
    hasUnpublishedChanges: true,
    draftRules: [{ type: "PERCENTAGE", config: {} }],
  }),
];

/** As core does: a draft is saved half written and checked only when it is published. */
export function rulebookAnswers(): FixtureAnswer[] {
  let books = rulebookSeed();
  let made = 0;
  const find = (id: string | undefined) => books.find((one) => one.id === id);
  const missing = () =>
    refuse(404, "NOT_FOUND", "coupon.rulebook_not_found", "There is no such promotion.");
  const keep = (next: Rulebook): Rulebook => {
    books = books.map((one) => (one.id === next.id ? next : one));
    return next;
  };
  /** What core's own check finds first: a rule with a setting it needs left empty. */
  const unfinished = (rules: Rulebook["draftRules"]) =>
    rules.some((rule) => rule.type === "PERCENTAGE" && typeof rule.config?.percent !== "number");

  return [
    [listCouponRulebooks, (request) => paged("rulebooks", books, request)],
    [
      getCouponRulebook,
      ({ params }) => {
        const found = find(params.id);
        return found ? ok({ rulebook: found }) : missing();
      },
    ],
    [
      previewCouponRulebook,
      ({ params, body }) => {
        const found = find(params.id);
        if (!found) return missing();
        const { lines } = body as {
          lines: { unitPriceMinor: number; quantity?: number }[];
        };
        const total = lines.reduce(
          (sum, { quantity = 1, unitPriceMinor }) => sum + quantity * unitPriceMinor,
          0,
        );
        const enough = total >= 500_000;
        return ok({
          preview: {
            eligible: enough,
            discountMinor: enough ? total / 5 : 0,
            freeShipping: false,
            giftProductIds: [],
            ...(!enough && {
              reasonKey: "coupon.min_subtotal",
              reason: "The cart is under the minimum total.",
              reasonParams: { minCents: 500_000 },
            }),
          },
        } satisfies Answer<"previewCouponRulebook">);
      },
    ],
    [
      mintRulebookCoupons,
      ({ params, body }) => {
        if (!find(params.id)) return missing();
        const { codes, isActive = true } = body as { codes: string[]; isActive?: boolean };
        return ok(
          {
            coupons: codes.map((code) => ({ id: `cpn_${code}`, code, isActive, timesUsed: 0 })),
          },
          201,
        );
      },
    ],
    [
      createCouponRulebook,
      ({ body }) => {
        made += 1;
        const created = rulebook(`rb_new_${made}`, String(body.name), {
          createdAt: "2026-12-23T08:00:00.000Z",
          updatedAt: "2026-12-23T08:00:00.000Z",
        });
        books = [created, ...books];
        return ok({ rulebook: created }, 201);
      },
    ],
    [
      updateCouponRulebook,
      ({ params, body }) => {
        const found = find(params.id);
        if (!found) return missing();
        const audience = (body as { audienceViewId?: string | null }).audienceViewId;
        if (audience && audience !== "svw_customers")
          return refuse(
            404,
            "NOT_FOUND",
            "coupon.audience_view_not_found",
            "This view was not found.",
          );
        return ok({ rulebook: keep({ ...found, ...(body as Partial<Rulebook>) }) });
      },
    ],
    [
      publishCouponRulebook,
      ({ params }) => {
        const found = find(params.id);
        if (!found) return missing();
        if (unfinished(found.draftRules))
          return refuse(
            400,
            "BAD_REQUEST",
            "coupon.rulebook_draft_invalid",
            "The draft cannot be published as it is.",
          );
        const version = (found.publishedVersion?.version ?? 0) + 1;
        const next = keep({
          ...found,
          publishedVersion: {
            id: `rbv_${found.id}_${version}`,
            version,
            rules: found.draftRules,
            audience: found.audienceViewId
              ? { name: "My customers", query: { filters: { role: "CUSTOMER" } } }
              : null,
            publishedAt: "2026-12-23T09:00:00.000Z",
            publishedByUserId: "usr_admin",
            publishedBy: person("usr_admin", "Op"),
          },
          hasUnpublishedChanges: false,
        });
        return ok({ rulebook: next, version: next.publishedVersion }, 201);
      },
    ],
  ];
}
