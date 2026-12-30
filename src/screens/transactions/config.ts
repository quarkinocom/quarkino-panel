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
          id: "provider",
          label: "views.list.filters.provider.label",
        },
        {
          id: "kind",
          label: "views.list.filters.kind.label",
        },
        {
          id: "flag",
          label: "views.list.filters.flag.label",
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
          id: "org",
          label: "views.list.columns.org.label",
          kind: "text",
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
        {
          id: "confirm-ask-the-gateway-again",
          label: "views.list.rowActions.confirm-ask-the-gateway-again.label",
          icon: "check",
          operation: confirmPaymentTransaction,
          to: "dialog:askAgain",
        },
        {
          id: "reject-take-the-flag-off",
          label: "views.list.rowActions.reject-take-the-flag-off.label",
          icon: "x",
          tone: "danger",
          operation: rejectPaymentTransaction,
          to: "dialog:unflag",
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
    askAgain: {
      kind: "confirm",
      icon: "check",
      title: "dialogs.askAgain.title",
      body: "dialogs.askAgain.body",
      confirm: {
        id: "confirm",
        label: "dialogs.askAgain.confirm.label",
        operation: confirmPaymentTransaction,
      },
      toast: "dialogs.askAgain.toast",
    },
    saidNo: {
      kind: "confirm",
      icon: "x",
      title: "dialogs.saidNo.title",
      body: "dialogs.saidNo.body",
      confirm: {
        id: "confirm",
        label: "dialogs.saidNo.confirm.label",
        operation: listPaymentTransactions,
        to: "view:list",
      },
    },
    stillSilent: {
      kind: "confirm",
      icon: "clock",
      title: "dialogs.stillSilent.title",
      body: "dialogs.stillSilent.body",
      callout: {
        tone: "info",
        body: "dialogs.stillSilent.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.stillSilent.confirm.label",
        operation: confirmPaymentTransaction,
      },
      toast: "dialogs.stillSilent.toast",
    },
    cannotAsk: {
      kind: "confirm",
      icon: "alert",
      title: "dialogs.cannotAsk.title",
      body: "dialogs.cannotAsk.body",
      callout: {
        tone: "info",
        body: "dialogs.cannotAsk.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.cannotAsk.confirm.label",
        to: "dialog:unflag",
      },
    },
    unflag: {
      kind: "form",
      tone: "danger",
      icon: "x",
      title: "dialogs.unflag.title",
      body: "dialogs.unflag.body",
      fields: [
        {
          id: "reason",
          label: "dialogs.unflag.fields.reason.label",
          kind: "textarea",
          required: true,
          help: "dialogs.unflag.fields.reason.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.unflag.confirm.label",
        operation: rejectPaymentTransaction,
      },
      toast: "dialogs.unflag.toast",
    },
    confirm: {
      kind: "confirm",
      icon: "check",
      title: "dialogs.confirm.title",
      body: "dialogs.confirm.body",
      callout: {
        tone: "warning",
        body: "dialogs.confirm.callout.body",
      },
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
