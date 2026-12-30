import {
  createMembershipPlan,
  createMembershipPlanCategory,
  deleteMembershipPlan,
  deleteMembershipPlanCategory,
  getMembershipPlan,
  listMembershipPlanCategories,
  listMembershipPlanEntitlements,
  listMembershipPlans,
  listMemberships,
  updateMembershipPlan,
} from "../generated/quarkino-operations.ts";
import type { Answer, Row } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Plan = Answer<"getMembershipPlan">["plan"];
type Membership = Row<"listMemberships", "subscriptions">;
type Category = Answer<"listMembershipPlanCategories">["categories"][number];

const plan = (id: string, key: string, name: string, more: Partial<Plan> = {}): Plan => ({
  id,
  key,
  name,
  active: true,
  categoryId: "cat_club",
  categoryKey: "customer-club",
  categoryName: "Customer club",
  volumeType: "TIME",
  visibility: "PUBLIC",
  termCount: 1,
  termUnit: "MONTH",
  quotaAmount: null,
  quotaUnit: null,
  graceDays: 3,
  trialOffered: false,
  entitlements: ["fulfilment.free_shipping", "content.read"],
  productEntryId: null,
  productTitle: null,
  customerGroupId: null,
  description: null,
  createdAt: "2026-09-23T08:00:00.000Z",
  updatedAt: "2026-09-23T08:00:00.000Z",
  ...more,
});

const category = (id: string, key: string, name: string): Category => ({
  id,
  key,
  name,
  description: null,
  createdAt: "2026-09-01T08:00:00.000Z",
  updatedAt: "2026-09-01T08:00:00.000Z",
});

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();

/** One bought and in its days of grace after two refused payments, one given, one far from its end. */
const MEMBERSHIPS: readonly Membership[] = [
  {
    id: "sub_1",
    userId: "usr_negar",
    planId: "plan_gold",
    planKey: "gold-monthly",
    planName: "Gold, monthly",
    status: "ACTIVE",
    source: "PURCHASED",
    startsAt: inDays(-61),
    endsAt: inDays(-1),
    inGrace: true,
    graceEndsAt: inDays(13),
    autoRenew: true,
    orderId: "ord_1",
    renewals: [
      {
        cycleNumber: 2,
        status: "PAID",
        amountMinor: 250000,
        currencyCode: "IRT",
        periodStart: inDays(-31),
        periodEnd: inDays(-1),
        documentNumber: "INV-2041",
        attempts: [{ attemptNumber: 1, attemptedAt: inDays(-31), outcome: "SUCCEEDED" }],
      },
      {
        cycleNumber: 3,
        status: "FAILED",
        amountMinor: 250000,
        currencyCode: "IRT",
        periodStart: inDays(-1),
        periodEnd: inDays(29),
        documentNumber: null,
        attempts: [{ attemptNumber: 1, attemptedAt: inDays(-1), outcome: "SOFT_DECLINE" }],
      },
    ],
  },
  {
    id: "sub_2",
    userId: "usr_hossein",
    planId: "plan_gold",
    planKey: "gold-monthly",
    planName: "Gold, monthly",
    status: "ACTIVE",
    source: "GRANTED",
    startsAt: inDays(-10),
    endsAt: inDays(80),
    inGrace: false,
  },
];

/** Invented plans: nothing here is on sale anywhere. */
const seedPlans = (): Plan[] => [
  plan("plan_gold", "gold-monthly", "Gold, monthly"),
  plan("plan_gold_year", "gold-yearly", "Gold, yearly", {
    termCount: 1,
    termUnit: "YEAR",
    productEntryId: "ent_21",
    productTitle: "Gold membership, one year",
  }),
  plan("plan_downloads", "ten-downloads", "10 downloads", {
    categoryId: "cat_media",
    categoryKey: "media",
    categoryName: "Media",
    volumeType: "QUOTA",
    termCount: null,
    termUnit: null,
    quotaAmount: 10,
    quotaUnit: "downloads",
    visibility: "INVITE_ONLY",
    active: false,
  }),
];

export function membershipPlanAnswers(): FixtureAnswer[] {
  let plans = seedPlans();
  let categories = [
    category("cat_club", "customer-club", "Customer club"),
    category("cat_media", "media", "Media"),
  ];
  /** Plans somebody has held, which cannot be deleted. */
  const held = new Set(["plan_gold"]);
  let made = 0;

  const missing = () =>
    refuse(404, "NOT_FOUND", "membership.plan_not_found", "There is no such plan.");
  const find = (id: string | undefined) => plans.find((one) => one.id === id);
  const keep = (next: Plan): Plan => {
    plans = plans.map((one) => (one.id === next.id ? next : one));
    return next;
  };
  const keyTaken = () =>
    refuse(409, "CONFLICT", "membership.plan_key_exists", "Another plan has this key.");

  return [
    [
      listMembershipPlans,
      (request) => {
        const { active, categoryId } = request.query;
        const found = plans
          .filter((one) => active === undefined || String(one.active) === active)
          .filter((one) => categoryId === undefined || one.categoryId === categoryId);
        return paged("plans", found, request);
      },
    ],
    [
      listMemberships,
      (request) => {
        const { expiringBefore, planId, source, status, userId } = request.query;
        const found = MEMBERSHIPS.filter(
          (one) =>
            (!planId || one.planId === planId) &&
            (!status || one.status === status) &&
            (!source || one.source === source) &&
            (!userId || one.userId === userId) &&
            (!expiringBefore || (one.endsAt != null && one.endsAt < expiringBefore)),
        );
        return paged("subscriptions", found, request);
      },
    ],
    // These come first: `/categories` and `/entitlements` would also read as a plan's id.
    [listMembershipPlanCategories, () => ok({ categories })],
    [
      listMembershipPlanEntitlements,
      () =>
        ok({
          entitlements: [
            { key: "content.read", surface: "content", description: "Read members' content" },
            { key: "media.download", surface: "media", description: "Download media" },
            {
              key: "fulfilment.free_shipping",
              surface: "fulfilment",
              description: "No delivery fee",
            },
            // One the panel has no name for.
            { key: "catalog.preview", surface: "catalog", description: "See it early" },
          ],
        }),
    ],
    [
      getMembershipPlan,
      ({ params }) => {
        const found = find(params.id);
        return found ? ok({ plan: found }) : missing();
      },
    ],
    [
      createMembershipPlan,
      ({ body }) => {
        if (plans.some((one) => one.key === body.key)) return keyTaken();
        made += 1;
        const created = plan(`plan_new_${made}`, String(body.key), String(body.name), {
          ...(body as Partial<Plan>),
        });
        plans = [...plans, created];
        return ok({ plan: created }, 201);
      },
    ],
    [
      updateMembershipPlan,
      ({ params, body }) => {
        const found = find(params.id);
        if (!found) return missing();
        if (plans.some((one) => one.key === body.key && one.id !== found.id)) return keyTaken();
        return ok({ plan: keep({ ...found, ...(body as Partial<Plan>) }) });
      },
    ],
    [
      deleteMembershipPlan,
      ({ params }) => {
        const found = find(params.id);
        if (!found) return missing();
        if (held.has(found.id)) {
          return refuse(
            409,
            "CONFLICT",
            "membership.plan_in_use",
            "Somebody has held this plan. Deactivate it instead.",
          );
        }
        plans = plans.filter((one) => one.id !== found.id);
        return ok({ plan: found });
      },
    ],
    // The groups a plan can put its members in. The customer groups screen has its own answer, read first.
    [
      createMembershipPlanCategory,
      ({ body }) => {
        if (categories.some((one) => one.key === body.key)) {
          return refuse(409, "CONFLICT", "membership.category_key_exists", "This key is taken.");
        }
        const created = category(
          `cat_new_${categories.length}`,
          String(body.key),
          String(body.name),
        );
        categories = [...categories, created];
        return ok({ category: created }, 201);
      },
    ],
    [
      deleteMembershipPlanCategory,
      ({ params }) => {
        const found = categories.find((one) => one.id === params.id);
        if (!found) return missing();
        if (plans.some((one) => one.categoryId === found.id)) {
          return refuse(409, "CONFLICT", "membership.category_in_use", "It still has plans.");
        }
        categories = categories.filter((one) => one.id !== found.id);
        return ok({ category: found });
      },
    ],
  ];
}
