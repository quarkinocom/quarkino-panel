import {
  abandonOrderDraft,
  addOrderDraftFreeLine,
  addOrderDraftLine,
  addOrderLine,
  attachOrderDraftCoupon,
  correctOrderAddress,
  createDeskCustomer,
  createOrderDraft,
  detachOrderDraftCoupon,
  finaliseOrderDraft,
  getOrderDraft,
  listDeskCustomerAddresses,
  listOrderDraftShippingOptions,
  lookupDeskCustomers,
  lookupDeskPieces,
  overrideOrderDraftLinePrice,
  removeOrderDraftAdjustment,
  removeOrderDraftLine,
  removeOrderLine,
  setOrderDraftAddress,
  setOrderDraftAdjustment,
  setOrderDraftPriceLock,
  setOrderDraftProvenance,
  setOrderDraftShipping,
  setOrderDraftSuppression,
} from "../generated/quarkino-operations.ts";
import type { Operation } from "../operations.ts";
import type { Answer, Row } from "../shapes.ts";
import { ok, refuse, type FixtureAnswer, type FixtureRequest } from "./screen-answers.ts";

type Order = Answer<"getOrder">["order"];
type Listed = Row<"listOrders", "orders">;
type Line = Order["lines"][number];
type Address = NonNullable<Order["shipTo"]>;
type Customer = Answer<"lookupDeskCustomers">["customers"][number];
type Piece = Answer<"lookupDeskPieces">["pieces"][number];
type Method = Row<"listShippingMethods", "methods">;

const CUSTOMERS: readonly Customer[] = [
  {
    userId: "usr_negar",
    email: "negar@example.test",
    firstName: "Negar",
    lastName: "Rezaei",
    phone: "+989120000000",
    orderCount: 2,
    lastOrderAt: "2026-12-19T06:10:00.000Z",
  },
  {
    userId: "usr_reza",
    email: "reza@example.test",
    firstName: "Reza",
    lastName: "Akbari",
    phone: null,
    orderCount: 1,
    lastOrderAt: "2026-12-14T08:00:00.000Z",
  },
];

const PIECES: readonly Piece[] = [
  {
    productEntryId: "prd_lamp",
    title: "Brass desk lamp",
    reference: "REF-0912",
    kind: "PHYSICAL",
    currency: "IRT",
    unitPriceCents: 890_000,
    sellable: true,
    availability: "in_stock",
    heldBy: null,
    heldUntil: null,
    status: "PUBLISHED",
    variants: [],
  },
  {
    productEntryId: "prd_ring",
    title: "Silver ring",
    reference: "REF-0913",
    kind: "PHYSICAL",
    currency: "IRT",
    unitPriceCents: 640_000,
    sellable: true,
    availability: "in_stock",
    heldBy: null,
    heldUntil: null,
    status: "PUBLISHED",
    variants: [
      {
        productUnitId: "unit_ring_54",
        options: { size: "54" },
        availability: "in_stock",
        code: "RING-54",
        unitPriceCents: 640_000,
      },
      {
        productUnitId: "unit_ring_56",
        options: { size: "56" },
        availability: "in_stock",
        code: "RING-56",
        unitPriceCents: 660_000,
      },
    ],
  },
  {
    productEntryId: "prd_clock",
    title: "Brass wall clock",
    reference: "REF-0914",
    kind: "PHYSICAL",
    currency: "IRT",
    unitPriceCents: 1_120_000,
    sellable: false,
    availability: "sold",
    heldBy: null,
    heldUntil: null,
    status: "PUBLISHED",
    variants: [],
  },
];

const method = (id: string, title: string, sortOrder: number, requiresSlot: boolean): Method => ({
  id,
  key: id,
  title,
  sortOrder,
  requiresSlot,
  enabled: true,
  deliveryType: "HOME_DELIVERY",
});
const METHODS: readonly Method[] = [
  method("mth_courier", "Store courier", 10, true),
  method("mth_post", "Standard post", 20, false),
];
const FEE = 140_000;

/** The orders themselves, which the desk and the order's own page both change. */
export interface OrderBook {
  find(id: string | undefined): Order | undefined;
  /** Gives back what a write answers, which is less than the read of one order. */
  keep(order: Order): Listed;
  listed(order: Order): Listed;
  add(more: Partial<Order>): Order;
  missing(): ReturnType<typeof refuse>;
}

const priceOf = (line: Line) =>
  (line.overriddenUnitPriceCents ?? line.unitPriceCents) * (line.quantity ?? 1);

/** What the server does at every read and every change of a draft. */
function composed(order: Order): Order {
  const subtotalCents = order.lines.reduce((sum, line) => sum + priceOf(line), 0);
  const manual = order.manualDiscountCents ?? 0;
  const coupon = order.couponCode ? Math.round(subtotalCents / 10) : 0;
  const discountCents = Math.min(subtotalCents, manual + coupon);
  const totalCents = subtotalCents - discountCents + (order.shippingCents ?? 0);
  const vatCents = Math.round(totalCents / 11);
  return {
    ...order,
    subtotalCents,
    discountCents,
    totalCents,
    vatCents,
    netCents: totalCents - vatCents,
  };
}

/** Everything the order desk does: drafts, and lines on an order that was placed. */
export function deskAnswers({ find, keep, listed, add, missing }: OrderBook): FixtureAnswer[] {
  const customers = [...CUSTOMERS];
  let made = 0;
  let placed = 10_482;

  const invalid = (key: string, message: string) => refuse(422, "VALIDATION_FAILED", key, message);
  const lineOf = (body: FixtureRequest["body"]): Line | null => {
    const piece = PIECES.find(({ productEntryId }) => productEntryId === body.productEntryId);
    if (!piece?.sellable) return null;
    const unit = piece.variants?.find(({ productUnitId }) => productUnitId === body.productUnitId);
    made += 1;
    const quantity = Number(body.quantity ?? 1);
    const unitPriceCents = Number(
      body.unitPriceCents ?? unit?.unitPriceCents ?? piece.unitPriceCents ?? 0,
    );
    return {
      id: `line_new_${made}`,
      title: (body.title as string | undefined) ?? piece.title,
      reference: piece.reference,
      kind: piece.kind,
      productEntryId: piece.productEntryId,
      quantity,
      unitPriceCents,
      lineTotalCents: quantity * unitPriceCents,
      overriddenUnitPriceCents: null,
      origin: "catalogue",
    };
  };
  const taken = () =>
    refuse(409, "CONFLICT", "order_desk.piece_taken", "Somebody else has this piece.");

  /** One change to a draft: its amounts are made again and its version moves on. */
  const onDraft = (
    operation: Operation,
    how: (draft: Order, request: FixtureRequest) => Partial<Order> | ReturnType<typeof refuse>,
    status = 200,
  ): FixtureAnswer => [
    operation,
    (request) => {
      const draft = find(request.params.id);
      if (draft?.status !== "draft") return missing();
      const result = how(draft, request);
      if ("ok" in result) return result;
      const next = composed({ ...draft, ...result, version: (draft.version ?? 0) + 1 });
      // Every change but the last two prices the draft again, and says what fell away.
      const repriced = operation !== abandonOrderDraft && operation !== finaliseOrderDraft;
      return ok(
        { order: keep(next), ...(repriced && { couponsDropped: [], problems: [] }) },
        status,
      );
    },
  ];
  const onOrder = (
    operation: Operation,
    how: (order: Order, request: FixtureRequest) => Partial<Order> | ReturnType<typeof refuse>,
    status = 200,
  ): FixtureAnswer => [
    operation,
    (request) => {
      const order = find(request.params.id);
      if (!order) return missing();
      const result = how(order, request);
      if ("ok" in result) return result;
      const next = { ...order, ...result };
      const changed = result.lines ? composed(next) : next;
      const over = changed.totalCents - (changed.paidCents ?? 0);
      return ok(
        {
          order: keep(changed),
          settlement: {
            owedCents: Math.max(0, over),
            refundableCents: Math.max(0, -over),
            gatewayRefundableCents: Math.max(0, -over),
            handReturnableCents: 0,
          },
        },
        status,
      );
    },
  ];
  const shipTo = ({ body }: FixtureRequest) => ({
    shipTo: (body.address as Address | null) ?? null,
  });

  return [
    [
      lookupDeskCustomers,
      ({ query }) => {
        const wanted = (query.q ?? "").toLowerCase();
        return ok({
          customers: customers.filter((one) => JSON.stringify(one).toLowerCase().includes(wanted)),
        });
      },
    ],
    [
      lookupDeskPieces,
      ({ query }) => {
        const wanted = (query.q ?? "").toLowerCase();
        return ok({
          pieces: PIECES.filter(({ title, reference }) =>
            `${title} ${reference}`.toLowerCase().includes(wanted),
          ),
        });
      },
    ],
    [
      listDeskCustomerAddresses,
      ({ params }) =>
        ok({
          addresses:
            params.userId === "usr_negar"
              ? [
                  {
                    id: "adr_1",
                    label: "Home",
                    isDefault: true,
                    firstName: "Negar",
                    lastName: "Rezaei",
                    address1: "12 Example Street",
                    address2: null,
                    city: "Tehran",
                    province: "Tehran",
                    zip: "1234567890",
                    countryCode: "IR",
                    phone: "+989120000000",
                    company: null,
                  },
                ]
              : [],
        }),
    ],
    [
      createDeskCustomer,
      ({ body }) => {
        const email = String(body.email);
        const known = customers.find((one) => one.email === email);
        if (known)
          return ok({ customer: { userId: known.userId, email, phone: known.phone } }, 201);
        made += 1;
        const customer: Customer = {
          userId: `usr_new_${made}`,
          email,
          firstName: (body.firstName as string | null) ?? null,
          lastName: (body.lastName as string | null) ?? null,
          phone: (body.phone as string | null) ?? null,
          orderCount: 0,
          lastOrderAt: null,
        };
        customers.push(customer);
        return ok({ customer: { userId: customer.userId, email, phone: customer.phone } }, 201);
      },
    ],
    [
      createOrderDraft,
      ({ body }) => {
        const lines = (body.lines as FixtureRequest["body"][]).map(lineOf);
        if (lines.includes(null)) return taken();
        made += 1;
        const known = customers.find(({ userId }) => userId === body.userId);
        const draft = composed(
          add({
            id: `ord_draft_${made}`,
            orderNumber: `DRAFT-${2041 + made}`,
            status: "draft",
            paymentStatus: "PENDING",
            email: known?.email ?? String(body.email ?? ""),
            lines: lines as Line[],
            expiresAt: "2026-12-23T08:00:00.000Z",
          }),
        );
        return ok({ order: keep(draft) }, 201);
      },
    ],
    [
      getOrderDraft,
      ({ params }) => {
        const draft = find(params.id);
        return draft?.status === "draft"
          ? ok({ order: listed(composed(draft)), couponsDropped: [], problems: [] })
          : missing();
      },
    ],
    onDraft(
      addOrderDraftLine,
      (draft, { body }) => {
        const line = lineOf(body);
        return line ? { lines: [...draft.lines, line] } : taken();
      },
      201,
    ),
    onDraft(
      addOrderDraftFreeLine,
      (draft, { body }) => {
        made += 1;
        const line: Line = {
          id: `line_new_${made}`,
          title: String(body.title),
          description: (body.description as string | null) ?? null,
          kind: String(body.kind),
          origin: "free",
          productEntryId: null,
          quantity: Number(body.quantity ?? 1),
          reason: String(body.reason),
          taxClassKey: String(body.taxClassKey),
          unitPriceCents: Number(body.unitPriceCents),
          lineTotalCents: Number(body.quantity ?? 1) * Number(body.unitPriceCents),
          overriddenUnitPriceCents: null,
        };
        return { lines: [...draft.lines, line] };
      },
      201,
    ),
    onDraft(removeOrderDraftLine, (draft, { params }) =>
      draft.lines.some(({ id }) => id === params.lineId)
        ? { lines: draft.lines.filter(({ id }) => id !== params.lineId) }
        : missing(),
    ),
    onDraft(overrideOrderDraftLinePrice, (draft, { params, body }) => ({
      lines: draft.lines.map((line) =>
        line.id === params.lineId
          ? {
              ...line,
              overriddenUnitPriceCents: body.unitPriceCents as number | null,
              overrideReason: (body.reason as string | undefined) ?? null,
            }
          : line,
      ),
    })),
    onDraft(setOrderDraftPriceLock, (_draft, { body }) => ({
      priceLocked: body.priceLocked === true,
    })),
    onDraft(setOrderDraftAdjustment, (draft, { body }) => ({
      manualDiscountReason: String(body.reason),
      manualDiscountCents:
        body.percent === undefined
          ? Number(body.amountCents)
          : Math.round(((draft.subtotalCents ?? 0) * Number(body.percent)) / 100),
    })),
    onDraft(removeOrderDraftAdjustment, () => ({
      manualDiscountCents: 0,
      manualDiscountReason: null,
    })),
    onDraft(setOrderDraftAddress, (_draft, request) => shipTo(request)),
    [
      listOrderDraftShippingOptions,
      ({ params }) => {
        const draft = find(params.id);
        if (!draft) return missing();
        return ok({
          needsShipping: true,
          addressMissing: !draft.shipTo,
          unavailableReason: null,
          offers: METHODS.map(({ id, key, title, requiresSlot }) => ({
            methodId: id,
            methodKey: key,
            title,
            amountMinor: FEE,
            currencyCode: draft.currency ?? "IRT",
            requiresSlot,
            requiresAddress: true,
          })),
          pickup: [],
        } satisfies Answer<"listOrderDraftShippingOptions">);
      },
    ],
    onDraft(setOrderDraftShipping, (_draft, { body }) => {
      const chosen = METHODS.find(({ id }) => id === body.shippingMethodId);
      return {
        shippingMethodId: chosen?.id ?? null,
        shippingMethodKey: chosen?.key ?? null,
        shippingMethodTitle: chosen?.title ?? null,
        shippingCents: chosen ? FEE : 0,
      };
    }),
    onDraft(attachOrderDraftCoupon, (_draft, { body }) =>
      body.code === "WELCOME"
        ? { couponCode: "WELCOME" }
        : invalid("coupon.not_found", "There is no such code."),
    ),
    onDraft(detachOrderDraftCoupon, (draft, { params }) =>
      draft.couponCode === params.code ? { couponCode: null } : missing(),
    ),
    onDraft(setOrderDraftProvenance, (draft, { body }) => ({
      effectiveAt:
        body.effectiveAt === undefined ? draft.effectiveAt : (body.effectiveAt as string | null),
      locale: (body.locale as string | undefined) ?? draft.locale,
    })),
    onDraft(setOrderDraftSuppression, (_draft, { body }) => ({
      notificationsSuppressed: body.suppressed === true,
      suppressionReason: body.suppressed ? String(body.reason ?? "") : null,
    })),
    onDraft(abandonOrderDraft, () => ({
      status: "cancelled",
      cancelledAt: "2026-12-20T08:00:00.000Z",
    })),
    onDraft(finaliseOrderDraft, (draft, { body }) => {
      const { channel, docVersion } = body.consent as { channel: string; docVersion: string };
      if (!draft.shippingMethodTitle)
        return invalid("order_desk.shipping_required", "Choose how it is sent first.");
      placed += 1;
      return {
        status: "pending_payment",
        orderNumber: `QK-${placed}`,
        consentMethod: "operator_recorded",
        consentAcceptedAt: "2026-12-20T08:00:00.000Z",
        consentChannel: channel,
        consentDocVersion: docVersion,
        consentRecordedByUserId: "usr_sara",
        expiresAt: null,
      };
    }),
    onOrder(correctOrderAddress, (_order, request) => shipTo(request)),
    onOrder(
      addOrderLine,
      (order, { body }) => {
        const line = lineOf(body);
        return line ? { lines: [...order.lines, line] } : taken();
      },
      201,
    ),
    onOrder(removeOrderLine, (order, { params }) =>
      order.lines.some(({ id }) => id === params.lineId)
        ? { lines: order.lines.filter(({ id }) => id !== params.lineId) }
        : missing(),
    ),
  ];
}
