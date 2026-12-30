import {
  getOrder,
  getOrderWorkflow,
  listFiscalDocuments,
  listOrderReopens,
  listOrders,
  listPaymentTransactions,
  listRemarks,
} from "@/lib/api/generated/quarkino-operations";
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

import { savedViewsFor } from "../saved-views";
import { CouponDialog } from "./CouponDialog";
import { draft, draftDialogs } from "./draft-binding";
import { EditOrder } from "./EditOrder";
import { documentChip, type FiscalDocument, type FiscalPage } from "./fiscal";
import { fiscalActions, invoice, invoices } from "./fiscal-binding";
import { LinkDialog } from "./LinkDialog";
import { NewDraft } from "./NewDraft";
import { OrderMoney } from "./OrderMoney";
import { AddressDialog, CustomerDialog, LineDialog } from "./order-dialogs";
import {
  addressLine,
  amount,
  customerName,
  day,
  isDraft,
  KNOWN_STATES,
  kindWord,
  languageWord,
  moment,
  orderTitle,
  paymentChip,
  stateChip,
  text,
  type ListedOrder,
  type Order,
  type OrderLine,
  type PaymentLink,
} from "./orders";
import { OrderSteps } from "./OrderSteps";
import { PaymentDialog } from "./PaymentDialog";
import { PaymentLinks } from "./PaymentLinks";
import { RefundDialog } from "./RefundDialog";
import { StatusDialog } from "./StatusDialog";

type Event = NonNullable<Order["events"]>[number];
type Reopen = Row<"listOrderReopens", "reopens">;
type Remark = Row<"listRemarks", "remarks">;
type State = Answer<"getOrderWorkflow">["states"][number];
type Payment = Row<"listPaymentTransactions", "transactions">;

/** Whether money may still come in. What is owed exactly, the dialogs ask the server. */
const payable = (order: ListedOrder) =>
  !isDraft(order) && order.paymentStatus !== "PAID" && order.paymentStatus !== "REFUNDED";
const placed = (order: ListedOrder) => !isDraft(order);
/** Placed, and not ended: a cancelled or refunded order is handed over to nobody and keeps no code. */
const ENDED = new Set(["cancelled", "refunded"]);
const going = (order: ListedOrder) => placed(order) && !ENDED.has(order.status);
const refundable = ({ refundSupported, paymentStatus }: Order) =>
  refundSupported === true && paymentStatus === "PAID";

const list: ListBinding<ListedOrder> = {
  kind: "list",
  operation: listOrders,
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
    no: { value: ({ orderNumber }) => orderNumber, sort: "number" },
    who: {
      value: (order) => {
        const title = customerName(order);
        return { title, subtitle: order.email === title ? null : order.email };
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
    when: { value: ({ createdAt }) => createdAt, sort: "createdAt" },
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
  entry: ({ type, message, createdAt }, reading) => {
    const said = message?.trim() || null;
    // `created` is the one event that is not a state reached.
    const label =
      type === "created" ? reading.words("event-created") : stateChip(type, reading).label;
    return label === type && said
      ? { title: said, at: createdAt }
      : { title: label, detail: said, at: createdAt };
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
    "overview.steps": { kind: "custom", Component: OrderSteps },
    "overview.items": items,
    "overview.money": { kind: "custom", Component: OrderMoney },
    "overview.customer": {
      kind: "fields",
      rows: {
        name: { value: (order: Order) => customerName(order) },
        email: { value: ({ email }: Order) => email },
        phone: { value: ({ shipTo }: Order) => shipTo?.phone },
        "order-language": { value: ({ locale }: Order, reading) => languageWord(locale, reading) },
      },
    },
    "overview.delivery": {
      kind: "fields",
      rows: {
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
      },
    },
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
    detail,
    draft,
    invoices,
    invoice,
    edit: { kind: "custom", Component: EditOrder },
    newDraft: { kind: "custom", Component: NewDraft },
  },
  actions: {
    ...fiscalActions,
    "continue-the-draft": { when: isDraft },
    // A guest's order has no account to open.
    "open-the-customer-s-account": {
      href: ({ customerUserId }: Order) =>
        customerUserId ? `/people/users/${encodeURIComponent(customerUserId)}` : null,
    },
    "edit-the-order": { when: placed },
    "remove-discount": { when: ({ manualDiscountCents }: Order) => Boolean(manualDiscountCents) },
    // A list's row does not say which moves there are; the order's own page does.
    "move-to": {
      when: (order: Shown) => placed(order) && order.availableMoves?.length !== 0,
    },
    "record-a-handover": { when: going },
    // Whether the address may still change is the server's answer, which the dialog reads.
    "correct-address": { when: going },
    "record-a-payment": { when: payable },
    "payment-link": { when: payable },
    refund: { when: refundable },
    "close-the-order": { when: (order: Order) => placed(order) && !order.closedAt },
    reopen: { when: ({ closedAt }: Order) => Boolean(closedAt) },
    "release-coupon": { when: (order: Order) => going(order) && Boolean(order.couponCode) },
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
    refund: { kind: "custom", Component: RefundDialog },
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
