import {
  getOrder,
  getOrderWorkflow,
  listFiscalDocuments,
  listOrderReopens,
  listOrders,
  listRemarks,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Row } from "@/lib/api/shapes";
import type {
  ListBinding,
  PageBinding,
  RecordBinding,
  TableBlockBinding,
  TimelineBlockBinding,
} from "@/lib/pages/binding";
import { perAnswer } from "@/lib/pages/per-answer";

import {
  addressLine,
  amount,
  customerName,
  day,
  KNOWN_STATES,
  kindWord,
  languageWord,
  moment,
  orderTitle,
  paymentChip,
  stateChip,
  type FiscalDocument,
  type ListedOrder,
  type Order,
  type OrderLine,
} from "./orders";
import { PaymentLinks } from "./PaymentLinks";

type Event = NonNullable<Order["events"]>[number];
type Reopen = Row<"listOrderReopens", "reopens">;
type Remark = Row<"listRemarks", "remarks">;
type State = Answer<"getOrderWorkflow">["states"][number];

const list: ListBinding<ListedOrder> = {
  kind: "list",
  operation: listOrders,
  rowId: ({ id }) => id,
  rowName: ({ orderNumber }) => orderNumber,
  rowParams: ({ id }) => ({ id }),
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
      value: ({ kind }, { words }) => ({
        label: words(`document.${kind}`),
        tone: kind === "INVOICE" ? "info" : "neutral",
      }),
    },
    date: { value: ({ issuedAt }) => issuedAt, sort: "issuedAt" },
    total: {
      value: ({ grossMinor, currency }, reading) => amount(grossMinor, currency, reading),
      sort: "total",
    },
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
  entry: ({ type, message, createdAt }, reading) => ({
    title: message?.trim() || stateChip(type, reading).label,
    at: createdAt,
  }),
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

const detail: RecordBinding<Order> = {
  kind: "record",
  source: { operation: getOrder, pick: ({ order }: Answer<"getOrder">) => order },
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
    "overview.items": items,
    "overview.money": {
      kind: "fields",
      rows: {
        subtotal: { value: (o: Order, r) => amount(o.subtotalCents, o.currency, r) },
        shipping: { value: (o: Order, r) => amount(o.shippingCents, o.currency, r) },
        discount: {
          value: (o: Order, r) => {
            const title = amount(o.discountCents, o.currency, r);
            return title === null
              ? null
              : {
                  title,
                  subtitle:
                    (o.couponCode && r.words("code", { code: o.couponCode })) ||
                    o.manualDiscountReason,
                };
          },
        },
        tax: { value: (o: Order, r) => amount(o.vatCents, o.currency, r) },
        total: { value: (o: Order, r) => amount(o.totalCents, o.currency, r) },
        paid: { value: (o: Order, r) => amount(o.paidCents, o.currency, r) },
      },
    },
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
        "tracking-code": { value: ({ trackingCode }: Order) => trackingCode },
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

export const binding: PageBinding = {
  recordName: ({ orderNumber }: Order) => orderNumber,
  views: { list, detail },
};
