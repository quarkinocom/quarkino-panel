import { listTaxClasses } from "@/lib/api/generated/quarkino-operations";
import type { Row } from "@/lib/api/shapes";
import type { FieldBinding, FieldBindings, FieldChoice } from "@/lib/pages/binding";
import type { PageField } from "@/lib/pages/schema";
import { shippedName } from "@/lib/pages/shipped";

import { SHIPPED_CLASSES } from "../tax/shipped";
import { KINDS, kindWord } from "./orders";

/** What the ledger keeps, by the option the operator chose. */
export const METHODS = {
  cash: "cash",
  "bank-transfer": "bank_transfer",
  "card-to-card": "card_to_card",
} as const;

export const statusFields = (moves: FieldChoice[]): FieldBindings => ({
  to: { name: "status", options: () => moves },
  tracking: { name: "trackingCode", rules: { maxLength: 120 } },
  eta: { name: "estimatedDeliveryAt" },
  note: { name: "note", rules: { maxLength: 500 } },
});

/** `unit` is the word beside the box of an amount. */
export const paymentFields = (unit: string): FieldBindings => ({
  amount: { name: "amountCents", config: () => ({ unit }) },
  method: { name: "method", values: METHODS },
  bankRef: { name: "bankRef", rules: { maxLength: 120 } },
  at: { name: "effectiveAt" },
});

/** The same money, going back: `reason` is why it left the shop. */
export const returnFields = (unit: string): FieldBindings => ({
  ...paymentFields(unit),
  reason: { name: "reason", rules: { maxLength: 500 } },
});

/** The ready reason of an order its shop ended for a cause of its own. */
export const SHOP_DECISION = "shop_decision";

/** The five reasons a customer may be told, in their own language. */
export const cancelFields: FieldBindings = {
  key: {
    name: "cancellationReasonKey",
    values: {
      "the-customer-asked": "customer_request",
      "out-of-stock": "out_of_stock",
      "payment-not-received": "payment_not_received",
      "replaced-by-another-order": "superseded",
      "the-shop-s-decision": SHOP_DECISION,
    },
  },
  reason: { name: "reason", rules: { maxLength: 500 } },
};

export const linkFields: FieldBindings = {
  ttl: { name: "ttlHours", rules: { min: 1, max: 8760 } },
  replace: { name: "replaceExisting" },
};

export const KIND_VALUES = {
  physical: "PHYSICAL",
  digital: "DIGITAL",
  service: "SERVICE",
} as const;

const quantity: FieldBinding = { name: "quantity", rules: { min: 1, max: 10_000 } };
const reason: FieldBinding = { name: "reason", rules: { maxLength: 500 } };
const language: FieldBinding = {
  name: "locale",
  options: ({ words }) =>
    ["fa", "en"].map((value) => ({ value, label: words(`language.${value}`) })),
};

/** One of the boxes money is typed in. `unit` is the word beside it. */
const price = (unit: string): FieldBinding => ({
  name: "unitPriceCents",
  config: () => ({ unit }),
});

/** What prices anything: whoever does not hold it charges what the catalogue does. */
export const PRICES = "order_discounts:manage";

/** `own` is the kind the catalogue has the piece as, which a module may have brought. */
export const orderLineFields = (unit: string, own?: string, mayPrice = true): FieldBindings => ({
  title: { name: "title", rules: { maxLength: 200 } },
  price: {
    ...price(unit),
    locked: (_piece, { words }) => (mayPrice ? null : words("catalogue-price-only")),
  },
  qty: quantity,
  kind: {
    name: "kind",
    options: (reading) =>
      [...new Set([...KINDS, ...(own ? [own] : [])])].map((value) => ({
        value,
        label: kindWord(value, reading),
      })),
  },
});

export const pieceFields: FieldBindings = { qty: quantity };

type TaxClass = Row<"listTaxClasses", "classes">;

export const freeLineFields = (unit: string): FieldBindings => ({
  title: { name: "title", rules: { maxLength: 200 } },
  desc: { name: "description", rules: { maxLength: 1000 } },
  price: price(unit),
  qty: quantity,
  kind: { name: "kind", values: KIND_VALUES },
  tax: {
    name: "taxClassKey",
    choices: {
      operation: listTaxClasses,
      choice: ({ key, name }: TaxClass, _page, _about, { words }) => ({
        value: key,
        label: shippedName(words, "class-name", SHIPPED_CLASSES, key, name),
      }),
    },
  },
  reason,
});

export const linePriceFields = (unit: string): FieldBindings => ({
  price: { ...price(unit), required: false },
  reason,
});

/** A discount is a part of the whole or an amount, and never both. */
export type DiscountMode = "percent" | "amount";

export const discountFields = (mode: DiscountMode): readonly PageField[] => [
  mode === "percent"
    ? {
        id: "percent",
        kind: "number",
        label: "words.adjust.percent",
        help: "words.adjust.percent-help",
        required: true,
      }
    : { id: "amount", kind: "money", label: "words.adjust.amount", required: true },
  { id: "reason", kind: "text", label: "words.adjust.reason", required: true },
];

export const discountBindings = (mode: DiscountMode, unit: string): FieldBindings => ({
  ...(mode === "percent"
    ? { percent: { name: "percent", rules: { min: 0, max: 100 } } }
    : { amount: { name: "amountCents", config: () => ({ unit }) } }),
  reason,
});

export const couponFields: FieldBindings = { code: { name: "code", rules: { maxLength: 64 } } };

export const provenanceFields: FieldBindings = { at: { name: "effectiveAt" }, locale: language };

export const suppressionFields: FieldBindings = { on: { name: "suppressed" }, reason };

export const finaliseFields: FieldBindings = {
  channel: {
    name: "channel",
    values: { phone: "phone", "in-person": "in_person", email: "email" },
    errors: ["consent.channel"],
  },
  doc: {
    name: "docVersion",
    required: true,
    rules: { maxLength: 60 },
    errors: ["consent.docVersion"],
  },
};

export const customerFields: FieldBindings = {
  first: { name: "firstName", rules: { maxLength: 120 } },
  last: { name: "lastName", rules: { maxLength: 120 } },
  email: { name: "email", rules: { maxLength: 320 } },
  phone: { name: "phone", rules: { maxLength: 40 } },
  locale: language,
};

export const NOTHING = "none";

export const methodFields: readonly PageField[] = [
  { id: "method", kind: "select", label: "words.ship.method", required: true },
];
export const methodBindings = (options: FieldChoice[]): FieldBindings => ({
  method: { name: "shippingMethodId", options: () => options },
});
export const slotFields: readonly PageField[] = [
  { id: "slot", kind: "select", label: "words.ship.slot", required: true },
];
export const slotBindings = (options: FieldChoice[]): FieldBindings => ({
  slot: {
    name: "slot",
    options: () => options,
    errors: ["deliverySlotId", "deliveryDate"],
  },
});
