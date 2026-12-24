/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  confirmPaymentTransaction,
  listPaymentTransactions,
  listRefundAttempts,
  readPaymentTransactionReceipt,
  rejectPaymentTransaction,
  resolveRefundAttempt,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "transactions",
  nav: "commerce.payment_transactions",
  title: "title",
  operations: [
    confirmPaymentTransaction,
    listPaymentTransactions,
    listRefundAttempts,
    readPaymentTransactionReceipt,
    rejectPaymentTransaction,
    resolveRefundAttempt,
  ],
  views: {
    list: {
      kind: "list",
      title: "title",
      path: "/commerce/payment-transactions",
      actions: [
        {
          id: "refund-attempts",
          label: "views.list.actions.refund-attempts.label",
          icon: "refresh",
          operation: listRefundAttempts,
        },
      ],
      search: "views.list.search",
      filters: [
        {
          id: "status",
          label: "views.list.filters.status.label",
        },
        {
          id: "date",
          label: "views.list.filters.date.label",
        },
      ],
      columns: [
        {
          id: "code",
          label: "views.list.columns.code.label",
          kind: "code",
        },
        {
          id: "payer",
          label: "views.list.columns.payer.label",
          kind: "person",
        },
        {
          id: "for",
          label: "views.list.columns.for.label",
          kind: "text",
        },
        {
          id: "amount",
          label: "views.list.columns.amount.label",
          kind: "money",
        },
        {
          id: "prov",
          label: "views.list.columns.prov.label",
          kind: "text",
        },
        {
          id: "status",
          label: "views.list.columns.status.label",
          kind: "chip",
        },
        {
          id: "flag",
          label: "views.list.columns.flag.label",
          kind: "chip",
        },
        {
          id: "when",
          label: "views.list.columns.when.label",
          kind: "date",
        },
      ],
      card: {
        title: "payer",
        sub: "code",
        chips: ["status"],
        meta: ["for", "when"],
        end: "amount",
      },
      rowActions: [
        {
          id: "review",
          label: "views.list.rowActions.review.label",
          icon: "eye",
          operation: listPaymentTransactions,
          to: "dialog:review",
        },
        {
          id: "download-receipt",
          label: "views.list.rowActions.download-receipt.label",
          icon: "download",
          operation: readPaymentTransactionReceipt,
          toast: "views.list.rowActions.download-receipt.toast",
        },
        {
          id: "confirm-the-money-arrived",
          label: "views.list.rowActions.confirm-the-money-arrived.label",
          icon: "check",
          operation: confirmPaymentTransaction,
          to: "dialog:confirm",
        },
        {
          id: "reject",
          label: "views.list.rowActions.reject.label",
          icon: "x",
          tone: "danger",
          operation: rejectPaymentTransaction,
          to: "dialog:reject",
        },
      ],
      open: "dialog:review",
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
        icon: "card",
      },
    },
  },
  dialogs: {
    review: {
      kind: "form",
      icon: "card",
      title: "dialogs.review.title",
      design: ["fields", "media", "callout", "list"],
      confirm: {
        id: "confirm",
        label: "dialogs.review.confirm.label",
      },
    },
    confirm: {
      kind: "confirm",
      icon: "check",
      title: "dialogs.confirm.title",
      body: "dialogs.confirm.body",
      confirm: {
        id: "confirm",
        label: "dialogs.confirm.confirm.label",
        operation: confirmPaymentTransaction,
      },
      toast: "dialogs.confirm.toast",
    },
    reject: {
      kind: "form",
      tone: "danger",
      title: "dialogs.reject.title",
      body: "dialogs.reject.body",
      fields: [
        {
          id: "reason",
          label: "dialogs.reject.fields.reason.label",
          kind: "textarea",
          required: true,
          help: "dialogs.reject.fields.reason.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.reject.confirm.label",
        operation: rejectPaymentTransaction,
      },
      toast: "dialogs.reject.toast",
    },
  },
};
