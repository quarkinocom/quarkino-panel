import {
  getOrder,
  getOrderWorkflow,
  listBulkActions,
  listFiscalDocuments,
  listOrderReopens,
  listOrders,
  listPaymentTransactions,
  listRemarks,
  runBulkAction,
} from "@/lib/api/generated/quarkino-operations";
import { useSession } from "@/lib/api/react/SessionProvider";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import type {
  Chip,
  FormDialogBinding,
  ListBinding,
  PageBinding,
  RecordBinding,
  TableBlockBinding,
  TimelineBlockBinding,
} from "@/lib/pages/binding";
import { perAnswer } from "@/lib/pages/per-answer";

import { OnePerson } from "../people/OnePerson";
import { savedViewsFor } from "../saved-views";
import { CANCELLED, CancelDialog } from "./CancelDialog";
import { CouponDialog } from "./CouponDialog";
import { deliveries, deliveryActions } from "./deliveries-binding";
import { DeliveryAnswers } from "./DeliveryAnswers";
import { PRICES } from "./dialog-fields";
import type { ReadDraft } from "./draft";
import { draft, draftDialogs } from "./draft-binding";
import { EditOrder } from "./EditOrder";
import { documentChip, type FiscalDocument, type FiscalPage } from "./fiscal";
import { fiscalActions, invoice, invoices } from "./fiscal-binding";
import { LinkDialog } from "./LinkDialog";
import {
  excessRefundable,
  howKnown,
  refundable,
  refundChip,
  returnableByHand,
  wentTo,
  type Refund,
} from "./money-back";
import { NewDraft } from "./NewDraft";
import { OrderMoney } from "./OrderMoney";
import { AddressDialog, CustomerDialog, LineDialog } from "./order-dialogs";
import {
  addressLine,
  amount,
  codesOf,
  customerName,
  day,
  isDraft,
  KNOWN_STATES,
  kindWord,
  languageWord,
  mapOf,
  moment,
  orderTitle,
  paymentChip,
  slotOf,
  stateChip,
  text,
  type ListedOrder,
  type Order,
  type OrderLine,
  type PaymentLink,
} from "./orders";
import { attemptHref, OrderStanding } from "./OrderStanding";
import { OrderSteps } from "./OrderSteps";
import { PaymentDialog } from "./PaymentDialog";
import { PaymentLinks } from "./PaymentLinks";
import { ExcessDialog, RefundDialog } from "./RefundDialog";
import { ReturnDialog } from "./ReturnDialog";
import { StatusDialog } from "./StatusDialog";

type Event = NonNullable<Order["events"]>[number];
type Reopen = Row<"listOrderReopens", "reopens">;
type Remark = Row<"listRemarks", "remarks">;
type State = Answer<"getOrderWorkflow">["states"][number];
type Payment = Row<"listPaymentTransactions", "transactions">;

const placed = (order: ListedOrder) => !isDraft(order);
/** Placed, and not ended: a cancelled or refunded order is handed over to nobody and keeps no code. */
const ENDED = new Set(["cancelled", "refunded"]);
const going = (order: ListedOrder) => placed(order) && !ENDED.has(order.status);
/**
 * Whether money may still come in. The order's own page says what is owed, in any
 * state that has not ended; a row of the list says only how far it is paid.
 */
const payable = (order: ListedOrder & Partial<Pick<Order, "settlement">>) =>
  going(order) &&
  !order.closedAt &&
  (order.settlement
    ? order.settlement.owedCents > 0
    : order.paymentStatus !== "PAID" && order.paymentStatus !== "REFUNDED");

const list: ListBinding<ListedOrder> = {
  kind: "list",
  operation: listOrders,
  Above: OnePerson,
  // The design's tabs are fixed questions; the operator's own saved views are offered instead.
  savedViews: savedViewsFor("orders", listOrders.list),
  rowId: ({ id }) => id,
  rowName: ({ orderNumber }) => orderNumber,
  rowParams: ({ id }) => ({ id }),
  counts: [{ words: "count-total" }],
  figures: [
    {
      name: "needsWork",
      words: "figure-needs-work",
      filter: { key: "needsWork", value: "true" },
      tone: "warning",
    },
    {
      name: "drafts",
      words: "figure-drafts",
      filter: { key: "status", value: "draft" },
      tone: "neutral",
    },
  ],
  filters: {
    state: {
      key: "status",
      options: (reading) =>
        Object.keys(KNOWN_STATES).map((key) => ({
          value: key,
          label: stateChip(key, reading).label,
        })),
      // The owner's own states come after those every instance starts with.
      choices: {
        operation: getOrderWorkflow,
        pick: ({ states }: Answer<"getOrderWorkflow">) => states,
        choice: ({ key, name }: State) =>
          key && !Object.hasOwn(KNOWN_STATES, key) ? { value: key, label: name || key } : null,
      },
    },
    created: { key: "created", range: true },
  },
  columns: {
    // Not sorted by: a number is random digits, and says nothing of when it was placed.
    no: { value: ({ orderNumber }) => orderNumber },
    who: {
      value: (order) => {
        const title = customerName(order);
        const contact = order.email || order.phone;
        return { title, subtitle: contact === title ? null : contact };
      },
    },
    state: {
      value: ({ status, closedAt }, reading) => [
        stateChip(status, reading),
        ...(closedAt ? [{ label: reading.words("closed"), tone: "neutral" as const }] : []),
      ],
    },
    pay: { value: ({ paymentStatus }, reading) => paymentChip(paymentStatus, reading) },
    total: {
      value: ({ totalCents, currency }, reading) => amount(totalCents, currency, reading),
      sort: "total",
    },
    items: { value: ({ lines }) => lines.length },
    slot: { value: ({ deliverySlot }, reading) => slotOf(deliverySlot, reading) },
    when: { value: ({ createdAt }) => createdAt, sort: "createdAt" },
  },
  bulk: {
    operation: runBulkAction,
    offered: listBulkActions,
    params: { resource: "orders" },
    acts: { "move-forward": "advance" },
    most: 200,
    subject: "bulk-orders",
    asks: {
      "move-forward": [
        {
          key: "status",
          label: "bulk-status",
          // The states of the owner's workflow that a selection may be moved to:
          // none that ends an order with its money given back.
          choices: {
            operation: listBulkActions,
            params: () => ({ resource: "orders" }),
            pick: ({ actions }: Answer<"listBulkActions">) =>
              actions
                .find(({ action }) => action === "advance")
                ?.params?.find(({ key }) => key === "status")?.values ?? [],
            choice: (key: string, _page, _about, reading) => ({
              value: key,
              label: stateChip(key, reading).label,
            }),
          },
        },
        { key: "note", label: "bulk-note", kind: "text", optional: true },
      ],
    },
  },
};

/** A line has no currency of its own. */
type DrawnLine = OrderLine & Pick<Order, "currency">;

const items: TableBlockBinding<DrawnLine> = {
  kind: "table",
  operation: getOrder,
  pick: perAnswer(({ order: { lines, currency } }: Answer<"getOrder">) =>
    lines.map((line) => ({ ...line, currency })),
  ),
  rowId: ({ id }) => id,
  rowName: ({ title }) => title,
  empty: "no-lines",
  columns: {
    item: {
      value: ({ title, reference, description }) => ({ title, subtitle: reference || description }),
    },
    kind: {
      value: ({ kind }, reading) =>
        kind ? { label: kindWord(kind, reading), tone: "neutral" } : null,
    },
    qty: { value: ({ quantity }) => quantity },
    unit: {
      value: ({ unitPriceCents, overriddenUnitPriceCents, currency }, reading) =>
        amount(overriddenUnitPriceCents ?? unitPriceCents, currency, reading),
    },
    // Null where the server never worked a line's tax out.
    net: {
      value: ({ netCents, taxCents, currency }, reading) =>
        typeof netCents === "number" && typeof taxCents === "number"
          ? reading.words("net-tax", {
              net: reading.money(netCents, currency ?? ""),
              tax: reading.money(taxCents, currency ?? ""),
            })
          : null,
    },
    sum: {
      value: ({ lineTotalCents, currency }, reading) => amount(lineTotalCents, currency, reading),
    },
  },
};

/** What was given back, and what was tried: `id` is null for what went to the wallet. */
const refunds: TableBlockBinding<Refund & { row: string }> = {
  kind: "table",
  operation: getOrder,
  pick: perAnswer(({ order }: Answer<"getOrder">) =>
    order.refunds.map((refund, index) => ({ ...refund, row: refund.id ?? String(index) })),
  ),
  rowId: ({ row }) => row,
  rowName: (refund, reading) => wentTo(refund, reading),
  empty: "no-refunds",
  columns: {
    to: { value: (refund, reading) => ({ title: wentTo(refund, reading) }) },
    when: { value: ({ at }) => at },
    amt: { value: ({ amountCents, currency }, reading) => amount(amountCents, currency, reading) },
    st: { value: refundChip },
    how: { value: howKnown },
  },
};

const documents: TableBlockBinding<FiscalDocument> = {
  kind: "table",
  operation: listFiscalDocuments,
  query: ({ id = "" }) => ({ filters: { orderId: id } }),
  rowId: ({ id }) => id,
  rowName: ({ documentNumber }) => documentNumber,
  rowParams: ({ id }) => ({ id }),
  empty: "no-documents",
  columns: {
    no: { value: ({ documentNumber }) => documentNumber, sort: "number" },
    kind: {
      value: ({ kind }, reading) => documentChip(kind, reading),
    },
    date: { value: ({ issuedAt }) => issuedAt, sort: "issuedAt" },
    total: {
      value: ({ grossMinor, currency }, reading) => amount(grossMinor, currency, reading),
      sort: "total",
    },
  },
};

const PAYMENT_TONE: Record<string, Chip["tone"]> = {
  PENDING: "neutral",
  CLAIMED: "warning",
  CONFIRMED: "success",
  FAILED: "danger",
  CANCELLED: "neutral",
};

/** Every attempt to pay this order, each in the currency it was asked in. */
const payments: TableBlockBinding<Payment> = {
  kind: "table",
  operation: listPaymentTransactions,
  query: ({ id = "" }) => ({ filters: { orderId: id } }),
  rowId: ({ id }) => id,
  rowName: ({ trackingCode, id }) => trackingCode ?? id,
  empty: "no-payments",
  columns: {
    code: { value: ({ trackingCode }) => trackingCode },
    how: {
      value: ({ methodKey, providerKey, bankRef }) => ({
        title: methodKey ?? providerKey,
        subtitle: bankRef,
      }),
    },
    amt: {
      value: ({ amountMinor, currencyCode }, reading) => reading.money(amountMinor, currencyCode),
      sort: "amount",
    },
    st: {
      value: ({ status }, { words }): Chip =>
        status in PAYMENT_TONE
          ? { label: words(`payment-${status}`), tone: PAYMENT_TONE[status]! }
          : { label: status, tone: "neutral" },
      sort: "status",
    },
    when: { value: ({ createdAt }) => createdAt, sort: "createdAt" },
  },
};

const events: TimelineBlockBinding<Event & { id: string }> = {
  kind: "timeline",
  operation: getOrder,
  // An event has no id of its own, and its place among the others is one.
  pick: perAnswer(({ order }: Answer<"getOrder">) =>
    (order.events ?? []).map((event, index) => ({ ...event, id: String(index) })),
  ),
  rowId: ({ id }) => id,
  rowName: ({ type }) => type,
  // The state it reached, in the panel's words; the server's line, or the note the
  // operator wrote with the move, under it.
  entry: ({ type, message, note, createdAt }, reading) => {
    const said = message?.trim() || null;
    const noted = note?.trim() ? reading.words("team-note", { note: note.trim() }) : null;
    // `created` is the one event that is not a state reached.
    const label =
      type === "created" ? reading.words("event-created") : stateChip(type, reading).label;
    return label === type && said
      ? { title: said, detail: noted, at: createdAt }
      : { title: label, detail: [said, noted].filter(Boolean).join(" · ") || null, at: createdAt };
  },
  empty: "no-events",
};

const remarks: TimelineBlockBinding<Remark> = {
  kind: "timeline",
  operation: listRemarks,
  params: ({ id = "" }) => ({ targetType: "order", targetId: id }),
  rowId: ({ id }) => id,
  rowName: ({ body }) => body,
  entry: ({ body, author, createdAt }) => ({
    title: body,
    detail: author?.displayName,
    at: createdAt,
  }),
  empty: "no-remarks",
};

const reopens: TimelineBlockBinding<Reopen> = {
  kind: "timeline",
  operation: listOrderReopens,
  rowId: ({ id }) => id,
  rowName: ({ reason }) => reason,
  entry: ({ reason, actor, createdAt }) => ({
    title: reason,
    detail: actor?.displayName,
    at: createdAt,
  }),
  empty: "no-reopens",
};

/** The order, with the moves the server lets this operator make from where it is. */
type Shown = Order & Partial<Pick<Answer<"getOrder">, "availableMoves">>;

const detail: RecordBinding<Shown> = {
  kind: "record",
  // Its one table is a part of what the tab says, and not what the tab holds.
  badges: { closing: false },
  source: {
    operation: getOrder,
    pick: ({ order, availableMoves }: Answer<"getOrder">): Shown => ({ ...order, availableMoves }),
  },
  title: orderTitle,
  subtitle: (order, reading) =>
    [
      customerName(order),
      ...(order.email && order.email !== customerName(order) ? [order.email] : []),
      ...(order.createdAt
        ? [reading.words("placed", { date: moment(order.createdAt, reading) ?? "" })]
        : []),
    ].join(" · "),
  chips: ({ status, paymentStatus, closedAt }, reading) => [
    stateChip(status, reading),
    paymentChip(paymentStatus, reading),
    { label: reading.words(closedAt ? "closed" : "open"), tone: "neutral" },
  ],
  blocks: {
    callout: { kind: "custom", Component: OrderStanding },
    "overview.steps": { kind: "custom", Component: OrderSteps },
    "overview.items": items,
    "overview.this-order-s-lines-can-no-longer-change": {
      kind: "callout",
      when: ({ invoiceNumber }: Order) => Boolean(invoiceNumber),
    },
    "overview.money": { kind: "custom", Component: OrderMoney },
    "overview.customer": {
      kind: "fields",
      rows: {
        name: { value: (order: Order) => customerName(order) },
        email: { value: ({ email }: Order) => email },
        phone: { value: ({ phone, shipTo }: Order) => phone ?? shipTo?.phone },
        "order-language": { value: ({ locale }: Order, reading) => languageWord(locale, reading) },
        "agreed-terms": {
          value: ({ agreedTerms }: Order, { words }) =>
            agreedTerms && words("terms", { key: agreedTerms.key, version: agreedTerms.version }),
        },
      },
    },
    "overview.delivery": {
      kind: "fields",
      rows: {
        recipient: { value: (order: Order) => (order.shipTo ? customerName(order) : null) },
        "recipient-s-phone": { value: ({ shipTo }: Order) => shipTo?.phone },
        "second-phone": { value: ({ shipTo }: Order) => shipTo?.secondPhone },
        address: { value: ({ shipTo }: Order, reading) => addressLine(shipTo, reading) },
        method: {
          value: ({ shippingMethodTitle, shippingCourier }: Order) =>
            shippingMethodTitle || shippingCourier,
        },
        "tracking-code": {
          value: ({ trackingCode }: Order) => trackingCode,
          // Before it ships an order has no tracking code, and that is what it says.
          empty: "not-shipped",
        },
        "estimated-delivery": {
          value: ({ estimatedDeliveryAt }: Order, reading) => day(estimatedDeliveryAt, reading),
        },
        "delivery-slot": {
          value: ({ deliverySlot }: Order, reading) => slotOf(deliverySlot, reading),
        },
      },
    },
    "overview.delivery-form-answers": { kind: "custom", Component: DeliveryAnswers },
    "overview.handover": {
      kind: "fields",
      rows: {
        "received-by": { value: ({ handedOverTo }: Order) => handedOverTo },
        when: { value: ({ handedOverAt }: Order, reading) => moment(handedOverAt, reading) },
      },
    },
    "overview.callout": {
      kind: "callout",
      when: ({ notificationsSuppressed }: Order) => notificationsSuppressed === true,
      values: ({ suppressionReason }: Order, { words }) => ({
        reason: suppressionReason || words("no-reason"),
      }),
    },
    "payments.what-came-back": refunds,
    "payments.payments": payments,
    "payments.refund": { kind: "callout", when: refundable },
    "payments.payment-links": { kind: "custom", Component: PaymentLinks },
    "invoices.invoice-and-credit-notes": documents,
    "timeline.order-events": events,
    "timeline.internal-remarks": remarks,
    "closing.closure": {
      kind: "fields",
      rows: { closed: { value: ({ closedAt }: Order) => Boolean(closedAt) } },
    },
    "closing.reopens": reopens,
  },
};

const handover: FormDialogBinding<ListedOrder> = {
  kind: "form",
  fields: {
    to: { name: "handedOverTo", rules: { maxLength: 200 } },
    at: { name: "handedOverAt" },
  },
  request: (values, _page, { id }) => {
    const at = text(values.handedOverAt);
    return {
      params: { id },
      body: {
        handedOverTo: text(values.handedOverTo),
        ...(at && { handedOverAt: at }),
      } satisfies Body<"handoverOrder">,
    };
  },
};

const reopen: FormDialogBinding<ListedOrder> = {
  kind: "form",
  fields: { reason: { name: "reason", rules: { maxLength: 1000 } } },
  request: (values, _page, { id }) => ({
    params: { id },
    body: { reason: text(values.reason) } satisfies Body<"reopenOrder">,
  }),
};

export const binding: PageBinding = {
  // An order by its number, and an invoice by its own rather than its order's.
  recordName: (record: Order | FiscalPage) =>
    "documentNumber" in record ? record.documentNumber : record.orderNumber,
  views: {
    list,
    deliveries,
    detail,
    draft,
    invoices,
    invoice,
    edit: { kind: "custom", Component: EditOrder },
    newDraft: { kind: "custom", Component: NewDraft },
  },
  // An agreed price and a discount are for whoever may price.
  useKnown: () => useSession().can(PRICES),
  actions: {
    ...fiscalActions,
    ...deliveryActions,
    // The order's own, and a draft's.
    map: { href: ({ shipTo }: Order) => mapOf(shipTo) },
    "copy-the-gateway-s-reference": { copies: ({ reference }: Refund) => reference },
    "settle-it": {
      when: ({ outcome }: Refund) => outcome === "ERROR",
      href: attemptHref,
    },
    "record-money-given-back": { when: (order: Order) => returnableByHand(order) > 0 },
    "give-back-the-excess": { when: excessRefundable },
    "cancel-the-order": {
      when: ({ availableMoves }: Shown) =>
        availableMoves?.some(({ status }) => status === CANCELLED) ?? false,
    },
    finalise: { when: ({ problems }: ReadDraft) => !problems?.length },
    "continue-the-draft": { when: isDraft },
    // A guest's order has no account to open.
    "open-the-customer-s-account": {
      href: ({ customerUserId }: Order, _page, { person }) =>
        customerUserId ? person(customerUserId) : null,
    },
    "edit-the-order": { when: placed },
    discount: { when: (_order: Order, mayPrice) => mayPrice === true },
    "remove-discount": {
      when: ({ manualDiscountCents }: Order, mayPrice) =>
        mayPrice === true && Boolean(manualDiscountCents),
    },
    // A list's row does not say which moves there are; the order's own page does.
    "move-to": {
      when: (order: Shown) => placed(order) && order.availableMoves?.length !== 0,
    },
    "record-a-handover": { when: going },
    // Whether the address may still change is the server's answer, which the dialog reads.
    correct: { when: going },
    "record-a-payment": { when: payable },
    "payment-link": { when: payable },
    refund: { when: refundable },
    "close-the-order": { when: (order: Order) => placed(order) && !order.closedAt },
    reopen: { when: ({ closedAt }: Order) => Boolean(closedAt) },
    // Once the invoice is out, a code cannot be given back.
    "give-the-code-back": {
      when: (order: Order) => going(order) && !order.invoiceNumber && codesOf(order).length > 0,
    },
    "revoke-link": { when: ({ status }: PaymentLink) => status !== "revoked" },
  },
  dialogs: {
    ...draftDialogs,
    address: { kind: "custom", Component: AddressDialog },
    addLine: { kind: "custom", Component: LineDialog },
    removeLine: {
      kind: "confirm",
      request: ({ id }: OrderLine, page) => ({ params: { id: page.id ?? "", lineId: id } }),
    },
    newCustomer: { kind: "custom", Component: CustomerDialog },
    status: { kind: "custom", Component: StatusDialog },
    cancel: { kind: "custom", Component: CancelDialog },
    refund: { kind: "custom", Component: RefundDialog },
    excessRefund: { kind: "custom", Component: ExcessDialog },
    recordReturn: { kind: "custom", Component: ReturnDialog },
    releaseCoupon: { kind: "custom", Component: CouponDialog },
    mintLink: { kind: "custom", Component: LinkDialog },
    recordPayment: { kind: "custom", Component: PaymentDialog },
    handover,
    close: { kind: "confirm", request: ({ id }: Order) => ({ params: { id } }) },
    reopen,
    revokeLink: {
      kind: "confirm",
      request: ({ id }: PaymentLink, page) => ({ params: { id: page.id ?? "", linkId: id } }),
    },
  },
};
