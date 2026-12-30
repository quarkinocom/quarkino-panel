import {
  getClaim,
  getOrder,
  listClaimReasonsForAdmin,
  listClaims,
  listOrders,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import { formatDate, metaLine } from "@/lib/format";
import type {
  FieldBindings,
  FieldChoice,
  FormBinding,
  FormDialogBinding,
  ListBinding,
  PageBinding,
  Reading,
  RecordBinding,
  TableBlockBinding,
} from "@/lib/pages/binding";

import { customerName, isDraft, type ListedOrder, type Order } from "../orders/orders";
import { DecideDialog } from "./DecideDialog";
import { DecisionNotes } from "./DecisionNotes";
import { Evidence } from "./Evidence";
import { FinaliseDialog } from "./FinaliseDialog";
import { ReasonsView } from "./ReasonsView";
import { RefundIfAccepted } from "./RefundIfAccepted";
import { StepsBlock } from "./StepsBlock";
import {
  MOVES,
  SHIPPED_STATES,
  customerOf,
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
  counts: [
    { words: "count-total" },
    { words: "count-received", filters: { stateKey: "received" } },
  ],
  figures: [
    {
      name: "open",
      words: "figure-open",
      filter: { key: "status", value: "open" },
      tone: "warning",
    },
    {
      name: "closed",
      words: "figure-closed",
      filter: { key: "status", value: "closed" },
      tone: "neutral",
    },
  ],
  filters: {
    // The moves are the code's own, so its states can be named here.
    state: {
      key: "stateKey",
      options: (reading) =>
        Object.entries(SHIPPED_STATES).map(([stateKey, stateName]) => ({
          value: stateKey,
          label: stateChip({ stateKey, stateName }, reading).label,
        })),
    },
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
    who: {
      value: (one) => {
        const title = customerOf(one);
        const contact = one.customer.email ?? one.customer.phone;
        return { title, subtitle: contact === title ? null : contact };
      },
    },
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

const undecided = ({ items: every }: Claim) =>
  every.filter(({ outcome }) => outcome === "PENDING").length;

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
        customerOf(one),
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
    // Finalising is refused until every item is decided.
    callout: {
      kind: "callout",
      when: (one: Claim) => one.stateKey === MOVES.inspected && undecided(one) > 0,
      values: (one: Claim) => ({ count: undecided(one) }),
    },
    "items.steps": { kind: "custom", Component: StepsBlock },
    "items.items-coming-back": items,
    "items.callout": { kind: "custom", Component: DecisionNotes },
    "items.customer-s-evidence": { kind: "custom", Component: Evidence },
    "items.if-accepted-as-it-stands": { kind: "custom", Component: RefundIfAccepted },
    "items.callout-2": { kind: "callout", when: (one: Claim) => Boolean(one.refundIfAccepted) },
    "items.customer": {
      kind: "fields",
      rows: {
        name: { value: ({ customer }: Claim) => customer.name },
        email: { value: ({ customer }: Claim) => customer.email },
        phone: { value: ({ customer }: Claim) => customer.phone },
      },
    },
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
const move = (to: string, fields: FieldBindings = {}): FormDialogBinding<Moved> => ({
  kind: "form",
  fields: {
    notify: { name: "notifyUser", required: false },
    ...fields,
  },
  initial: () => ({ notifyUser: true }),
  request: ({ notifyUser, note }, _page, one) => ({
    params: { id: one.id },
    body: {
      toStateKey: to,
      notifyUser: notifyUser === true,
      ...(text(note) && { note: text(note) }),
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
    inspectedReason: one.inspectedReason ?? "",
  }),
  request: ({ damaged, condition, inspectedReason }, page, one) => ({
    params: { id: page.id ?? "" },
    body: {
      claimItemId: one.id,
      damaged: damaged === true,
      condition: text(condition) || null,
      inspectedReason: text(inspectedReason) || null,
    } satisfies Body<"inspectClaimItem">,
  }),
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
  initial: () => ({ requiresEvidence: false, restocks: true, isActive: true }),
  request: (values) => ({
    body: {
      key: text(values.key),
      name: text(values.name),
      deadlineDays: days(values.deadlineDays),
      ...(whole(values.sortOrder) !== null ? { sortOrder: whole(values.sortOrder) as number } : {}),
      requiresEvidence: values.requiresEvidence === true,
      restocks: values.restocks === true,
      isActive: values.isActive !== false,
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
    deadlineDays: one.deadlineDays ?? "",
    requiresEvidence: one.requiresEvidence,
    restocks: one.restocks,
    isActive: one.isActive,
  }),
  request: (values, _page, one) => ({
    params: { key: one.key },
    body: {
      name: text(values.name),
      deadlineDays: days(values.deadlineDays),
      requiresEvidence: values.requiresEvidence === true,
      restocks: values.restocks === true,
      isActive: values.isActive === true,
    } satisfies Body<"updateClaimReason">,
  }),
};

/** A reason as the desk chooses it: its name and how long after delivery it may be used. */
const reasonChoice = (reason: Reason, reading: Reading): FieldChoice | null =>
  reason.isActive
    ? {
        value: reason.key,
        label: [
          listedReasonName(reason, reading),
          reason.deadlineDays === null || reason.deadlineDays === undefined
            ? reading.words("no-deadline")
            : reading.words("window-days", { count: reason.deadlineDays }),
        ].join(" · "),
      }
    : null;

/** The order is found first: a return's items are that order's lines. */
const pickOrder: FormDialogBinding<unknown> = {
  kind: "form",
  fields: {
    order: {
      name: "orderId",
      choices: {
        operation: listOrders,
        search: { first: { operation: listOrders } },
        pick: (answer: Answer<"listOrders">) => answer.orders,
        // A draft was never placed, so nothing of it can come back.
        choice: (order: ListedOrder) =>
          isDraft(order)
            ? null
            : { value: order.id, label: `${order.orderNumber} · ${customerName(order)}` },
      },
    },
  },
  request: (values) => ({ params: { id: text(values.orderId) } }),
  after: (_answer, tools, values) => tools.go("raise", { order: text(values.orderId) }),
};

const raise: FormBinding<Order> = {
  kind: "form",
  from: ({ order }) =>
    order
      ? {
          operation: getOrder,
          params: (page) => ({ id: page.order! }),
          pick: (answer: Answer<"getOrder">) => answer.order,
        }
      : undefined,
  // Every line, all of it: the operator takes back what is not returning.
  initialFrom: (order) =>
    order
      ? {
          orderNumber: `${order.orderNumber} · ${customerName(order)}`,
          items: order.lines.map(({ id, quantity }) => ({ orderLineId: id, quantity })),
        }
      : {},
  fields: {
    order: { name: "orderNumber" },
    reason: {
      name: "reasonKey",
      errors: ["claim.window_closed", "claim.not_eligible"],
      choices: {
        operation: listClaimReasonsForAdmin,
        pick: (answer: Answer<"listClaimReasonsForAdmin">) => answer.reasons,
        choice: (reason: Reason, _page, _about, reading) => reasonChoice(reason, reading),
      },
    },
    items: {
      name: "items",
      rules: { min: 1, max: 50 },
      errors: [
        "claim.item_already_claimed",
        "claim.line_not_on_order",
        "claim.quantity_exceeds_unclaimed",
      ],
      columns: {
        item: {
          name: "orderLineId",
          kind: "select",
          required: true,
          unique: true,
          options: (reading, order: Order | undefined) =>
            order?.lines.map(({ id, title, quantity }) => ({
              value: id,
              // A line the server sends without a quantity is named by its title alone.
              label:
                quantity === undefined
                  ? title
                  : reading.words("line-bought", { title, count: quantity }),
            })) ?? [],
        },
        returning: { name: "quantity", kind: "number", min: 1, max: 10000, required: true },
      },
    },
    note: { name: "note", rules: { maxLength: 2000 } },
  },
  request: (values, { order }) => ({
    body: {
      orderId: order!,
      reasonKey: text(values.reasonKey),
      items: (Array.isArray(values.items) ? values.items : []).flatMap((row) => {
        const line = text((row as Record<string, unknown>).orderLineId);
        const quantity = whole((row as Record<string, unknown>).quantity);
        return line && quantity ? [{ orderLineId: line, quantity }] : [];
      }),
      note: text(values.note) || null,
    } satisfies Body<"raiseClaimAtDesk">,
  }),
  after: ({ claim }: Answer<"raiseClaimAtDesk">, tools) => tools.go("detail", { id: claim.id }),
};

export const binding: PageBinding = {
  recordName: (one: Partial<Moved & ClaimItem & Reason>) =>
    one.claimNumber ?? (one.title ? itemName(one as ClaimItem) : (one.name ?? "")),
  views: {
    list,
    detail,
    reasons: { kind: "custom", Component: ReasonsView },
    raise: raise as FormBinding<unknown>,
  },
  actions: {
    "mark-received": { when: (one: Item) => isOpen(one) && one.stateKey === "raised" },
    reject: {
      when: (one: Item) =>
        isOpen(one) && (one.stateKey === "raised" || one.stateKey === "inspected"),
    },
    "call-off": { when: (one: Item) => one.stateKey === "raised" },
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
    pickOrder,
    receive: move(MOVES.received),
    inspect,
    // Two steps of one dialog.
    decide: { kind: "custom", Component: DecideDialog },
    decideSure: { kind: "custom", Component: DecideDialog },
    inspected: {
      kind: "confirm",
      request: ({ id }: Moved) => ({
        params: { id },
        body: { toStateKey: MOVES.inspected } satisfies Body<"transitionClaim">,
      }),
    },
    finalise: { kind: "custom", Component: FinaliseDialog },
    // Its reason is asked for, and its customer reads it.
    reject: move(MOVES.rejected, { note: { name: "note", rules: { maxLength: 1000 } } }),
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
