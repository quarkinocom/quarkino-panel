/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  adjustWallet,
  backfillWallets,
  createWallet,
  getWallet,
  getWalletEntry,
  listWalletEntries,
  listWallets,
  setWalletStatus,
  summariseWalletEntries,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "wallets",
  nav: "commerce.wallets",
  title: "title",
  operations: [
    adjustWallet,
    backfillWallets,
    createWallet,
    getWallet,
    getWalletEntry,
    listWalletEntries,
    listWallets,
    setWalletStatus,
    summariseWalletEntries,
  ],
  views: {
    list: {
      kind: "list",
      title: "views.list.title",
      subtitle: "views.list.subtitle",
      path: "/commerce/wallets",
      actions: [
        {
          id: "wallets-for-everybody",
          label: "views.list.actions.wallets-for-everybody.label",
          icon: "refresh",
          operation: backfillWallets,
          to: "dialog:backfill",
        },
      ],
      search: "views.list.search",
      filters: [
        {
          id: "created",
          label: "views.list.filters.created.label",
        },
      ],
      columns: [
        {
          id: "title",
          label: "views.list.columns.title.label",
          kind: "title",
        },
        {
          id: "cur",
          label: "views.list.columns.cur.label",
          kind: "code",
        },
        {
          id: "bal",
          label: "views.list.columns.bal.label",
          kind: "money",
        },
        {
          id: "held",
          label: "views.list.columns.held.label",
          kind: "money",
        },
        {
          id: "avail",
          label: "views.list.columns.avail.label",
          kind: "money",
        },
        {
          id: "status",
          label: "views.list.columns.status.label",
          kind: "chips",
        },
      ],
      card: {
        title: "title",
        sub: "cur",
        chips: ["status"],
        end: "avail",
      },
      rowActions: [
        {
          id: "open",
          label: "views.list.rowActions.open.label",
          icon: "eye",
          operation: getWallet,
          to: "view:wallet",
        },
        {
          id: "credit-or-debit",
          label: "views.list.rowActions.credit-or-debit.label",
          icon: "coins",
          operation: adjustWallet,
          to: "dialog:adjust",
        },
        {
          id: "freeze",
          label: "views.list.rowActions.freeze.label",
          icon: "lock",
          operation: setWalletStatus,
          to: "dialog:freeze",
        },
        {
          id: "unfreeze",
          label: "views.list.rowActions.unfreeze.label",
          icon: "play",
          operation: setWalletStatus,
          to: "dialog:unfreeze",
        },
      ],
      open: "view:wallet",
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
        icon: "wallet",
      },
    },
    wallet: {
      kind: "detail",
      title: "title",
      path: "/commerce/wallets/[id]",
      back: "list",
      actions: [
        {
          id: "freeze",
          label: "views.wallet.actions.freeze.label",
          icon: "lock",
          operation: setWalletStatus,
          to: "dialog:freeze",
        },
        {
          id: "credit-or-debit",
          label: "views.wallet.actions.credit-or-debit.label",
          icon: "coins",
          primary: true,
          operation: adjustWallet,
          to: "dialog:adjust",
        },
      ],
      more: [
        {
          id: "unfreeze",
          label: "views.wallet.more.unfreeze.label",
          icon: "play",
          operation: setWalletStatus,
          to: "dialog:unfreeze",
        },
      ],
      tabs: [
        {
          id: "entries",
          label: "views.wallet.tabs.entries.label",
          main: [
            {
              id: "stats",
              type: "stats",
              items: [
                {
                  id: "balance",
                  label: "views.wallet.tabs.entries.main.stats.items.balance.label",
                  kind: "text",
                },
                {
                  id: "held-for-checkouts",
                  label: "views.wallet.tabs.entries.main.stats.items.held-for-checkouts.label",
                  kind: "text",
                },
                {
                  id: "available",
                  label: "views.wallet.tabs.entries.main.stats.items.available.label",
                  kind: "text",
                },
                {
                  id: "ledger-drift",
                  label: "views.wallet.tabs.entries.main.stats.items.ledger-drift.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "entries-newest-first",
              type: "table",
              title: "views.wallet.tabs.entries.main.entries-newest-first.title",
              note: "views.wallet.tabs.entries.main.entries-newest-first.note",
              columns: [
                {
                  id: "code",
                  label: "views.wallet.tabs.entries.main.entries-newest-first.columns.code.label",
                  kind: "code",
                },
                {
                  id: "kind",
                  label: "views.wallet.tabs.entries.main.entries-newest-first.columns.kind.label",
                  kind: "title",
                },
                {
                  id: "amt",
                  label: "views.wallet.tabs.entries.main.entries-newest-first.columns.amt.label",
                  kind: "text",
                },
                {
                  id: "after",
                  label: "views.wallet.tabs.entries.main.entries-newest-first.columns.after.label",
                  kind: "money",
                },
                {
                  id: "when",
                  label: "views.wallet.tabs.entries.main.entries-newest-first.columns.when.label",
                  kind: "date",
                },
              ],
            },
          ],
          side: [
            {
              id: "wallet",
              type: "fields",
              title: "views.wallet.tabs.entries.side.wallet.title",
              rows: [
                {
                  id: "code",
                  label: "views.wallet.tabs.entries.side.wallet.rows.code.label",
                  kind: "code",
                },
                {
                  id: "currency",
                  label: "views.wallet.tabs.entries.side.wallet.rows.currency.label",
                  kind: "code",
                },
                {
                  id: "purpose",
                  label: "views.wallet.tabs.entries.side.wallet.rows.purpose.label",
                  kind: "text",
                },
                {
                  id: "default",
                  label: "views.wallet.tabs.entries.side.wallet.rows.default.label",
                  kind: "bool",
                },
              ],
            },
            {
              id: "callout",
              type: "callout",
              tone: "info",
              body: "views.wallet.tabs.entries.side.callout.body",
            },
          ],
        },
        {
          id: "summary",
          label: "views.wallet.tabs.summary.label",
          main: [
            {
              id: "stats",
              type: "stats",
              items: [
                {
                  id: "opening",
                  label: "views.wallet.tabs.summary.main.stats.items.opening.label",
                  kind: "text",
                },
                {
                  id: "closing",
                  label: "views.wallet.tabs.summary.main.stats.items.closing.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "by-kind",
              type: "table",
              title: "views.wallet.tabs.summary.main.by-kind.title",
              columns: [
                {
                  id: "k",
                  label: "views.wallet.tabs.summary.main.by-kind.columns.k.label",
                  kind: "text",
                },
                {
                  id: "d",
                  label: "views.wallet.tabs.summary.main.by-kind.columns.d.label",
                  kind: "chip",
                },
                {
                  id: "n",
                  label: "views.wallet.tabs.summary.main.by-kind.columns.n.label",
                  kind: "num",
                },
                {
                  id: "t",
                  label: "views.wallet.tabs.summary.main.by-kind.columns.t.label",
                  kind: "money",
                },
              ],
            },
          ],
        },
      ],
    },
  },
  dialogs: {
    adjust: {
      kind: "form",
      icon: "coins",
      title: "dialogs.adjust.title",
      callout: {
        tone: "info",
        body: "dialogs.adjust.callout.body",
      },
      fields: [
        {
          id: "dir",
          label: "dialogs.adjust.fields.dir.label",
          kind: "radio",
          options: [
            {
              id: "credit",
              label: "dialogs.adjust.fields.dir.options.credit.label",
              description: "dialogs.adjust.fields.dir.options.credit.description",
            },
            {
              id: "debit",
              label: "dialogs.adjust.fields.dir.options.debit.label",
              description: "dialogs.adjust.fields.dir.options.debit.description",
            },
          ],
        },
        {
          id: "amt",
          label: "dialogs.adjust.fields.amt.label",
          kind: "money",
          required: true,
        },
        {
          id: "reason",
          label: "dialogs.adjust.fields.reason.label",
          kind: "textarea",
          required: true,
          help: "dialogs.adjust.fields.reason.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.adjust.confirm.label",
        operation: adjustWallet,
      },
      toast: "dialogs.adjust.toast",
    },
    freeze: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.freeze.title",
      body: "dialogs.freeze.body",
      confirm: {
        id: "confirm",
        label: "dialogs.freeze.confirm.label",
        operation: setWalletStatus,
      },
      toast: "dialogs.freeze.toast",
    },
    unfreeze: {
      kind: "confirm",
      icon: "play",
      title: "dialogs.unfreeze.title",
      body: "dialogs.unfreeze.body",
      confirm: {
        id: "confirm",
        label: "dialogs.unfreeze.confirm.label",
        operation: setWalletStatus,
      },
      toast: "dialogs.unfreeze.toast",
    },
    backfill: {
      kind: "confirm",
      icon: "refresh",
      title: "dialogs.backfill.title",
      body: "dialogs.backfill.body",
      confirm: {
        id: "confirm",
        label: "dialogs.backfill.confirm.label",
        operation: backfillWallets,
      },
      toast: "dialogs.backfill.toast",
    },
  },
};
