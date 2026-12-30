import {
  listOrganizations,
  listPaymentMethods,
  listPaymentTransactions,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import type {
  CellValue,
  ChoiceSource,
  ConfirmDialogBinding,
  FormDialogBinding,
  ListBinding,
  PageBinding,
  Reading,
} from "@/lib/pages/binding";

import { fixedTabs } from "../saved-views";
import { ReviewDialog } from "./ReviewDialog";
import { AskAgainDialog } from "./AskAgainDialog";
import {
  decidable,
  FLAGS,
  flagChip,
  flagName,
  KINDS,
  paidFor,
  payerOf,
  status,
  STATUS,
  unanswered,
  wayNames,
  type Payment,
} from "./payment";

type Listed = Payment;

const organisationNames: ChoiceSource = {
  operation: listOrganizations,
  choice: ({ id, name }: Row<"listOrganizations", "organizations">) => ({ value: id, label: name }),
};

const list: ListBinding<Listed> = {
  kind: "list",
  operation: listPaymentTransactions,
  savedViews: fixedTabs("payment_transactions", listPaymentTransactions, {
    confirmed: { status: "CONFIRMED" },
    failed: { status: "FAILED" },
    wallet_deposit: { kind: "wallet_deposit" },
  }),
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
      value: paidFor,
    },
    amount: {
      value: (payment, reading) => reading.money(payment.amountMinor, payment.currencyCode),
      sort: "amount",
    },
    prov: { value: ({ providerKey, methodKey }) => methodKey ?? providerKey, names: wayNames },
    status: { value: status, sort: "status" },
    flag: { value: flagChip },
    // A wallet's top-up belongs to no organisation: it is the instance's own.
    org: {
      value: ({ organizationId }, { words }): CellValue =>
        organizationId ?? [{ label: words("instance"), tone: "neutral" }],
      names: organisationNames,
      tellsApart: true,
    },
    when: { value: ({ createdAt }) => createdAt, sort: "createdAt" },
  },
  filters: {
    status: {
      key: "status",
      options: ({ words }) =>
        Object.entries(STATUS).map(([value, { word }]) => ({ value, label: words(word) })),
    },
    provider: {
      key: "providerKey",
      choices: {
        operation: listPaymentMethods,
        pick: ({ providers = [] }: Answer<"listPaymentMethods">) => providers,
        choice: wayNames.choice,
      },
    },
    kind: {
      key: "kind",
      options: ({ words }) => KINDS.map((value) => ({ value, label: words(value) })),
    },
    // One mark. All of them together is what the figure above the list asks for.
    flag: {
      key: "opsFlag",
      options: (reading) =>
        Object.keys(FLAGS).map((value) => ({ value, label: flagName(value, reading) })),
    },
    date: { key: "created", range: true },
  },
};

const values = (payment: Payment, reading: Reading) => ({
  payer: payerOf(payment, reading),
  amount: reading.money(payment.amountMinor, payment.currencyCode),
});

const confirm: ConfirmDialogBinding<Payment> = {
  kind: "confirm",
  values,
  request: ({ id }) => ({ params: { id } }),
};

/** Refusing a receipt and taking a mark off are one operation, told to the operator as two. */
const refuse: FormDialogBinding<Payment> = {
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
    "confirm-the-money-arrived": { when: decidable },
    reject: { when: decidable },
    "confirm-ask-the-gateway-again": { when: unanswered },
    "reject-take-the-flag-off": { when: unanswered },
  },
  dialogs: {
    review: { kind: "custom", Component: ReviewDialog },
    confirm,
    reject: refuse,
    // One dialog: the question, then whichever of the gateway's answers came.
    askAgain: { kind: "custom", Component: AskAgainDialog },
    saidNo: { kind: "custom", Component: AskAgainDialog },
    stillSilent: { kind: "custom", Component: AskAgainDialog },
    cannotAsk: { kind: "custom", Component: AskAgainDialog },
    unflag: refuse,
  },
};
