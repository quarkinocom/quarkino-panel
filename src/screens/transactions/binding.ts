import { listPaymentTransactions } from "@/lib/api/generated/quarkino-operations";
import type { Body } from "@/lib/api/shapes";
import type {
  Chip,
  ConfirmDialogBinding,
  FormDialogBinding,
  ListBinding,
  PageBinding,
  Reading,
} from "@/lib/pages/binding";

import { ReviewDialog } from "./ReviewDialog";
import { payerOf, status, STATUS, type Payment } from "./payment";

type Listed = Payment;

const list: ListBinding<Listed> = {
  kind: "list",
  operation: listPaymentTransactions,
  rowId: ({ id }) => id,
  rowName: ({ trackingCode, id }) => trackingCode ?? id,
  counts: [{ words: "count-total" }],
  figures: [
    {
      name: "flagged",
      words: "figure-flagged",
      filter: { key: "attention", value: "flagged" },
      tone: "danger",
    },
    {
      name: "claimed",
      words: "figure-claimed",
      filter: { key: "status", value: "CLAIMED" },
      tone: "warning",
    },
    {
      name: "pending",
      words: "figure-pending",
      filter: { key: "status", value: "PENDING" },
      tone: "neutral",
    },
  ],
  columns: {
    code: { value: ({ trackingCode }) => trackingCode },
    payer: { value: (payment, reading) => ({ title: payerOf(payment, reading) }) },
    for: {
      value: ({ relatedType, relatedId }) =>
        relatedType ? [relatedType, relatedId].filter(Boolean).join(" ") : null,
    },
    amount: {
      value: (payment, reading) => reading.money(payment.amountMinor, payment.currencyCode),
      sort: "amount",
    },
    prov: { value: ({ providerKey, methodKey }) => methodKey ?? providerKey },
    status: { value: status, sort: "status" },
    flag: {
      value: ({ opsFlag }): Chip | null => (opsFlag ? { label: opsFlag, tone: "warning" } : null),
    },
    when: { value: ({ createdAt }) => createdAt, sort: "createdAt" },
  },
  filters: {
    status: {
      key: "status",
      options: ({ words }) =>
        Object.entries(STATUS).map(([value, { word }]) => ({ value, label: words(word) })),
    },
    date: { key: "created", range: true },
  },
};

/** Only a receipt somebody sent and nobody has decided on can be decided. */
const undecided = ({ status }: Pick<Payment, "status">) => status === "CLAIMED";

const values = (payment: Payment, reading: Reading) => ({
  payer: payerOf(payment, reading),
  amount: reading.money(payment.amountMinor, payment.currencyCode),
});

const confirm: ConfirmDialogBinding<Payment> = {
  kind: "confirm",
  values,
  request: ({ id }) => ({ params: { id } }),
};

const reject: FormDialogBinding<Payment> = {
  kind: "form",
  values,
  fields: { reason: { name: "reason", rules: { maxLength: 300 } } },
  request: ({ reason }, _page, { id }) => ({
    params: { id },
    body: {
      reason: typeof reason === "string" ? reason.trim() : "",
    } satisfies Body<"rejectPaymentTransaction">,
  }),
};

export const binding: PageBinding = {
  recordName: ({ trackingCode, id }: Payment) => trackingCode ?? id,
  views: { list },
  actions: {
    // The refund attempts are a screen of their own.
    "refund-attempts": { href: () => "/commerce/refund-attempts" },
    "download-receipt": {
      when: ({ receiptAssetId }: Payment) => Boolean(receiptAssetId),
      request: ({ id }: Payment) => ({ params: { id } }),
    },
    "confirm-the-money-arrived": { when: undecided },
    reject: { when: undecided },
  },
  dialogs: { review: { kind: "custom", Component: ReviewDialog }, confirm, reject },
};
