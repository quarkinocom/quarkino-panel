import {
  getMembershipPlan,
  listCustomerGroups,
  listEntries,
  listMembershipPlanCategories,
  listMembershipPlans,
  updateMembershipPlan,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import type { FormValues } from "@/lib/forms/types";
import type {
  Chip,
  ChoiceSource,
  ConfirmDialogBinding,
  FieldBinding,
  FieldBindings,
  FormBinding,
  FormDialogBinding,
  ListBinding,
  PageBinding,
  Reading,
  RecordBinding,
} from "@/lib/pages/binding";

import { fixedTabs } from "../saved-views";
import { Categories } from "./Categories";
import { DeletePlanDialog } from "./DeletePlanDialog";
import { entitlements } from "./entitlements";
import { HolderFigures, HoldersNote } from "./holder-blocks";
import { holders, memberships, renews, type Membership } from "./memberships";
import { PlanHistory } from "./PlanHistory";
import { RenewalsDialog } from "./RenewalsDialog";
import { EntitlementsDialog, PlanUnlocks } from "./plan-unlocks";

type Listed = Row<"listMembershipPlans", "plans">;
type Plan = Answer<"getMembershipPlan">["plan"];
type Changes = Body<"updateMembershipPlan">;
type Created = Body<"createMembershipPlan">;

type Category = Answer<"listMembershipPlanCategories">["categories"][number];
type Group = Row<"listCustomerGroups", "groups">;

/** The categories come whole, in one answer with no pages. */
const categories: ChoiceSource = {
  operation: listMembershipPlanCategories,
  pick: (answer: Answer<"listMembershipPlanCategories">) => answer.categories,
  choice: (category: Category) => ({ value: category.id, label: category.name }),
};

const groups: ChoiceSource = {
  operation: listCustomerGroups,
  choice: (group: Group) => ({ value: group.id, label: group.name }),
};

const keys = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((key): key is string => typeof key === "string") : [];

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const optional = (value: unknown) => text(value) || null;

const UNITS = { day: "DAY", week: "WEEK", month: "MONTH", year: "YEAR" } as const;

/** The term or the allowance, as the contract states them: a count and a unit. */
export const volume = (plan: Listed | Plan, { words }: Reading): string | null => {
  const term =
    plan.termCount && plan.termUnit
      ? words(`term-${plan.termUnit}`, { count: plan.termCount })
      : null;
  const allowance =
    plan.quotaAmount && plan.quotaUnit
      ? words("allowance", { count: plan.quotaAmount, unit: plan.quotaUnit })
      : null;
  return [term, allowance].filter(Boolean).join(" · ") || null;
};

const kind = (plan: Listed | Plan, { words }: Reading) =>
  words(plan.volumeType === "TIME" ? "time" : plan.volumeType === "QUOTA" ? "quota" : "both");

const visibility = (plan: Listed | Plan, { words }: Reading): Chip =>
  plan.visibility === "PUBLIC"
    ? { label: words("public"), tone: "info" }
    : { label: words("invite-only"), tone: "neutral" };

const standing = (plan: Listed | Plan, { words }: Reading): Chip =>
  plan.active
    ? { label: words("active"), tone: "success" }
    : { label: words("inactive"), tone: "neutral" };

const list: ListBinding<Listed> = {
  kind: "list",
  operation: listMembershipPlans,
  savedViews: fixedTabs("membership_plans", listMembershipPlans, {
    active: { active: "true" },
    inactive: { active: "false" },
  }),
  rowId: (plan) => plan.id,
  rowName: (plan) => plan.name,
  rowParams: ({ id }) => ({ id }),
  counts: [{ words: "count-total" }, { words: "count-active", filters: { active: true } }],
  filters: {
    active: {
      key: "active",
      options: ({ words }) => [
        { value: "true", label: words("active") },
        { value: "false", label: words("inactive") },
      ],
    },
    category: { key: "categoryId", choices: categories },
    created: { key: "created", range: true },
  },
  columns: {
    name: {
      value: (plan) => ({ title: plan.name, subtitle: plan.key }),
      sort: "name",
    },
    cat: { value: (plan) => plan.categoryName },
    vol: { value: volume },
    ent: { value: (plan) => plan.entitlements?.length ?? 0 },
    vis: { value: visibility },
    status: { value: (plan, reading) => [standing(plan, reading)] },
  },
};

const thisPlan = {
  operation: getMembershipPlan,
  pick: (answer: Answer<"getMembershipPlan">) => answer.plan,
};

const detail: RecordBinding<Plan> = {
  kind: "record",
  source: thisPlan,
  title: (plan) => plan.name,
  subtitle: (plan, { words }) =>
    words("detail-sub", { key: plan.key, category: plan.categoryName }),
  chips: (plan, reading) => [standing(plan, reading), visibility(plan, reading)],
  blocks: {
    "overview.stats": { kind: "custom", Component: HolderFigures },
    "overview.unlocks": { kind: "custom", Component: PlanUnlocks, framed: true },
    "holders.latest-memberships": holders,
    "history.timeline": { kind: "custom", Component: PlanHistory },
    "overview.membership": {
      kind: "fields",
      rows: {
        kind: { value: kind },
        term: { value: volume },
        "grace-days": { value: (plan: Plan) => plan.graceDays, empty: "shop-default" },
        "product-that-sells-it": { value: (plan: Plan) => plan.productTitle },
        "customer-group": { value: (plan: Plan) => plan.customerGroupId, names: groups },
        "trial-offered": { value: (plan: Plan) => plan.trialOffered },
      },
    },
    "overview.shelf": {
      kind: "fields",
      rows: {
        visibility: { value: (plan: Plan, reading: Reading) => visibility(plan, reading) },
        "on-the-shelf": { value: (plan: Plan) => plan.active },
      },
    },
  },
};

type Entry = Row<"listEntries", "entries">;

/** Any entry, found by its title: a plan is sold by a service product. */
const products: NonNullable<FieldBinding["choices"]> = {
  operation: listEntries,
  search: {
    first: { operation: listEntries },
    chosen: (plan: Plan | undefined) =>
      plan?.productEntryId
        ? { value: plan.productEntryId, label: plan.productTitle ?? plan.productEntryId }
        : null,
  },
  choice: ({ id, title }: Entry) => (id ? { value: id, label: title || id } : null),
};

const number = (value: unknown) => (typeof value === "number" ? value : null);

const VOLUMES = { time: "TIME", allowance: "QUOTA", both: "BOTH" } as const;
/** A plan by term has a term, one by allowance an allowance, and the other is refused on each. */
const hasTerm = ({ volumeType }: FormValues) => volumeType !== "QUOTA";
const hasQuota = ({ volumeType }: FormValues) => volumeType === "QUOTA" || volumeType === "BOTH";

const shared: FieldBindings = {
  name: { name: "name", rules: { maxLength: 160 } },
  key: { name: "key", rules: { maxLength: 64 } },
  cat: { name: "categoryId", choices: categories },
  vis: {
    name: "visibility",
    options: ({ words }) => [
      { value: "PUBLIC", label: words("public") },
      { value: "INVITE_ONLY", label: words("invite-only") },
    ],
  },
  desc: { name: "description", rules: { maxLength: 4000 } },
  count: { name: "termCount", rules: { min: 1, max: 1200 } },
  unit: { name: "termUnit", values: UNITS },
  vol: { name: "volumeType", values: VOLUMES },
  qamount: { name: "quotaAmount", rules: { min: 1 } },
  qunit: { name: "quotaUnit", rules: { maxLength: 32 } },
  grace: { name: "graceDays", rules: { min: 0, max: 365 } },
  product: { name: "productEntryId", choices: products },
  ents: { name: "entitlements", choices: entitlements },
  group: { name: "customerGroupId", choices: groups },
  trial: { name: "trialOffered" },
  active: { name: "active" },
};

const create: FormBinding<Plan> = {
  kind: "form",
  fields: {
    ...shared,
    count: { ...shared.count!, when: hasTerm },
    unit: { ...shared.unit!, when: hasTerm },
    qamount: { ...shared.qamount!, when: hasQuota },
    qunit: { ...shared.qunit!, when: hasQuota },
  },
  initial: { visibility: "PUBLIC", active: true, volumeType: "TIME", termUnit: "MONTH" },
  request: (values: FormValues) => ({
    body: {
      name: text(values.name),
      key: text(values.key),
      categoryId: text(values.categoryId),
      volumeType: (values.volumeType as Created["volumeType"]) ?? "TIME",
      visibility: (values.visibility as Created["visibility"]) ?? "PUBLIC",
      active: Boolean(values.active),
      trialOffered: Boolean(values.trialOffered),
      ...(text(values.description) ? { description: text(values.description) } : {}),
      ...(hasTerm(values) && {
        ...(number(values.termCount) !== null && { termCount: number(values.termCount) }),
        ...(values.termUnit ? { termUnit: values.termUnit as Created["termUnit"] } : {}),
      }),
      ...(hasQuota(values) && {
        ...(number(values.quotaAmount) !== null && { quotaAmount: number(values.quotaAmount) }),
        ...(text(values.quotaUnit) && { quotaUnit: text(values.quotaUnit) }),
      }),
      ...(number(values.graceDays) !== null ? { graceDays: number(values.graceDays) } : {}),
      ...(text(values.productEntryId) ? { productEntryId: text(values.productEntryId) } : {}),
      entitlements: keys(values.entitlements),
      ...(text(values.customerGroupId) ? { customerGroupId: text(values.customerGroupId) } : {}),
    } satisfies Created,
  }),
  after: (created: Answer<"createMembershipPlan">, tools) =>
    tools.go("plan", { id: created.plan.id }),
};

const edit: FormBinding<Plan> = {
  kind: "form",
  fields: {
    name: shared.name!,
    key: shared.key!,
    count: shared.count!,
    unit: {
      name: "termUnit",
      options: ({ words }) =>
        Object.values(UNITS).map((unit) => ({ value: unit, label: words(`unit-${unit}`) })),
    },
    product: shared.product!,
    ents: shared.ents!,
    active: shared.active!,
  },
  request: () => {
    throw new Error("The edit page never creates.");
  },
  blocks: { "who-holds-this-plan": { kind: "custom", Component: HoldersNote } },
  edit: {
    source: thisPlan,
    operation: updateMembershipPlan,
    name: (plan) => plan.name,
    initial: (plan) => ({
      name: plan.name,
      key: plan.key,
      termCount: plan.termCount,
      termUnit: plan.termUnit,
      productEntryId: plan.productEntryId,
      entitlements: plan.entitlements ?? [],
      active: plan.active,
    }),
    request: (values, params, plan) => ({
      params: { id: params.id ?? plan.id },
      body: {
        name: text(values.name),
        ...(text(values.key) && text(values.key) !== plan.key ? { key: text(values.key) } : {}),
        // An allowance plan has no term to send back.
        ...(plan.volumeType === "QUOTA"
          ? {}
          : {
              termCount: number(values.termCount),
              termUnit: (values.termUnit || "") as Changes["termUnit"],
            }),
        productEntryId: optional(values.productEntryId),
        entitlements: keys(values.entitlements),
        active: Boolean(values.active),
      } satisfies Changes,
    }),
    title: "edit-title",
    submit: "edit-submit",
    toast: "edit-toast",
  },
};

const newCategory: FormDialogBinding<unknown> = {
  kind: "form",
  fields: {
    name: { name: "name", rules: { maxLength: 160 } },
    key: { name: "key", rules: { maxLength: 64 } },
    desc: { name: "description", rules: { maxLength: 2000 } },
  },
  request: ({ name, key, description }) => ({
    body: {
      name: text(name),
      key: text(key),
      ...(text(description) ? { description: text(description) } : {}),
    } satisfies Body<"createMembershipPlanCategory">,
  }),
};

const deactivate: ConfirmDialogBinding<Plan> = {
  kind: "confirm",
  values: ({ name }) => ({ name }),
  request: ({ id }) => ({ params: { id }, body: { active: false } satisfies Changes }),
};

const MEMBERSHIPS = "/commerce/membership-plans/memberships";

export const binding: PageBinding = {
  recordName: (plan: Plan) => plan.name,
  views: {
    list,
    memberships,
    plan: detail,
    form: create,
    edit,
    categories: { kind: "custom", Component: Categories },
  },
  actions: {
    deactivate: { when: (plan: Plan) => plan.active },
    renewals: { when: renews },
    "members-of-this-plan": {
      href: ({ id }: Listed) => `${MEMBERSHIPS}?f.planId=${encodeURIComponent(id)}`,
    },
    members: {
      href: ({ id }: Plan) => `${MEMBERSHIPS}?f.planId=${encodeURIComponent(id)}`,
    },
    // Giving and revoking are on the customer's own page.
    "open-the-person-to-give-or-revoke": {
      href: ({ userId }: Membership) => `/people/users/${encodeURIComponent(userId)}`,
    },
  },
  dialogs: {
    deactivate,
    inUse: deactivate,
    renewals: { kind: "custom", Component: RenewalsDialog },
    entitlements: { kind: "custom", Component: EntitlementsDialog },
    deletePlan: { kind: "custom", Component: DeletePlanDialog },
    newCategory,
    deleteCategory: {
      kind: "confirm",
      request: ({ id }: { id: string }) => ({ params: { id } }),
    },
  },
};
