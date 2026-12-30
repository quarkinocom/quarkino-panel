import { getOrderDraft } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { DialogBinding, RecordBinding } from "@/lib/pages/binding";

import { AbandonDialog, PriceLockDialog, RemoveAdjustmentDialog } from "./draft-confirms";
import { DraftCodes } from "./DraftCodes";
import {
  AdjustmentDialog,
  DraftAddressDialog,
  DraftCouponDialog,
  FinaliseDialog,
  FreeLineDialog,
  LinePriceDialog,
  PieceDialog,
  ProvenanceDialog,
  SuppressionDialog,
} from "./draft-forms";
import { DraftLines } from "./DraftLines";
import {
  addressLine,
  amount,
  customerName,
  day,
  discountOf,
  draftNumber,
  languageWord,
  moment,
  orderTitle,
  stateChip,
  type Order,
} from "./orders";
import { ShippingDialog } from "./ShippingDialog";

/** The page a draft is written on. The server works its amounts out again at every read. */
export const draft: RecordBinding<Order> = {
  kind: "record",
  source: {
    operation: getOrderDraft,
    pick: ({ order }: Answer<"getOrderDraft">) => order,
  },
  title: orderTitle,
  subtitle: (order, reading) =>
    [
      draftNumber(order),
      customerName(order),
      ...(order.expiresAt
        ? [reading.words("draft-expires", { date: moment(order.expiresAt, reading) ?? "" })]
        : []),
    ].join(" · "),
  chips: ({ status, priceLocked }, reading) => [
    stateChip(status, reading),
    ...(priceLocked ? [{ label: reading.words("locked"), tone: "info" as const }] : []),
  ],
  blocks: {
    "lines-and-prices.lines": { kind: "custom", Component: DraftLines },
    "lines-and-prices.totals": {
      kind: "fields",
      rows: {
        subtotal: { value: (o: Order, r) => amount(o.subtotalCents, o.currency, r) },
        discount: { value: discountOf },
        shipping: { value: (o: Order, r) => amount(o.shippingCents, o.currency, r) },
        tax: { value: (o: Order, r) => amount(o.vatCents, o.currency, r) },
        total: { value: (o: Order, r) => amount(o.totalCents, o.currency, r) },
      },
    },
    "lines-and-prices.price-lock": {
      kind: "list",
      items: {
        "prices-are-locked": {
          chip: ({ priceLocked }: Order, { words }) =>
            priceLocked
              ? { label: words("locked"), tone: "info" }
              : { label: words("unlocked"), tone: "neutral" },
          actionLabel: ({ priceLocked }: Order, { words }) =>
            words(priceLocked ? "unlock" : "lock"),
        },
      },
    },
    "delivery-and-codes.address": {
      kind: "fields",
      rows: {
        recipient: { value: (order: Order) => (order.shipTo ? customerName(order) : null) },
        address: { value: ({ shipTo }: Order, reading) => addressLine(shipTo, reading) },
        postcode: { value: ({ shipTo }: Order) => shipTo?.zip },
      },
    },
    "delivery-and-codes.courier-and-slot": {
      kind: "fields",
      rows: {
        method: { value: ({ shippingMethodTitle }: Order) => shippingMethodTitle },
        fee: {
          value: ({ shippingMethodTitle, shippingCents, currency }: Order, reading) =>
            shippingMethodTitle ? amount(shippingCents, currency, reading) : null,
        },
      },
    },
    "delivery-and-codes.codes": { kind: "custom", Component: DraftCodes },
    "origin-and-emails.where-the-sale-came-from": {
      kind: "fields",
      rows: {
        "sale-date": { value: ({ effectiveAt }: Order, reading) => day(effectiveAt, reading) },
        "email-language": { value: ({ locale }: Order, reading) => languageWord(locale, reading) },
      },
    },
    "origin-and-emails.customer-emails": {
      kind: "fields",
      rows: {
        silenced: { value: ({ notificationsSuppressed }: Order) => !!notificationsSuppressed },
      },
    },
  },
};

export const draftDialogs: Record<string, DialogBinding> = {
  addPiece: { kind: "custom", Component: PieceDialog },
  freeLine: { kind: "custom", Component: FreeLineDialog },
  linePrice: { kind: "custom", Component: LinePriceDialog },
  priceLock: { kind: "custom", Component: PriceLockDialog },
  adjustment: { kind: "custom", Component: AdjustmentDialog },
  removeAdjustment: { kind: "custom", Component: RemoveAdjustmentDialog },
  draftAddress: { kind: "custom", Component: DraftAddressDialog },
  shipping: { kind: "custom", Component: ShippingDialog },
  coupon: { kind: "custom", Component: DraftCouponDialog },
  provenance: { kind: "custom", Component: ProvenanceDialog },
  suppression: { kind: "custom", Component: SuppressionDialog },
  abandon: { kind: "custom", Component: AbandonDialog },
  finalise: { kind: "custom", Component: FinaliseDialog },
};
