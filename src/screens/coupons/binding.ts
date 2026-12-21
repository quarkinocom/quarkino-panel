import { getCoupon, listCoupons, updateCoupon } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import { formatDate } from "@/lib/format";
import type {
  ActionBinding,
  Chip,
  ConfirmDialogBinding,
  FieldBindings,
  FormBinding,
  ListBinding,
  PageBinding,
  Reading,
  RecordBinding,
} from "@/lib/pages/binding";

import { DeleteCouponDialog } from "./DeleteCouponDialog";

type Listed = Row<"listCoupons", "coupons">;
type Coupon = Answer<"getCoupon">["coupon"];
type Changes = Body<"updateCoupon">;
type Created = Body<"createCoupon">;
type Rules = Created["rules"];

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

const standing = (coupon: Listed | Coupon, { words }: Reading): Chip =>
  coupon.isActive
    ? { label: words("on"), tone: "success" }
    : { label: words("off"), tone: "neutral" };

/**
 * The rules as the operator wrote them. A rule's `config` is an open object the
 * contract documents no key of, so nothing here reads or invents one. Text that
 * is not JSON goes as it is, and the server refuses it by name beside the field.
 */
function rulesOf(value: unknown): Rules {
  const written = text(value);
  if (!written) return [];
  try {
    return JSON.parse(written) as Rules;
  } catch {
    return written as unknown as Rules;
  }
}

const shown = (rules: Rules | undefined) => JSON.stringify(rules ?? [], null, 2);

const list: ListBinding<Listed> = {
  kind: "list",
  operation: listCoupons,
  rowId: (coupon) => coupon.id,
  rowName: (coupon) => coupon.code,
  rowParams: ({ id }) => ({ id }),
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
    "the-code-s-own-rules.callout": {
      kind: "callout",
      // The rules as the server keeps them, one after another.
      when: (coupon: Coupon) => coupon.rules.length > 0,
      values: (coupon: Coupon) => ({
        rules: coupon.rules
          .map((rule) => `${rule.type} ${JSON.stringify(rule.config ?? {})}`)
          .join(" · "),
      }),
    },
  },
};

const shared: FieldBindings = {
  code: { name: "code", rules: { maxLength: 64 } },
  active: { name: "isActive" },
  desc: { name: "description", rules: { maxLength: 500 } },
};
const createFields: FieldBindings = { ...shared, effects: { name: "rules" } };
const editFields: FieldBindings = { ...shared, rules: { name: "rules" } };

const create: FormBinding<Coupon> = {
  kind: "form",
  fields: createFields,
  initial: { isActive: true, rules: "[]" },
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
      rules: shown(coupon.rules),
    }),
    request: (values, params, coupon) => {
      const rules = rulesOf(values.rules);
      return {
        params: { id: params.id ?? coupon.id },
        body: {
          // Only what changed: a code governed by another set of rules is refused its own.
          ...(text(values.code) && text(values.code) !== coupon.code
            ? { code: text(values.code) }
            : {}),
          isActive: Boolean(values.isActive),
          description: text(values.description) || null,
          ...(JSON.stringify(rules) !== JSON.stringify(coupon.rules) ? { rules } : {}),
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
});

const off: ConfirmDialogBinding<Listed> = {
  kind: "confirm",
  request: ({ id }) => ({ params: { id }, body: { isActive: false } satisfies Changes }),
};

export const binding: PageBinding = {
  recordName: (coupon: Listed | Coupon) => coupon.code,
  views: { list, detail, form: create, edit },
  actions: {
    "switch-off": turned(false) as ActionBinding<unknown>,
    "switch-on": turned(true) as ActionBinding<unknown>,
  },
  dialogs: {
    off,
    delete: { kind: "custom", Component: DeleteCouponDialog },
  },
};
