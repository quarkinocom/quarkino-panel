import * as React from "react";
import { getCoupon, listCoupons, updateCoupon } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import { formatDate } from "@/lib/format";
import type {
  ActionBinding,
  Chip,
  DialogBinding,
  FieldBindings,
  FormBinding,
  ListBinding,
  PageBinding,
  Reading,
  RecordBinding,
} from "@/lib/pages/binding";

import { DeleteCouponDialog } from "./DeleteCouponDialog";
import { modelOf, readRules, writeRules } from "./rules";
import { governed } from "./governed";
import { newRulebook, publish, rename, rulebook, rulebookEdit, rulebooks } from "./promotions";
import { COUPON_RULES } from "./rules-control";

type Listed = Row<"listCoupons", "coupons">;
type Coupon = Answer<"getCoupon">["coupon"];
type Changes = Body<"updateCoupon">;
type Created = Body<"createCoupon">;

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

const standing = (coupon: Listed | Coupon, { words }: Reading): Chip =>
  coupon.isActive
    ? { label: words("on"), tone: "success" }
    : { label: words("off"), tone: "neutral" };

/** The rules the form holds, as they are sent. */
const rulesOf = (value: unknown): Created["rules"] => writeRules(modelOf(value));

const list: ListBinding<Listed> = {
  kind: "list",
  operation: listCoupons,
  rowId: (coupon) => coupon.id,
  rowName: (coupon) => coupon.code,
  rowParams: ({ id }) => ({ id }),
  counts: [{ words: "count-total" }],
  figures: [
    { name: "on", words: "figure-on", filter: { key: "isActive", value: "true" }, tone: "success" },
    {
      name: "off",
      words: "figure-off",
      filter: { key: "isActive", value: "false" },
      tone: "neutral",
    },
  ],
  filters: { created: { key: "created", range: true } },
  columns: {
    code: { value: (coupon) => coupon.code, sort: "code" },
    desc: { value: (coupon) => coupon.description },
    used: { value: (coupon) => coupon.timesUsed, sort: "timesUsed" },
    status: { value: standing },
    created: { value: (coupon) => coupon.createdAt, sort: "createdAt" },
    on: {
      value: (coupon) => coupon.isActive,
      toggle: { on: "switch-on", off: "switch-off" },
    },
  },
};

const thisCoupon = {
  operation: getCoupon,
  pick: (answer: Answer<"getCoupon">) => answer.coupon,
};

const detail: RecordBinding<Coupon> = {
  kind: "record",
  source: thisCoupon,
  title: (coupon) => coupon.code,
  subtitle: (coupon, { words }) => words("detail-sub", { used: coupon.timesUsed }),
  chips: (coupon, reading) => [standing(coupon, reading)],
  blocks: {
    "overview.stats": {
      kind: "stats",
      items: { "times-used": { value: (coupon: Coupon) => coupon.timesUsed } },
    },
    "overview.code": {
      kind: "fields",
      rows: {
        code: { value: (coupon: Coupon) => coupon.code },
        description: { value: (coupon: Coupon) => coupon.description },
        on: { value: (coupon: Coupon) => coupon.isActive },
        updated: {
          value: (coupon: Coupon, { locale }: Reading) =>
            coupon.updatedAt ? formatDate(coupon.updatedAt, { locale }) : null,
        },
      },
    },
    // The rules in one sentence, where the design has a callout.
    "the-code-s-own-rules.callout": {
      kind: "custom",
      Component: Summary,
    },
  },
};

const LazySummary = React.lazy(() =>
  import("./RulesSummary").then(({ RulesSummary }) => ({ default: RulesSummary })),
);
/** The rules in one sentence, fetched with a record's page and never with the list. */
function Summary(props: React.ComponentProps<typeof LazySummary>) {
  return React.createElement(
    React.Suspense,
    { fallback: null },
    React.createElement(LazySummary, props),
  );
}

const shared: FieldBindings = {
  code: { name: "code", rules: { maxLength: 64 } },
  active: { name: "isActive" },
  desc: { name: "description", rules: { maxLength: 500 } },
};
const rules = { name: "rules", control: COUPON_RULES };
const createFields: FieldBindings = { ...shared, effects: rules };
const editFields: FieldBindings = {
  ...shared,
  rules: { ...rules, config: (_reading, coupon: Coupon) => ({ locked: governed(coupon) }) },
};

const create: FormBinding<Coupon> = {
  kind: "form",
  fields: createFields,
  initial: { isActive: true, rules: readRules([]) },
  request: (values) => ({
    body: {
      code: text(values.code),
      isActive: Boolean(values.isActive),
      rules: rulesOf(values.rules),
      ...(text(values.description) ? { description: text(values.description) } : {}),
    } satisfies Created,
  }),
  after: (created: Answer<"createCoupon">, tools) => tools.go("detail", { id: created.coupon.id }),
};

const edit: FormBinding<Coupon> = {
  kind: "form",
  fields: editFields,
  request: () => {
    throw new Error("The edit page never creates.");
  },
  edit: {
    source: thisCoupon,
    operation: updateCoupon,
    name: (coupon) => coupon.code,
    initial: (coupon) => ({
      code: coupon.code,
      isActive: coupon.isActive,
      description: coupon.description,
      rules: readRules(coupon.rules),
    }),
    request: (values, params, coupon) => {
      const model = modelOf(values.rules);
      return {
        params: { id: params.id ?? coupon.id },
        body: {
          // Only what changed: a code governed by another set of rules is refused its own.
          ...(text(values.code) && text(values.code) !== coupon.code
            ? { code: text(values.code) }
            : {}),
          isActive: Boolean(values.isActive),
          description: text(values.description) || null,
          // Untouched rules are not sent, and a promotion's are not this form's to change.
          ...(model.dirty && !governed(coupon) ? { rules: writeRules(model) } : {}),
        } satisfies Changes,
      };
    },
    title: "edit-title",
    submit: "edit-submit",
    toast: "edit-toast",
  },
};

const turned = (isActive: boolean): ActionBinding<Listed> => ({
  when: (coupon) => coupon.isActive !== isActive,
  request: ({ id }) => ({ params: { id }, body: { isActive } satisfies Changes }),
  undo: ({ id }) => ({ params: { id }, body: { isActive: !isActive } satisfies Changes }),
});

export const binding: PageBinding = {
  // A code is named by itself, a promotion by its name.
  recordName: (record: Listed | Coupon | { name: string }) =>
    "code" in record ? record.code : record.name,
  views: { list, detail, form: create, edit, rulebooks, rulebook, rulebookEdit },
  actions: {
    "switch-off": turned(false) as ActionBinding<unknown>,
    "switch-on": turned(true) as ActionBinding<unknown>,
  },
  dialogs: {
    delete: { kind: "custom", Component: DeleteCouponDialog },
    newRulebook,
    rename: rename as DialogBinding,
    publish: publish as DialogBinding,
  },
};
