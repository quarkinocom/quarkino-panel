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
        {
          id: "new-wallet",
          label: "views.list.actions.new-wallet.label",
          icon: "plus",
          primary: true,
          operation: createWallet,
          to: "view:newWallet",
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
          id: "who",
          label: "views.list.columns.who.label",
          kind: "person",
        },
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
        title: "who",
        sub: "title",
        chips: ["status"],
        meta: ["cur"],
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
        action: {
          id: "new-wallet",
          label: "views.list.empty.action.label",
          icon: "plus",
          operation: createWallet,
          to: "view:newWallet",
        },
      },
    },
    wallet: {
      kind: "detail",
      title: "title",
      path: "/commerce/wallets/[id]",
      back: "list",
      actions: [
        {
          id: "unfreeze",
          label: "views.wallet.actions.unfreeze.label",
          icon: "play",
          operation: setWalletStatus,
          to: "dialog:unfreeze",
        },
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
      callout: {
        id: "callout",
        type: "callout",
        tone: "warning",
      },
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
              actions: [
                {
                  id: "more-rows",
                  label:
                    "views.wallet.tabs.entries.main.entries-newest-first.actions.more-rows.label",
                  icon: "chevDown",
                  operation: listWalletEntries,
                  toast:
                    "views.wallet.tabs.entries.main.entries-newest-first.actions.more-rows.toast",
                },
              ],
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
              rowActions: [
                {
                  id: "open-the-order",
                  label:
                    "views.wallet.tabs.entries.main.entries-newest-first.rowActions.open-the-order.label",
                  icon: "receipt",
                },
                {
                  id: "open-the-deposit",
                  label:
                    "views.wallet.tabs.entries.main.entries-newest-first.rowActions.open-the-deposit.label",
                  icon: "download",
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
              id: "range",
              type: "form",
              title: "views.wallet.tabs.summary.main.range.title",
              fields: [
                {
                  id: "r",
                  label: "views.wallet.tabs.summary.main.range.fields.r.label",
                  kind: "range",
                },
              ],
            },
          ],
        },
      ],
    },
    newWallet: {
      kind: "form",
      title: "views.newWallet.title",
      path: "/commerce/wallets/new",
      back: "list",
      sections: [
        {
          id: "wallet",
          title: "views.newWallet.sections.wallet.title",
          fields: [
            {
              id: "owner",
              label: "views.newWallet.sections.wallet.fields.owner.label",
              kind: "select",
              required: true,
              help: "views.newWallet.sections.wallet.fields.owner.help",
            },
            {
              id: "title",
              label: "views.newWallet.sections.wallet.fields.title.label",
              kind: "text",
              required: true,
              width: "half",
            },
            {
              id: "code",
              label: "views.newWallet.sections.wallet.fields.code.label",
              kind: "text",
              ltr: true,
              width: "half",
              help: "views.newWallet.sections.wallet.fields.code.help",
            },
            {
              id: "cur",
              label: "views.newWallet.sections.wallet.fields.cur.label",
              kind: "select",
              required: true,
              width: "half",
            },
            {
              id: "purpose",
              label: "views.newWallet.sections.wallet.fields.purpose.label",
              kind: "textarea",
              placeholder: "views.newWallet.sections.wallet.fields.purpose.placeholder",
            },
            {
              id: "def",
              label: "views.newWallet.sections.wallet.fields.def.label",
              kind: "toggle",
              help: "views.newWallet.sections.wallet.fields.def.help",
            },
          ],
        },
      ],
      side: [
        {
          id: "callout",
          type: "callout",
          tone: "warning",
          body: "views.newWallet.side.callout.body",
        },
      ],
      submit: {
        id: "submit",
        label: "views.newWallet.submit.label",
        operation: createWallet,
        toast: "views.newWallet.submit.toast",
      },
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
      kind: "form",
      tone: "danger",
      title: "dialogs.freeze.title",
      body: "dialogs.freeze.body",
      fields: [
        {
          id: "reason",
          label: "dialogs.freeze.fields.reason.label",
          kind: "textarea",
          help: "dialogs.freeze.fields.reason.help",
          placeholder: "dialogs.freeze.fields.reason.placeholder",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.freeze.confirm.label",
        operation: setWalletStatus,
      },
      toast: "dialogs.freeze.toast",
    },
    unfreeze: {
      kind: "form",
      icon: "play",
      title: "dialogs.unfreeze.title",
      body: "dialogs.unfreeze.body",
      design: ["fields"],
      confirm: {
        id: "confirm",
        label: "dialogs.unfreeze.confirm.label",
        operation: setWalletStatus,
      },
      toast: "dialogs.unfreeze.toast",
    },
    unfreezeOwed: {
      kind: "confirm",
      tone: "danger",
      icon: "play",
      title: "dialogs.unfreezeOwed.title",
      body: "dialogs.unfreezeOwed.body",
      callout: {
        tone: "warning",
        body: "dialogs.unfreezeOwed.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.unfreezeOwed.confirm.label",
        operation: setWalletStatus,
      },
      toast: "dialogs.unfreezeOwed.toast",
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
