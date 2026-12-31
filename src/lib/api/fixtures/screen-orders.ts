import {
  closeOrder,
  downloadFiscalDocumentPdf,
  getFiscalDocument,
  getOrder,
  getOrderEditPolicy,
  handoverOrder,
  listFiscalDocuments,
  listOrderDeliveries,
  listOrderPaymentLinks,
  listOrderReopens,
  listOrders,
  mintOrderPaymentLink,
  recordOrderPayment,
  recordOrderPaymentReturn,
  refundOrder,
  refundOrderExcess,
  releaseOrderCoupon,
  renderFiscalDocument,
  reopenOrder,
  revokeOrderPaymentLink,
  updateOrderStatus,
} from "../generated/quarkino-operations.ts";
import type { Answer, Row } from "../shapes.ts";
import { deskAnswers } from "./screen-order-desk.ts";
import { seedWorkflow } from "./screen-order-workflow.ts";
import { file, ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Order = Answer<"getOrder">["order"];
type Line = Order["lines"][number];
type Address = NonNullable<Order["shipTo"]>;
type Link = Answer<"listOrderPaymentLinks">["links"][number];
type Reopen = Row<"listOrderReopens", "reopens">;
type Document = Row<"listFiscalDocuments", "documents">;
type DocumentPage = Answer<"getFiscalDocument">["document"];
type Render = DocumentPage["renders"][number];
type Remark = Row<"listRemarks", "remarks">;

const address = (firstName: string, lastName: string, more: Partial<Address> = {}): Address => ({
  firstName,
  lastName,
  address1: "12 Example Street",
  address2: null,
  city: "Tehran",
  province: "Tehran",
  zip: "1234567890",
  countryCode: "IR",
  phone: "+989120000000",
  secondPhone: "+982100000023",
  divisionId: "div_1",
  cityName: "Tehran",
  provinceName: "Tehran",
  latitude: 35.7,
  longitude: 51.4,
  company: null,
  ...more,
});

const line = (
  id: string,
  title: string,
  unitPriceCents: number,
  more: Partial<Line> = {},
): Line => ({
  id,
  title,
  unitPriceCents,
  quantity: 1,
  kind: "PHYSICAL",
  kindAvailable: true,
  origin: "catalogue",
  reference: null,
  description: null,
  overriddenUnitPriceCents: null,
  overrideReason: null,
  productEntryId: `prd_${id}`,
  reason: null,
  taxClassKey: "standard",
  unavailableAt: null,
  ...more,
  lineTotalCents: more.lineTotalCents ?? unitPriceCents * (more.quantity ?? 1),
});

const order = (id: string, orderNumber: string, status: string, more: Partial<Order>): Order => ({
  id,
  orderNumber,
  status,
  paymentStatus: "PAID",
  currency: "IRT",
  email: "",
  customerUserId: null,
  locale: "en",
  lines: [],
  shipTo: null,
  subtotalCents: 0,
  shippingCents: 0,
  discountCents: 0,
  manualDiscountCents: 0,
  manualDiscountReason: null,
  vatCents: 0,
  netCents: 0,
  totalCents: 0,
  paidCents: 0,
  walletAppliedCents: 0,
  couponCode: null,
  createdAt: "2026-12-19T06:10:00.000Z",
  paidAt: null,
  closedAt: null,
  cancelledAt: null,
  expiresAt: null,
  effectiveAt: null,
  estimatedDeliveryAt: null,
  handedOverAt: null,
  handedOverTo: null,
  handedOverByUserId: null,
  trackingCode: null,
  shippingMethodTitle: null,
  shippingCourier: null,
  invoiceNumber: null,
  consentMethod: null,
  consentAcceptedAt: null,
  consentDocVersion: null,
  consentChannel: null,
  consentRecordedByUserId: null,
  notificationsSuppressed: false,
  suppressionReason: null,
  priceLocked: false,
  priceLockedBy: null,
  referrerUserId: null,
  refundSupported: false,
  refunds: [],
  version: 1,
  workflowVersion: 7,
  events: [],
  ...more,
});

const NOW = "2026-12-20T08:00:00.000Z";

type Refund = Order["refunds"][number];
const refund = (id: string, amountCents: number, more: Partial<Refund>): Refund => ({
  id,
  amountCents,
  at: "2026-12-11T09:00:00.000Z",
  currency: "IRT",
  destination: "original_method",
  failureReason: null,
  method: { key: "card", label: "Bank card" },
  outcome: "SUCCEEDED",
  recordedByActorId: null,
  reference: null,
  resolvedByActorId: null,
  source: "GATEWAY",
  status: "succeeded",
  transactionId: null,
  ...more,
});

/** Invented orders and people: nothing here is anybody's. */
const seedOrders = (): Order[] => [
  order("ord_1", "QK-10482", "paid", {
    email: "negar@example.test",
    customerUserId: "usr_negar",
    shipTo: address("Negar", "Rezaei"),
    lines: [
      line("line_1", "Walnut side table", 1_250_000, { reference: "REF-1048" }),
      line("line_2", "Linen lampshade", 450_000, { reference: "REF-0877" }),
    ],
    subtotalCents: 1_700_000,
    shippingCents: 140_000,
    discountCents: 170_000,
    couponCode: "WELCOME",
    vatCents: 151_818,
    netCents: 1_518_182,
    totalCents: 1_670_000,
    paidCents: 1_670_000,
    paidAt: "2026-12-19T07:25:00.000Z",
    invoiceNumber: "INV-2026-000812",
    shippingMethodTitle: "Store courier",
    deliverySlot: { date: "2026-12-24", startTime: "16:00", endTime: "20:00" },
    deliveryFormAnswers: [
      { key: "who", label: "If you are out, who may take it?", type: "text", value: "The doorman" },
    ],
    refundSupported: true,
    events: [
      {
        type: "pending_payment",
        message: "Order placed.",
        note: null,
        createdAt: "2026-12-19T06:10:00.000Z",
      },
      { type: "paid", message: null, note: null, createdAt: "2026-12-19T07:25:00.000Z" },
    ],
  }),
  order("ord_2", "QK-10481", "pending_payment", {
    paymentStatus: "PARTIALLY_PAID",
    email: "hossein@example.test",
    customerUserId: "usr_hossein",
    shipTo: address("Hossein", "Moradi", { city: "Shiraz", province: "Fars" }),
    lines: [
      line("line_3", "Oak bookshelf", 2_400_000, { reference: "REF-1301" }),
      line("line_4", "Assembly at home", 200_000, { kind: "SERVICE" }),
    ],
    subtotalCents: 2_600_000,
    vatCents: 236_364,
    netCents: 2_363_636,
    totalCents: 2_600_000,
    paidCents: 1_300_000,
    createdAt: "2026-12-19T05:45:00.000Z",
    notificationsSuppressed: true,
    suppressionReason: "The customer asked not to",
  }),
  order("ord_draft", "DRAFT-2041", "draft", {
    paymentStatus: "PENDING",
    email: "reza@example.test",
    customerUserId: "usr_reza",
    shipTo: address("Reza", "Akbari"),
    lines: [
      line("line_10", "Walnut side table", 1_250_000, { reference: "REF-1048" }),
      line("line_11", "Engraving", 90_000, {
        kind: "SERVICE",
        origin: "free",
        productEntryId: null,
        reason: "Asked for on the phone",
      }),
    ],
    subtotalCents: 1_340_000,
    discountCents: 40_000,
    manualDiscountCents: 40_000,
    manualDiscountReason: "Agreed on the phone",
    vatCents: 118_182,
    netCents: 1_181_818,
    totalCents: 1_300_000,
    createdAt: "2026-12-18T08:00:00.000Z",
    expiresAt: "2026-12-22T08:00:00.000Z",
    version: 5,
  }),
  order("ord_7", "QK-10470", "at_workshop", {
    email: "sara@example.test",
    customerUserId: "usr_sara",
    shipTo: address("Sara", "Mohammadi"),
    lines: [line("line_7", "Engraved ring", 640_000)],
    subtotalCents: 640_000,
    totalCents: 640_000,
    paidCents: 640_000,
    createdAt: "2026-12-17T08:00:00.000Z",
  }),
  order("ord_3", "QK-10459", "delivered", {
    email: "reza@example.test",
    customerUserId: "usr_reza",
    shipTo: address("Reza", "Akbari"),
    lines: [line("line_5", "Copper kettle", 780_000)],
    subtotalCents: 780_000,
    totalCents: 780_000,
    paidCents: 780_000,
    handedOverAt: "2026-12-16T12:30:00.000Z",
    handedOverTo: "A neighbour",
    createdAt: "2026-12-14T08:00:00.000Z",
  }),
  order("ord_5", "QK-10440", "cancelled", {
    paymentStatus: "PENDING",
    email: "guest@example.test",
    lines: [line("line_6", "Glass vase", 960_000)],
    subtotalCents: 960_000,
    totalCents: 960_000,
    createdAt: "2026-12-12T08:00:00.000Z",
    cancelledAt: "2026-12-14T08:00:00.000Z",
  }),
  order("ord_4", "QK-10377", "delivered", {
    email: "negar@example.test",
    customerUserId: "usr_negar",
    shipTo: address("Negar", "Rezaei"),
    lines: [line("line_8", "Wool rug", 2_190_000)],
    subtotalCents: 2_190_000,
    totalCents: 2_190_000,
    paidCents: 2_190_000,
    createdAt: "2026-11-23T08:00:00.000Z",
    closedAt: "2026-12-10T08:00:00.000Z",
  }),
  // Paid twice, and then a line came off it: part goes back through the gateway.
  order("ord_over", "QK-10466", "paid", {
    email: null,
    phone: "+989120000002",
    shipTo: address("Maryam", "Hosseini", { phone: "+989120000002" }),
    lines: [line("line_20", "Stone bowl", 1_110_000, { reference: "REF-0957" })],
    subtotalCents: 1_110_000,
    shippingCents: 140_000,
    totalCents: 1_250_000,
    paidCents: 1_600_000,
    paidAt: "2026-12-16T08:10:00.000Z",
    createdAt: "2026-12-16T08:00:00.000Z",
    refundSupported: true,
    shippingMethodTitle: "Store courier",
    deliverySlot: { date: "2026-12-24", startTime: "09:00", endTime: "12:00" },
    settlement: {
      owedCents: 0,
      refundableCents: 350_000,
      gatewayRefundableCents: 300_000,
      handReturnableCents: 50_000,
    },
    moneyByHand: { heldCents: 1_300_000, dueCents: 50_000 },
  }),
  // Money is still to be given back by hand, and one refund was never answered.
  order("ord_due", "QK-10290", "delivered", {
    email: "ali@example.test",
    shipTo: address("Ali", "Nouri"),
    lines: [line("line_21", "Oak desk", 2_400_000)],
    subtotalCents: 2_400_000,
    totalCents: 2_400_000,
    paidCents: 2_400_000,
    refundedCents: 500_000,
    paidAt: "2026-11-09T08:10:00.000Z",
    createdAt: "2026-11-09T08:00:00.000Z",
    refundSupported: true,
    moneyByHand: { heldCents: 200_000, dueCents: 200_000 },
    refunds: [
      refund("rfd_1", 380_000, { reference: "refund-ref-1" }),
      refund("rfd_2", 640_000, {
        outcome: "FAILED",
        status: "failed",
        source: null,
        failureReason: "The card has expired.",
      }),
      refund("rfd_3", 640_000, { outcome: "ERROR", status: "pending", source: null }),
      refund("rfd_4", 120_000, {
        method: { key: "cash", label: "Cash" },
        destination: "other_method",
        source: "BY_HAND",
        transactionId: "txn_cash",
      }),
    ],
  }),
];

const seedLinks = (): Record<string, Link[]> => ({
  ord_2: [
    {
      id: "link_live",
      amountCents: 1_300_000,
      status: "live",
      useCount: 2,
      createdAt: "2026-12-19T08:00:00.000Z",
      expiresAt: "2026-12-26T08:00:00.000Z",
      revokedAt: null,
      usedAt: null,
    },
    {
      id: "link_old",
      amountCents: 2_600_000,
      status: "amount_changed",
      useCount: 0,
      createdAt: "2026-12-19T06:00:00.000Z",
      expiresAt: "2026-12-24T08:00:00.000Z",
      revokedAt: null,
      usedAt: null,
    },
  ],
});

const operator = { id: "usr_sara", displayName: "Sara Mohammadi", avatarUrl: null, deleted: false };

const reopened = (id: string, reason: string, closedAt: string): Reopen => ({
  id,
  reason,
  closedAt,
  actorId: operator.id,
  actor: operator,
  createdAt: "2026-12-09T08:00:00.000Z",
});

const seedReopens = (): Record<string, Reopen[]> => ({
  ord_4: [reopened("reo_1", "The invoice address was wrong", "2026-12-01T08:00:00.000Z")],
});

const document = (id: string, documentNumber: string, more: Partial<Document>): Document => ({
  id,
  documentNumber,
  kind: "INVOICE",
  orderId: null,
  orderNumber: null,
  buyerName: null,
  currency: "IRT",
  netMinor: 0,
  taxMinor: 0,
  grossMinor: 0,
  issuedAt: "2026-12-19T07:25:00.000Z",
  effectiveAt: "2026-12-19T07:25:00.000Z",
  reversesDocumentId: null,
  reversesDocumentNumber: null,
  ...more,
});

const seedDocuments = (): Document[] => [
  document("doc_1", "INV-2026-000812", {
    orderId: "ord_1",
    orderNumber: "QK-10482",
    buyerName: "Negar Rezaei",
    netMinor: 1_518_182,
    taxMinor: 151_818,
    grossMinor: 1_670_000,
  }),
  document("doc_2", "INV-2026-000790", {
    orderId: "ord_4",
    orderNumber: "QK-10377",
    buyerName: "Negar Rezaei",
    netMinor: 1_990_909,
    taxMinor: 199_091,
    grossMinor: 2_190_000,
    issuedAt: "2026-11-23T09:00:00.000Z",
    effectiveAt: "2026-11-23T09:00:00.000Z",
  }),
  document("doc_3", "CN-2026-000031", {
    kind: "CREDIT_NOTE",
    orderId: "ord_4",
    orderNumber: "QK-10377",
    buyerName: "Negar Rezaei",
    netMinor: -90_909,
    taxMinor: -9_091,
    grossMinor: -100_000,
    issuedAt: "2026-11-30T09:00:00.000Z",
    effectiveAt: "2026-11-30T09:00:00.000Z",
    reversesDocumentId: "doc_2",
    reversesDocumentNumber: "INV-2026-000790",
  }),
];

/** The files made of each document so far. */
const seedRenders = (): Record<string, Render[]> => ({
  doc_1: [
    {
      id: "ren_1",
      locale: "fa",
      calendar: "persian",
      status: "READY",
      attemptCount: 1,
      renderedAt: "2026-12-19T07:26:00.000Z",
      sizeBytes: 48_200,
    },
    {
      id: "ren_2",
      locale: "en",
      calendar: "persian",
      status: "FAILED",
      attemptCount: 3,
      renderedAt: null,
      sizeBytes: null,
    },
  ],
});

/** A document as it was printed, with what its order had on it that day. */
const pageOf = (
  one: Document,
  every: readonly Document[],
  renders: Render[],
  from: Order | undefined,
): DocumentPage => ({
  ...one,
  dueAt: one.issuedAt,
  discountMinor: 0,
  shippingMinor: 0,
  paymentReference: null,
  reasonKey: null,
  reasonNote: null,
  reverseCharge: false,
  taxNoteKey: null,
  taxBreakdown: [],
  seller: {
    legalName: "Sample Store",
    registrationNumber: "000000",
    vatNumber: null,
    address: "1 Example Street",
    city: "Tehran",
    postalCode: "1234567890",
    countryCode: "IR",
  },
  buyer: {
    name: one.buyerName,
    email: from?.email ?? null,
    phone: from?.shipTo?.phone ?? null,
    address: from?.shipTo?.address1 ?? null,
    city: from?.shipTo?.city ?? null,
    postalCode: from?.shipTo?.zip ?? null,
    countryCode: "IR",
    vatNumber: null,
  },
  lines: [
    {
      title: from?.lines[0]?.title ?? "Correction",
      reference: from?.lines[0]?.reference ?? null,
      quantity: 1,
      unit: "piece",
      unitPriceMinor: one.grossMinor,
      netMinor: one.netMinor,
      taxMinor: one.taxMinor,
      grossMinor: one.grossMinor,
    },
  ],
  creditNotes: every
    .filter(({ reversesDocumentId }) => reversesDocumentId === one.id)
    .map(({ id, documentNumber, grossMinor, issuedAt }) => ({
      id,
      documentNumber,
      grossMinor,
      issuedAt,
    })),
  renders,
});

/** Answered with every other remark, by the one operation there is for them. */
export const orderRemarks: readonly Remark[] = [
  {
    id: "rem_1",
    targetType: "order",
    targetId: "ord_1",
    body: "The customer asked us to call before sending.",
    authorId: operator.id,
    author: operator,
    isPinned: false,
    parentId: null,
    threadRootId: null,
    createdAt: "2026-12-19T07:32:00.000Z",
    updatedAt: "2026-12-19T07:32:00.000Z",
  },
];

export function orderAnswers(): FixtureAnswer[] {
  let orders = seedOrders();
  const { states, transitions } = seedWorkflow();
  /** The payments already recorded, by the key each was sent with. */
  const recorded = new Map<string, unknown>();
  let made = 0;
  const links = seedLinks();
  const reopens = seedReopens();
  const documents = seedDocuments();
  const renders = seedRenders();

  const missing = () => refuse(404, "NOT_FOUND", "order.not_found", "There is no such order.");
  const noDocument = () =>
    refuse(404, "NOT_FOUND", "fiscal.document_not_found", "There is no such document.");
  const find = (id: string | undefined) => orders.find((one) => one.id === id);
  /** Only the read of one order says who took the goods, and whether its money can go back. */
  const listed = (one: Order): Row<"listOrders", "orders"> => {
    const { refunds: _refunds, events, ...row } = one;
    delete row.settlement;
    delete row.moneyByHand;
    delete row.handedOverTo;
    delete row.handedOverByUserId;
    delete row.refundSupported;
    delete row.customerUserId;
    delete row.consentAcceptedAt;
    delete row.consentDocVersion;
    delete row.consentChannel;
    delete row.consentRecordedByUserId;
    // What an operator wrote on a step is on the order's own page alone.
    return { ...row, events: events?.map(({ note: _note, ...event }) => event) };
  };
  const keep = (next: Order) => {
    orders = orders.map((one) => (one.id === next.id ? next : one));
    return listed(next);
  };
  const owedOn = (one: Order) => Math.max(0, one.totalCents - (one.paidCents ?? 0));
  /** An order as its own page reads it, with its money settled. */
  const settled = (one: Order): Order => ({
    ...one,
    settlement: one.settlement ?? {
      owedCents: one.cancelledAt ? 0 : owedOn(one),
      refundableCents: 0,
      gatewayRefundableCents: 0,
      handReturnableCents: 0,
    },
    moneyByHand: one.moneyByHand ?? { heldCents: 0, dueCents: 0 },
  });
  const refuseIt = (key: string, message: string) => refuse(409, "CONFLICT", key, message);
  /** One order changed, or the refusal that says why not. */
  const change = (
    id: string | undefined,
    how: (found: Order) => Partial<Order> | ReturnType<typeof refuse>,
  ) => {
    const found = find(id);
    if (!found) return missing();
    const result = how(found);
    if ("ok" in result) return result;
    return ok({ order: keep({ ...found, ...result }) });
  };

  /** The same, for the one write that answers the order as its own page reads it. */
  const whole = (id: string | undefined, how: (order: Order) => Partial<Order>) => {
    const answer = change(id, how);
    return "order" in (answer.body as object) ? ok({ order: find(id) }) : answer;
  };

  return [
    ...deskAnswers({
      find,
      keep,
      listed,
      missing,
      add: (more) => {
        const next = order("", "", "draft", { ...more, createdAt: NOW });
        orders = [next, ...orders];
        return next;
      },
    }),
    [
      listOrders,
      (request) => {
        const { status } = request.query;
        const asked = orders.filter((one) => !status || one.status === status);
        return paged("orders", asked.map(listed), request);
      },
    ],
    [
      getOrder,
      ({ params }) => {
        const found = find(params.id);
        if (!found) return missing();
        const availableMoves = transitions
          .filter(
            ({ fromKey, toKey, allowAdmin }) => fromKey === found.status && toKey && allowAdmin,
          )
          .map(({ key, label, localizedLabel, labelKey, toKey }) => ({
            key,
            label: label ?? toKey!,
            localizedLabel: localizedLabel ?? label ?? toKey!,
            labelKey: labelKey ?? null,
            status: toKey!,
          }));
        const payment =
          found.paymentStatus === "PAID"
            ? {
                id: `pay_${found.id}`,
                trackingCode: `TRK-${found.orderNumber}`,
                status: "PAID",
                providerKey: "zarinpal",
                methodKey: null,
              }
            : null;
        return ok({ order: settled(found), availableMoves, payment });
      },
    ],
    [
      listOrderPaymentLinks,
      ({ params }) => (find(params.id) ? ok({ links: links[params.id!] ?? [] }) : missing()),
    ],
    [listOrderReopens, (request) => paged("reopens", reopens[request.params.id!] ?? [], request)],
    [
      updateOrderStatus,
      ({ params, body }) =>
        change(params.id, (found) => {
          if (body.expectedState && body.expectedState !== found.status) {
            return refuseIt(
              "common.changed_since_read",
              "This order has changed since you read it.",
            );
          }
          const move = transitions.find(
            ({ fromKey, toKey }) => fromKey === found.status && toKey === body.status,
          );
          if (!move || !move.allowAdmin) {
            return refuseIt(
              "order.invalid_status_transition",
              "This order cannot go to that state from where it is.",
            );
          }
          // An operator cancelling somebody's order says why.
          const why = typeof body.reason === "string" ? body.reason.trim() : "";
          if (move.guardKeys?.includes("guard.customer_confirmed") && !why) {
            return refuse(
              422,
              "VALIDATION_FAILED",
              "order.cancel_reason_required",
              "Say why the order is cancelled.",
            );
          }
          return {
            status: move.toKey!,
            ...(move.toKey === "cancelled" && { cancelledAt: NOW }),
            trackingCode: (body.trackingCode as string | undefined) ?? found.trackingCode,
            estimatedDeliveryAt:
              (body.estimatedDeliveryAt as string | undefined) ?? found.estimatedDeliveryAt,
            events: [
              ...(found.events ?? []),
              {
                type: move.toKey!,
                message: null,
                note: (body.note as string | undefined) ?? null,
                createdAt: NOW,
              },
            ],
          };
        }),
    ],
    [
      handoverOrder,
      ({ params, body }) =>
        whole(params.id, () => ({
          handedOverTo: String(body.handedOverTo),
          handedOverAt: (body.handedOverAt as string | undefined) ?? NOW,
          handedOverByUserId: operator.id,
        })),
    ],
    [
      refundOrder,
      ({ params }) =>
        change(params.id, (found) =>
          found.paymentStatus === "PAID"
            ? { status: "refunded", paymentStatus: "REFUNDED", refundSupported: false }
            : refuse(422, "VALIDATION_FAILED", "order.only_paid_refundable", "It is not paid."),
        ),
    ],
    [
      refundOrderExcess,
      ({ params }) => {
        const found = find(params.id);
        if (!found) return missing();
        const { settlement } = settled(found);
        const amountCents = settlement?.gatewayRefundableCents ?? 0;
        if (!settlement || amountCents === 0)
          return refuseIt("order_payment.no_excess_held", "There is nothing to give back.");
        const left = {
          ...settlement,
          gatewayRefundableCents: 0,
          refundableCents: settlement.refundableCents - amountCents,
        };
        keep({ ...found, settlement: left });
        return ok({ amountCents, settlement: left, status: found.paymentStatus });
      },
    ],
    [
      recordOrderPaymentReturn,
      ({ params, body }) => {
        const found = find(params.id);
        if (!found) return missing();
        const key = String(body.idempotencyKey ?? "");
        if (key && recorded.has(key)) return ok(recorded.get(key), 201);
        const amountCents = Number(body.amountCents);
        const held = found.moneyByHand?.heldCents ?? 0;
        if (amountCents > held) {
          return refuse(
            422,
            "VALIDATION_FAILED",
            "order_payment.return_exceeds_held",
            "No more than that is held.",
          );
        }
        const less = (cents = 0) => Math.max(0, cents - amountCents);
        const { settlement } = settled(found);
        keep({
          ...found,
          moneyByHand: {
            heldCents: held - amountCents,
            dueCents: less(found.moneyByHand?.dueCents),
          },
          settlement: settlement && {
            ...settlement,
            handReturnableCents: less(settlement.handReturnableCents),
            refundableCents: less(settlement.refundableCents),
          },
        });
        const answer = {
          transactionId: `txn_back_${recorded.size + 1}`,
          paidCents: found.paidCents ?? 0,
          status: found.paymentStatus,
        };
        if (key) recorded.set(key, answer);
        return ok(answer, 201);
      },
    ],
    [
      listOrderDeliveries,
      (request) => {
        // The samples are due on the first day asked about, whenever that is.
        const day = String(request.query.from);
        const rows = orders.flatMap((one): Row<"listOrderDeliveries", "deliveries">[] =>
          one.deliverySlot
            ? [
                {
                  date: day,
                  startTime: one.deliverySlot.startTime,
                  endTime: one.deliverySlot.endTime,
                  slotId: "slt_morning",
                  slotLabel: "Morning",
                  methodId: "mth_courier",
                  methodTitle: "Store courier",
                  recipient: one.shipTo ? `${one.shipTo.firstName} ${one.shipTo.lastName}` : null,
                  phone: one.shipTo?.phone ?? null,
                  secondPhone: one.shipTo?.secondPhone ?? null,
                  address: one.shipTo?.address1 ?? null,
                  city: one.shipTo?.city ?? null,
                  cityName: one.shipTo?.cityName ?? null,
                  provinceName: one.shipTo?.provinceName ?? null,
                  divisionId: one.shipTo?.divisionId ?? null,
                  latitude: one.shipTo?.latitude ?? null,
                  longitude: one.shipTo?.longitude ?? null,
                  order: {
                    id: one.id,
                    orderNumber: one.orderNumber,
                    status: one.status,
                    paymentStatus: one.paymentStatus,
                  },
                },
              ]
            : [],
        );
        return paged("deliveries", rows, request);
      },
    ],
    [
      closeOrder,
      ({ params }) =>
        change(params.id, (found) =>
          states.find(({ key }) => key === found.status)?.isTerminal
            ? { closedAt: NOW }
            : refuseIt("order_close.not_finished", "Only a finished order can be closed."),
        ),
    ],
    [
      reopenOrder,
      ({ params, body }) =>
        change(params.id, (found) => {
          if (!found.closedAt) return refuseIt("order_close.not_closed", "It is not closed.");
          const own = reopens[found.id] ?? [];
          reopens[found.id] = [
            reopened(`reo_${own.length + 10}`, String(body.reason), found.closedAt),
            ...own,
          ];
          return { closedAt: null };
        }),
    ],
    [
      getOrderEditPolicy,
      ({ params }) => {
        const found = find(params.id);
        if (!found) return missing();
        const state = states.find(({ key }) => key === found.status);
        const refusedBecause = found.closedAt
          ? "order_close.edit_closed"
          : state?.isEntry
            ? "order_desk.edit_draft"
            : state?.isTerminal
              ? "order_desk.edit_terminal"
              : null;
        const free = refusedBecause === null && !state?.fulfilled;
        return ok({
          policy: {
            mayEditLines: free,
            mayEditAddress: free,
            amountChangesNeedSettlement: Boolean(state?.paid),
            stockFollows: Boolean(state?.stockCommitted),
            refusedBecause,
            amountChangesRefusedBecause:
              refusedBecause ?? (found.invoiceNumber ? "order_desk.edit_invoiced" : null),
          },
          settlement: {
            owedCents: owedOn(found),
            refundableCents: 0,
            gatewayRefundableCents: 0,
            handReturnableCents: 0,
          },
        } satisfies Answer<"getOrderEditPolicy">);
      },
    ],
    [
      releaseOrderCoupon,
      ({ params }) => {
        const found = find(params.id);
        if (!found || found.couponCode !== params.code) return missing();
        const restoredCents = found.discountCents ?? 0;
        const next = keep({
          ...found,
          couponCode: null,
          discountCents: 0,
          totalCents: found.totalCents + restoredCents,
        });
        return ok({ order: next, restoredCents });
      },
    ],
    [
      mintOrderPaymentLink,
      ({ params, body }) => {
        const found = find(params.id);
        if (!found) return missing();
        made += 1;
        const own = links[found.id] ?? [];
        const link: Link = {
          id: `link_new_${made}`,
          amountCents: owedOn(found),
          status: "live",
          useCount: 0,
          createdAt: NOW,
          expiresAt: "2026-12-27T08:00:00.000Z",
          revokedAt: null,
          usedAt: null,
        };
        links[found.id] = [
          link,
          ...own.map((one) =>
            body.replaceExisting ? { ...one, status: "revoked", revokedAt: NOW } : one,
          ),
        ];
        const { id, amountCents = 0, expiresAt } = link;
        return ok(
          {
            link: {
              id,
              amountCents,
              expiresAt,
              token: `example-token-${made}`,
              url: `https://shop.example.test/pay/example-token-${made}`,
            },
          },
          201,
        );
      },
    ],
    [
      revokeOrderPaymentLink,
      ({ params }) => {
        const own = links[params.id!] ?? [];
        if (!own.some(({ id }) => id === params.linkId)) return missing();
        links[params.id!] = own.map((one) =>
          one.id === params.linkId ? { ...one, status: "revoked", revokedAt: NOW } : one,
        );
        return ok({ links: links[params.id!] });
      },
    ],
    [
      recordOrderPayment,
      ({ params, body }) => {
        const found = find(params.id);
        if (!found) return missing();
        const key = String(body.idempotencyKey ?? "");
        if (key && recorded.has(key)) return ok(recorded.get(key), 201);
        const amountCents = Number(body.amountCents);
        if (amountCents > owedOn(found)) {
          return refuse(
            422,
            "VALIDATION_FAILED",
            "order_desk.payment_exceeds_owed",
            "That is more than is owed.",
          );
        }
        const paidCents = (found.paidCents ?? 0) + amountCents;
        const status = paidCents >= found.totalCents ? "PAID" : "PARTIALLY_PAID";
        keep({
          ...found,
          paidCents,
          paymentStatus: status,
          status: status === "PAID" ? "paid" : found.status,
        });
        const answer = { transactionId: `txn_${recorded.size + 1}`, paidCents, status };
        if (key) recorded.set(key, answer);
        return ok(answer, 201);
      },
    ],
    [
      listFiscalDocuments,
      (request) => {
        const { orderId, kind } = request.query;
        const asked = documents.filter(
          (one) => (!orderId || one.orderId === orderId) && (!kind || one.kind === kind),
        );
        return paged("documents", asked, request);
      },
    ],
    [
      getFiscalDocument,
      ({ params }) => {
        const found = documents.find(({ id }) => id === params.id);
        if (!found) return noDocument();
        const own = renders[found.id] ?? [];
        return ok({ document: pageOf(found, documents, own, find(found.orderId ?? "")) });
      },
    ],
    [
      downloadFiscalDocumentPdf,
      ({ params }) => {
        const found = documents.find(({ id }) => id === params.id);
        return found
          ? file(`${found.documentNumber}.pdf`, "%PDF-1.4 sample", "application/pdf")
          : noDocument();
      },
    ],
    [
      renderFiscalDocument,
      ({ params, body, locale }) => {
        const found = documents.find(({ id }) => id === params.id);
        if (!found) return noDocument();
        const wanted = String(body.locale ?? locale);
        const own = renders[found.id] ?? [];
        const known = own.find((one) => one.locale === wanted);
        if (known?.status === "READY") return ok({ render: known });
        const render: Render = {
          id: known?.id ?? `ren_${found.id}_${wanted}`,
          locale: wanted,
          calendar: "persian",
          status: "PENDING",
          attemptCount: known?.attemptCount ?? 0,
          renderedAt: null,
          sizeBytes: null,
        };
        renders[found.id] = [...own.filter((one) => one !== known), render];
        return ok({ render }, 202);
      },
    ],
  ];
}
