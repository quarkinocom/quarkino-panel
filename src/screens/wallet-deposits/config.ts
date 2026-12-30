/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  countWalletDeposits,
  getWalletDeposit,
  listWalletDeposits,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "wallet-deposits",
  nav: "commerce.wallet_deposits",
  title: "title",
  operations: [countWalletDeposits, getWalletDeposit, listWalletDeposits],
  views: {
    list: {
      kind: "list",
      title: "title",
      subtitle: "views.list.subtitle",
      path: "/commerce/wallet-deposits",
      filters: [
        {
          id: "status",
          label: "views.list.filters.status.label",
        },
        {
          id: "product",
          label: "views.list.filters.product.label",
        },
        {
          id: "paid-by",
          label: "views.list.filters.paid-by.label",
        },
        {
          id: "from-to",
          label: "views.list.filters.from-to.label",
        },
      ],
      columns: [
        {
          id: "who",
          label: "views.list.columns.who.label",
          kind: "person",
        },
        {
          id: "what",
          label: "views.list.columns.what.label",
          kind: "title",
        },
        {
          id: "credit",
          label: "views.list.columns.credit.label",
          kind: "money",
        },
        {
          id: "price",
          label: "views.list.columns.price.label",
          kind: "money",
        },
        {
          id: "by",
          label: "views.list.columns.by.label",
          kind: "text",
        },
        {
          id: "st",
          label: "views.list.columns.st.label",
          kind: "chips",
        },
        {
          id: "when",
          label: "views.list.columns.when.label",
          kind: "date",
        },
      ],
      card: {
        title: "who",
        sub: "what",
        chips: ["st"],
        meta: ["when"],
        end: "credit",
      },
      rowActions: [
        {
          id: "open",
          label: "views.list.rowActions.open.label",
          icon: "eye",
          operation: getWalletDeposit,
          to: "view:detail",
        },
      ],
      open: "view:detail",
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
        icon: "download",
      },
    },
    detail: {
      kind: "detail",
      title: "title",
      path: "/commerce/wallet-deposits/[id]",
      back: "list",
      actions: [
        {
          id: "payment",
          label: "views.detail.actions.payment.label",
          icon: "card",
          toast: "views.detail.actions.payment.toast",
        },
        {
          id: "wallet",
          label: "views.detail.actions.wallet.label",
          icon: "wallet",
          primary: true,
          toast: "views.detail.actions.wallet.toast",
        },
      ],
      callout: {
        id: "callout",
        type: "callout",
        title: "views.detail.callout.title",
        tone: "warning",
        body: "views.detail.callout.body",
      },
      tabs: [
        {
          id: "details",
          label: "views.detail.tabs.details.label",
          main: [
            {
              id: "fields",
              type: "fields",
              rows: [
                {
                  id: "id",
                  label: "views.detail.tabs.details.main.fields.rows.id.label",
                  kind: "code",
                },
                {
                  id: "credit",
                  label: "views.detail.tabs.details.main.fields.rows.credit.label",
                  kind: "money",
                },
                {
                  id: "price-paid",
                  label: "views.detail.tabs.details.main.fields.rows.price-paid.label",
                  kind: "money",
                },
                {
                  id: "product",
                  label: "views.detail.tabs.details.main.fields.rows.product.label",
                  kind: "text",
                },
                {
                  id: "paid-by",
                  label: "views.detail.tabs.details.main.fields.rows.paid-by.label",
                  kind: "text",
                },
                {
                  id: "payment-tracking-code",
                  label: "views.detail.tabs.details.main.fields.rows.payment-tracking-code.label",
                  kind: "code",
                },
                {
                  id: "payment-status",
                  label: "views.detail.tabs.details.main.fields.rows.payment-status.label",
                  kind: "chip",
                },
                {
                  id: "paid-at",
                  label: "views.detail.tabs.details.main.fields.rows.paid-at.label",
                  kind: "text",
                },
                {
                  id: "ledger-entry",
                  label: "views.detail.tabs.details.main.fields.rows.ledger-entry.label",
                  kind: "code",
                },
                {
                  id: "reject-reason",
                  label: "views.detail.tabs.details.main.fields.rows.reject-reason.label",
                  kind: "text",
                },
                {
                  id: "credit-taken-back",
                  label: "views.detail.tabs.details.main.fields.rows.credit-taken-back.label",
                  kind: "money",
                },
                {
                  id: "refund-reported",
                  label: "views.detail.tabs.details.main.fields.rows.refund-reported.label",
                  kind: "text",
                },
                {
                  id: "still-owed",
                  label: "views.detail.tabs.details.main.fields.rows.still-owed.label",
                  kind: "money",
                },
              ],
            },
          ],
          side: [
            {
              id: "statuses",
              type: "list",
              title: "views.detail.tabs.details.side.statuses.title",
              items: [
                {
                  id: "pending",
                  label: "views.detail.tabs.details.side.statuses.items.pending.label",
                  description: "views.detail.tabs.details.side.statuses.items.pending.description",
                },
                {
                  id: "paid",
                  label: "views.detail.tabs.details.side.statuses.items.paid.label",
                  description: "views.detail.tabs.details.side.statuses.items.paid.description",
                },
                {
                  id: "failed-cancelled",
                  label: "views.detail.tabs.details.side.statuses.items.failed-cancelled.label",
                  description:
                    "views.detail.tabs.details.side.statuses.items.failed-cancelled.description",
                },
                {
                  id: "superseded",
                  label: "views.detail.tabs.details.side.statuses.items.superseded.label",
                  description:
                    "views.detail.tabs.details.side.statuses.items.superseded.description",
                },
                {
                  id: "reversed",
                  label: "views.detail.tabs.details.side.statuses.items.reversed.label",
                  description: "views.detail.tabs.details.side.statuses.items.reversed.description",
                },
              ],
            },
          ],
        },
      ],
    },
  },
  dialogs: {},
};
