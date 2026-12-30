import {
  getCoupon,
  listBulkActions,
  listCoupons,
  runBulkAction,
  updateCoupon,
} from "@/lib/api/generated/quarkino-operations";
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

import { CouponHistory } from "./CouponHistory";
import { DeleteCouponDialog } from "./DeleteCouponDialog";
import { modelOf, readRules, writeRules } from "./rules";
import { governed } from "./governed";
import { MintDialog } from "./MintDialog";
import { promotionNames } from "./promotion-of";
import {
  draftDiffers,
  lazily,
  newRulebook,
  rename,
  rulebook,
  rulebookEdit,
  rulebooks,
} from "./promotions";
import { PublishDialog } from "./PublishDialog";
import { RulesGovernedDialog } from "./RulesGovernedDialog";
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
  filters: {
    promotion: {
      key: "rulebookId",
      choices: { operation: promotionNames.operation, choice: promotionNames.choice },
    },
    created: { key: "created", range: true },
  },
  bulk: {
    operation: runBulkAction,
    offered: listBulkActions,
    params: { resource: "coupons" },
    acts: { delete: "delete" },
    most: 200,
    subject: "codes",
  },
  columns: {
    code: { value: (coupon) => coupon.code, sort: "code" },
    promo: { value: ({ rulebookId }) => rulebookId, names: promotionNames },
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

/** The rules in one sentence, fetched with a record's page and never with the list. */
const Summary = lazily(() => import("./RulesSummary").then((one) => one.RulesSummary));
const InForce = lazily(() => import("./RulesSummary").then((one) => one.RulesInForce));

const detail: RecordBinding<Coupon> = {
  kind: "record",
  source: thisCoupon,
  title: (coupon) => coupon.code,
  subtitle: (coupon, { words }) => words("detail-sub", { used: coupon.timesUsed }),
  chips: (coupon, reading) => [standing(coupon, reading)],
  blocks: {
    callout: { kind: "callout", when: governed },
    "overview.rules-in-force-version-3": { kind: "custom", Component: InForce, framed: true },
    "history.from-the-audit-log": { kind: "custom", Component: CouponHistory },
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
        promotion: {
          value: ({ rulebookId }: Coupon) => rulebookId,
          names: {
            operation: promotionNames.operation,
            query: (_page, coupon: Coupon) => ({ filters: { ids: coupon.rulebookId ?? "" } }),
            choice: promotionNames.choice,
          },
        },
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

/** Described with the rules' own controls, so it is fetched when it is asked for. */
const Preview = lazily(() => import("./PreviewDialog").then((one) => one.PreviewDialog));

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
    // The promotion was published while the rules were being written.
    asksAgain: { "coupon.rules_governed_by_rulebook": "rulesGoverned" },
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
    "open-the-promotion": {
      when: ({ rulebookId }: Coupon) => Boolean(rulebookId),
      href: ({ rulebookId }: Coupon) =>
        `/commerce/coupons/promotions/${encodeURIComponent(rulebookId ?? "")}`,
    } as ActionBinding<unknown>,
    "copy-the-code": { copies: ({ code }: Coupon) => code } as ActionBinding<unknown>,
    // The server says whether publishing would change anything: always, before the first time.
    publish: { when: draftDiffers } as ActionBinding<unknown>,
    "publish-version-4": { when: draftDiffers } as ActionBinding<unknown>,
    "all-in-the-codes-list": {
      href: (_promotion, { id }) =>
        `/commerce/coupons?f.rulebookId=${encodeURIComponent(id ?? "")}`,
    },
  },
  dialogs: {
    delete: { kind: "custom", Component: DeleteCouponDialog },
    newRulebook,
    rename: rename as DialogBinding,
    rulesGoverned: { kind: "custom", Component: RulesGovernedDialog },
    publish: { kind: "custom", Component: PublishDialog },
    publishEmpty: { kind: "custom", Component: PublishDialog },
    mint: { kind: "custom", Component: MintDialog },
    preview: { kind: "custom", Component: Preview },
  },
};
