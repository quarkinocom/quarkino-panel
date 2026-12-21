import {
  createMembershipPlan,
  createMembershipPlanCategory,
  deleteMembershipPlan,
  deleteMembershipPlanCategory,
  getMembershipPlan,
  listCustomerGroups,
  listMembershipPlanCategories,
  listMembershipPlanEntitlements,
  listMembershipPlans,
  updateMembershipPlan,
} from "../generated/quarkino-operations.ts";
import type { Answer } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Plan = Answer<"getMembershipPlan">["plan"];
type Category = Answer<"listMembershipPlanCategories">["categories"][number];

const plan = (id: string, key: string, name: string, more: Partial<Plan> = {}): Plan => ({
  id,
  key,
  name,
  active: true,
  categoryId: "cat_club",
  categoryKey: "customer-club",
  volumeType: "TIME",
  visibility: "PUBLIC",
  termCount: 1,
  termUnit: "MONTH",
  quotaAmount: null,
  quotaUnit: null,
  graceDays: 3,
  trialOffered: false,
  entitlements: ["free_shipping"],
  productEntryId: null,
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

/** Invented plans: nothing here is on sale anywhere. */
const seedPlans = (): Plan[] => [
  plan("plan_gold", "gold-monthly", "Gold, monthly"),
  plan("plan_gold_year", "gold-yearly", "Gold, yearly", { termCount: 1, termUnit: "YEAR" }),
  plan("plan_downloads", "ten-downloads", "10 downloads", {
    categoryId: "cat_media",
    categoryKey: "media",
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
  /** Plans somebody holds: a delete of one only switches it off. */
  const held = new Set(["plan_gold"]);
  let made = 0;

  const missing = () =>
    refuse(404, "NOT_FOUND", "membership_plans.not_found", "There is no such plan.");
  const find = (id: string | undefined) => plans.find((one) => one.id === id);
  const keep = (next: Plan): Plan => {
    plans = plans.map((one) => (one.id === next.id ? next : one));
    return next;
  };
  const keyTaken = () =>
    refuse(409, "CONFLICT", "membership_plans.key_taken", "Another plan has this key.");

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
    // These come first: `/categories` and `/entitlements` would also read as a plan's id.
    [listMembershipPlanCategories, () => ok({ categories })],
    [
      listMembershipPlanEntitlements,
      () =>
        ok({
          entitlements: [
            { key: "free_shipping", surface: "catalog", description: "Free delivery" },
            { key: "early_access", surface: "catalog", description: "Early access" },
            { key: "members_content", surface: "content", description: "Members’ content" },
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
        if (held.has(found.id)) return ok({ plan: keep({ ...found, active: false }) });
        plans = plans.filter((one) => one.id !== found.id);
        return ok({ plan: found });
      },
    ],
        }),
    ],
    // The groups a plan can put its members in. The customer groups screen has its own answer, read first.
    [
      listCustomerGroups,
      (request) =>
        paged(
          "groups",
          [
            {
              id: "grp_gold",
              key: "gold",
              name: "Gold members",
              isDefault: false,
              taxExempt: false,
              priceDisplayMode: "INCLUSIVE" as const,
            },
          ],
          request,
        ),
    ],
    [
      createMembershipPlanCategory,
      ({ body }) => {
        if (categories.some((one) => one.key === body.key)) {
          return refuse(
            409,
            "CONFLICT",
            "membership_plans.category_key_taken",
            "This key is taken.",
          );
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
          return refuse(
            409,
            "CONFLICT",
            "membership_plans.category_not_empty",
            "It still has plans.",
          );
        }
        categories = categories.filter((one) => one.id !== found.id);
        return ok({ category: found });
      },
    ],
  ];
}
