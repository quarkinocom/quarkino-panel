import type { FieldBindings, FieldChoice } from "@/lib/pages/binding";

/** What the ledger keeps, by the option the operator chose. */
export const METHODS = {
  cash: "cash",
  "bank-transfer": "bank_transfer",
  "card-reader": "card",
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

export const linkFields: FieldBindings = {
  ttl: { name: "ttlHours", rules: { min: 1, max: 8760 } },
  replace: { name: "replaceExisting" },
};
