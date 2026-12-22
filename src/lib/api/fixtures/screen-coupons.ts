import {
  createCoupon,
  deleteCoupon,
  getCoupon,
  listCoupons,
  updateCoupon,
} from "../generated/quarkino-operations.ts";
import type { Answer } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Coupon = Answer<"getCoupon">["coupon"];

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
  // A rule of a module's own, and one the form keeps without drawing.
  coupon("cpn_points", "POINTS2X", {
    rules: [
      { type: "FIXED", config: { cents: 50_000 } },
      { type: "TIERED", config: { tiers: [{ minCents: 2_000_000, percent: 10 }] } },
      { type: "LOYALTY_POINTS", config: { multiplier: 2 } },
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
