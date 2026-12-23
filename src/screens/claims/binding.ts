import {
  getClaim,
  listClaimReasonsForAdmin,
  listClaims,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import { formatDate, metaLine } from "@/lib/format";
import type {
  FieldBindings,
  FieldChoice,
  FormDialogBinding,
  ListBinding,
  PageBinding,
  Reading,
  RecordBinding,
  TableBlockBinding,
} from "@/lib/pages/binding";

import { FinaliseDialog } from "./FinaliseDialog";
import { ReasonsView } from "./ReasonsView";
import { StepsBlock } from "./StepsBlock";
import {
  MOVES,
  isOpen,
  itemName,
  listedReasonName,
  outcomeChip,
  reasonName,
  stateChip,
  type Claim,
  type ClaimItem,
  type Item,
  type Reason,
} from "./claims";

type Moved = Pick<Claim, "id" | "claimNumber">;

const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");
const whole = (value: unknown): number | null => {
  const n = typeof value === "number" ? value : Number(text(value));
  return Number.isInteger(n) ? n : null;
};

const list: ListBinding<Item> = {
  kind: "list",
  operation: listClaims,
  rowId: (one) => one.id,
  rowName: (one) => one.claimNumber,
  rowParams: ({ id }) => ({ id }),
  filters: {
    reason: {
      key: "reasonKey",
      choices: {
        operation: listClaimReasonsForAdmin,
        pick: (answer: Answer<"listClaimReasonsForAdmin">) => answer.reasons,
        choice: (reason: Reason, _page, _about, reading): FieldChoice => ({
          value: reason.key,
          label: listedReasonName(reason, reading),
        }),
      },
    },
    raised: { key: "raised", range: true },
  },
  columns: {
    no: { value: (one) => one.claimNumber, sort: "raisedAt" },
    order: { value: (one) => one.orderNumber ?? null },
    reason: {
      value: (one, reading) => ({ label: reasonName(one, reading), tone: "neutral" as const }),
    },
    items: { value: (one) => one.items.length },
    state: { value: (one, reading) => stateChip(one, reading) },
    raised: { value: (one) => one.raisedAt, sort: "raisedAt" },
    due: { value: (one) => one.deadlineAt, sort: "deadlineAt" },
  },
};

/** An item with the currency its return is in, which every amount of the return shares. */
type Priced = ClaimItem & { currency: string | null };

/** An amount in the return's own currency; without one, no currency is guessed. */
const amount = (
  minor: number | undefined,
  currency: string | null | undefined,
  reading: Reading,
) => (typeof minor === "number" && currency ? reading.money(minor, currency) : null);

const items: TableBlockBinding<Priced> = {
  kind: "table",
  operation: getClaim,
  pick: ({ claim }: Answer<"getClaim">) =>
    claim.items.map((item) => ({ ...item, currency: claim.currency ?? null })),
  rowId: (one) => one.id,
  rowName: (one) => itemName(one),
  empty: "no-items",
  columns: {
    item: { value: (one) => ({ title: one.title, subtitle: one.reference }) },
    qty: { value: (one) => one.requestedQty },
    insp: {
      value: (one, { words }) =>
        one.condition || one.inspectedReason
          ? {
              title: one.damaged ? words("damaged") : words("inspected-ok"),
              subtitle: one.condition ?? one.inspectedReason,
            }
          : words("not-inspected"),
    },
    out: { value: (one, reading) => outcomeChip(one, reading) },
    amt: { value: (one, reading) => amount(one.lineGrossMinor, one.currency, reading) },
  },
};

const detail: RecordBinding<Claim> = {
  kind: "record",
  source: {
    operation: getClaim,
    pick: (answer: Answer<"getClaim">) => answer.claim,
  },
  title: (one, { words }) => words("return-title", { number: one.claimNumber }),
  subtitle: (one, reading) =>
    metaLine(
      [
        one.orderNumber ? reading.words("order-number", { number: one.orderNumber }) : null,
        reading.words("raised-on", { when: formatDate(one.raisedAt, reading) }),
      ],
      reading,
    ),
  chips: (one, reading) => [
    stateChip(one, reading),
    { label: reasonName(one, reading), tone: "neutral" as const },
    {
      label: reading.words("decided-of", {
        done: one.items.filter(({ outcome }) => outcome !== "PENDING").length,
        total: one.items.length,
      }),
      tone: "neutral" as const,
    },
  ],
  blocks: {
    "items.steps": { kind: "custom", Component: StepsBlock },
    "items.items-coming-back": items,
    "items.the-return": {
      kind: "fields",
      rows: {
        reason: { value: (one: Claim, reading: Reading) => reasonName(one, reading) },
        "customer-note": { value: (one: Claim) => one.note },
        refunded: {
          value: (one: Claim, reading: Reading) => amount(one.refundedMinor, one.currency, reading),
        },
      },
    },
  },
};

/** A move of the whole return: the workflow's own key, and whether to tell the customer. */
const move = (
  to: string,
  extra: Partial<Body<"transitionClaim">> = {},
): FormDialogBinding<Moved> => ({
  kind: "form",
  fields: { notify: { name: "notifyUser", required: false } },
  initial: () => ({ notify: true }),
  request: ({ notify }, _page, one) => ({
    params: { id: one.id },
    body: {
      toStateKey: to,
      notifyUser: notify === true,
      ...extra,
    } satisfies Body<"transitionClaim">,
  }),
});

const inspect: FormDialogBinding<ClaimItem> = {
  kind: "form",
  fields: {
    damaged: { name: "damaged" },
    condition: { name: "condition", rules: { maxLength: 200 } },
    reason: { name: "inspectedReason", rules: { maxLength: 1000 } },
  },
  initial: (one) => ({
    damaged: one.damaged === true,
    condition: one.condition ?? "",
    reason: one.inspectedReason ?? "",
  }),
  request: ({ damaged, condition, reason }, page, one) => ({
    params: { id: page.id ?? "" },
    body: {
      claimItemId: one.id,
      damaged: damaged === true,
      condition: text(condition) || null,
      inspectedReason: text(reason) || null,
    } satisfies Body<"inspectClaimItem">,
  }),
};

const decide: FormDialogBinding<ClaimItem> = {
  kind: "form",
  fields: {
    outcome: { name: "outcome", values: { accept: "ACCEPTED", reject: "REJECTED" } },
    qty: { name: "acceptedQty", required: false, rules: { min: 1, max: 10000 } },
    why: { name: "rejectedReason", required: false, rules: { maxLength: 1000 } },
  },
  initial: (one) => ({ outcome: "ACCEPTED", qty: one.requestedQty }),
  request: ({ outcome, qty, why }, page, one) => {
    const accepting = outcome !== "REJECTED";
    return {
      params: { id: page.id ?? "" },
      body: {
        claimItemId: one.id,
        outcome: accepting ? "ACCEPTED" : "REJECTED",
        ...(accepting && whole(qty) !== null ? { acceptedQty: whole(qty) as number } : {}),
        ...(!accepting && text(why) ? { rejectedReason: text(why) } : {}),
      } satisfies Body<"decideClaimItem">,
    };
  },
};

const reasonFields: FieldBindings = {
  key: { name: "key", rules: { minLength: 1, maxLength: 60, pattern: "^[a-z][a-z0-9_]*$" } },
  name: { name: "name", rules: { minLength: 1, maxLength: 120 } },
  days: { name: "deadlineDays", required: false, rules: { min: 0, max: 3650 } },
  sort: { name: "sortOrder", required: false, rules: { min: 0, max: 10000 } },
  ev: { name: "requiresEvidence" },
  rs: { name: "restocks" },
  on: { name: "isActive" },
};

/** An empty window is "no deadline", which the contract says as `null`. */
const days = (value: unknown): number | null => whole(value);

const reason: FormDialogBinding<Reason> = {
  kind: "form",
  fields: reasonFields,
  initial: () => ({ ev: false, rs: true, on: true }),
  request: (values) => ({
    body: {
      key: text(values.key),
      name: text(values.name),
      deadlineDays: days(values.days),
      ...(whole(values.sort) !== null ? { sortOrder: whole(values.sort) as number } : {}),
      requiresEvidence: values.ev === true,
      restocks: values.rs === true,
      isActive: values.on !== false,
    } satisfies Body<"createClaimReason">,
  }),
};

/** The order of the reasons is set when one is made; the edit page has no field for it. */
const editFields: FieldBindings = Object.fromEntries(
  Object.entries(reasonFields).filter(([id]) => id !== "sort"),
);

const reasonEdit: FormDialogBinding<Reason> = {
  kind: "form",
  fields: editFields,
  initial: (one) => ({
    key: one.key,
    name: one.name,
    days: one.deadlineDays ?? "",
    ev: one.requiresEvidence,
    rs: one.restocks,
    on: one.isActive,
  }),
  request: (values, _page, one) => ({
    params: { key: one.key },
    body: {
      name: text(values.name),
      deadlineDays: days(values.days),
      requiresEvidence: values.ev === true,
      restocks: values.rs === true,
      isActive: values.on === true,
    } satisfies Body<"updateClaimReason">,
  }),
};

export const binding: PageBinding = {
  recordName: (one: Partial<Moved & ClaimItem & Reason>) =>
    one.claimNumber ?? (one.title ? itemName(one as ClaimItem) : (one.name ?? "")),
  views: {
    list,
    detail,
    reasons: { kind: "custom", Component: ReasonsView },
  },
  actions: {
    "mark-received": { when: (one: Item) => isOpen(one) && one.stateKey === "raised" },
    reject: {
      when: (one: Item) =>
        isOpen(one) && (one.stateKey === "raised" || one.stateKey === "inspected"),
    },
    "call-off-raised-only": { when: (one: Item) => one.stateKey === "raised" },
    "inspection-complete": { when: (one: Claim) => one.stateKey === "received" },
    "finalise-and-refund": { when: (one: Claim) => isOpen(one) && one.stateKey === "inspected" },
    "reject-the-whole-return": {
      when: (one: Claim) =>
        isOpen(one) && (one.stateKey === "raised" || one.stateKey === "inspected"),
    },
    // A return a guest raised has no account to open.
    "open-the-customer-s-account": {
      href: ({ customerUserId }: Claim) =>
        customerUserId ? `/people/users/${encodeURIComponent(customerUserId)}` : null,
    },
    // The order has its own screen; a return with no order has nothing to open.
    "open-the-order": {
      href: (one: Claim) =>
        one.orderId ? `/commerce/orders/${encodeURIComponent(one.orderId)}` : null,
    },
    "record-inspection": { when: () => true },
    decide: { when: (one: ClaimItem) => one.outcome === "PENDING" },
  },
  dialogs: {
    receive: move(MOVES.received),
    inspect,
    decide,
    inspected: {
      kind: "confirm",
      request: ({ id }: Moved) => ({
        params: { id },
        body: { toStateKey: MOVES.inspected } satisfies Body<"transitionClaim">,
      }),
    },
    finalise: { kind: "custom", Component: FinaliseDialog },
    reject: move(MOVES.rejected),
    cancel: {
      kind: "confirm",
      request: ({ id }: Moved) => ({
        params: { id },
        body: { toStateKey: MOVES.cancelled, confirm: true } satisfies Body<"transitionClaim">,
      }),
    },
    reason,
    reasonEdit,
    reasonDelete: {
      kind: "confirm",
      request: ({ key }: Reason) => ({ params: { key } }),
    },
  },
};
