/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  createPaymentMethod,
  getPaymentMethod,
  listPaymentMethods,
  restorePaymentMethod,
  trashPaymentMethod,
  updatePaymentMethod,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "payment-methods",
  nav: "commerce.payment_methods",
  title: "title",
  operations: [
    createPaymentMethod,
    getPaymentMethod,
    listPaymentMethods,
    restorePaymentMethod,
    trashPaymentMethod,
    updatePaymentMethod,
  ],
  views: {
    list: {
      kind: "list",
      title: "title",
      path: "/commerce/payment-methods",
      actions: [
        {
          id: "new-method",
          label: "views.list.actions.new-method.label",
          icon: "plus",
          primary: true,
          operation: createPaymentMethod,
          to: "view:form",
        },
      ],
      search: "views.list.search",
      filters: [
        {
          id: "kind",
          label: "views.list.filters.kind.label",
        },
        {
          id: "created",
          label: "views.list.filters.created.label",
        },
        {
          id: "trash",
          label: "views.list.filters.trash.label",
        },
      ],
      columns: [
        {
          id: "t",
          label: "views.list.columns.t.label",
          kind: "title",
        },
        {
          id: "p",
          label: "views.list.columns.p.label",
          kind: "title",
        },
        {
          id: "cf",
          label: "views.list.columns.cf.label",
          kind: "chip",
        },
        {
          id: "k",
          label: "views.list.columns.k.label",
          kind: "chip",
        },
        {
          id: "c",
          label: "views.list.columns.c.label",
          kind: "chips",
        },
        {
          id: "n",
          label: "views.list.columns.n.label",
          kind: "num",
        },
        {
          id: "e",
          label: "views.list.columns.e.label",
          kind: "toggle",
        },
      ],
      card: {
        title: "t",
        sub: "p",
        chips: ["cf"],
        end: "n",
      },
      more: [
        {
          id: "refresh",
          label: "views.list.more.refresh.label",
          icon: "refresh",
          operation: listPaymentMethods,
        },
      ],
      rowActions: [
        {
          id: "open",
          label: "views.list.rowActions.open.label",
          icon: "eye",
          operation: getPaymentMethod,
          to: "view:detail",
        },
        {
          id: "complete-it",
          label: "views.list.rowActions.complete-it.label",
          icon: "key",
          operation: updatePaymentMethod,
          to: "view:detail",
        },
        {
          id: "edit",
          label: "views.list.rowActions.edit.label",
          icon: "edit",
          operation: updatePaymentMethod,
          to: "view:form",
        },
        {
          id: "switch-off",
          label: "views.list.rowActions.switch-off.label",
          icon: "pause",
          operation: updatePaymentMethod,
          to: "dialog:disable",
        },
        {
          id: "move-to-trash",
          label: "views.list.rowActions.move-to-trash.label",
          icon: "trash",
          tone: "danger",
          operation: trashPaymentMethod,
          to: "dialog:trash",
        },
        {
          id: "restore-in-trash",
          label: "views.list.rowActions.restore-in-trash.label",
          icon: "undo",
          operation: restorePaymentMethod,
          to: "dialog:restore",
        },
      ],
      open: "view:detail",
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
        icon: "card",
        action: {
          id: "new-method",
          label: "views.list.empty.action.label",
          icon: "plus",
          to: "view:form",
        },
      },
    },
    detail: {
      kind: "detail",
      title: "title",
      path: "/commerce/payment-methods/[id]",
      back: "list",
      actions: [
        {
          id: "replace-credentials",
          label: "views.detail.actions.replace-credentials.label",
          icon: "key",
          operation: updatePaymentMethod,
          to: "dialog:credentials",
        },
        {
          id: "edit",
          label: "views.detail.actions.edit.label",
          icon: "edit",
          primary: true,
          operation: updatePaymentMethod,
          to: "view:form",
        },
      ],
      more: [
        {
          id: "refresh",
          label: "views.detail.more.refresh.label",
          icon: "refresh",
          operation: getPaymentMethod,
        },
        {
          id: "switch-off",
          label: "views.detail.more.switch-off.label",
          icon: "pause",
          operation: updatePaymentMethod,
          to: "dialog:disable",
        },
        {
          id: "move-to-trash",
          label: "views.detail.more.move-to-trash.label",
          icon: "trash",
          tone: "danger",
          operation: trashPaymentMethod,
          to: "dialog:trash",
        },
      ],
      callout: {
        id: "callout",
        type: "callout",
        title: "views.detail.callout.title",
        tone: "danger",
        body: "views.detail.callout.body",
        action: {
          id: "complete-it",
          label: "views.detail.callout.action.label",
          icon: "edit",
          operation: updatePaymentMethod,
          to: "view:form",
        },
      },
      tabs: [
        {
          id: "overview",
          label: "views.detail.tabs.overview.label",
          main: [
            {
              id: "list",
              type: "list",
              items: [],
            },
            {
              id: "method",
              type: "fields",
              title: "views.detail.tabs.overview.main.method.title",
              rows: [
                {
                  id: "key",
                  label: "views.detail.tabs.overview.main.method.rows.key.label",
                  kind: "code",
                },
                {
                  id: "title",
                  label: "views.detail.tabs.overview.main.method.rows.title.label",
                  kind: "text",
                },
                {
                  id: "display-title",
                  label: "views.detail.tabs.overview.main.method.rows.display-title.label",
                  kind: "text",
                },
                {
                  id: "provider",
                  label: "views.detail.tabs.overview.main.method.rows.provider.label",
                  kind: "text",
                },
                {
                  id: "offline",
                  label: "views.detail.tabs.overview.main.method.rows.offline.label",
                  kind: "bool",
                },
                {
                  id: "currencies",
                  label: "views.detail.tabs.overview.main.method.rows.currencies.label",
                  kind: "text",
                },
                {
                  id: "order",
                  label: "views.detail.tabs.overview.main.method.rows.order.label",
                  kind: "text",
                },
                {
                  id: "created",
                  label: "views.detail.tabs.overview.main.method.rows.created.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "what-a-payer-reads",
              type: "callout",
              title: "views.detail.tabs.overview.main.what-a-payer-reads.title",
              tone: "info",
              body: "views.detail.tabs.overview.main.what-a-payer-reads.body",
            },
          ],
          side: [
            {
              id: "stats",
              type: "stats",
              items: [
                {
                  id: "this-method-s-payments",
                  label: "views.detail.tabs.overview.side.stats.items.this-method-s-payments.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "one-language-for-all",
              type: "callout",
              title: "views.detail.tabs.overview.side.one-language-for-all.title",
              tone: "warning",
              body: "views.detail.tabs.overview.side.one-language-for-all.body",
            },
            {
              id: "no-refund-through-the-gateway",
              type: "callout",
              title: "views.detail.tabs.overview.side.no-refund-through-the-gateway.title",
              tone: "warning",
              body: "views.detail.tabs.overview.side.no-refund-through-the-gateway.body",
            },
          ],
        },
        {
          id: "credentials",
          label: "views.detail.tabs.credentials.label",
          main: [
            {
              id: "callout",
              type: "callout",
              tone: "info",
              body: "views.detail.tabs.credentials.main.callout.body",
            },
            {
              id: "plain-settings",
              type: "fields",
              title: "views.detail.tabs.credentials.main.plain-settings.title",
              note: "views.detail.tabs.credentials.main.plain-settings.note",
              rows: [],
            },
          ],
        },
      ],
    },
    form: {
      kind: "form",
      title: "views.form.title",
      subtitle: "views.form.subtitle",
      path: "/commerce/payment-methods/new",
      back: "list",
      editPath: "/commerce/payment-methods/[id]/edit",
      sections: [
        {
          id: "provider",
          title: "views.form.sections.provider.title",
          fields: [
            {
              id: "provider",
              label: "views.form.sections.provider.fields.provider.label",
              kind: "select",
              required: true,
              width: "half",
              help: "views.form.sections.provider.fields.provider.help",
            },
            {
              id: "offline",
              label: "views.form.sections.provider.fields.offline.label",
              kind: "toggle",
              width: "half",
            },
          ],
        },
        {
          id: "what-the-payer-sees",
          title: "views.form.sections.what-the-payer-sees.title",
          fields: [
            {
              id: "key",
              label: "views.form.sections.what-the-payer-sees.fields.key.label",
              kind: "text",
              required: true,
              ltr: true,
              width: "half",
            },
            {
              id: "title",
              label: "views.form.sections.what-the-payer-sees.fields.title.label",
              kind: "text",
              required: true,
              width: "half",
            },
            {
              id: "display",
              label: "views.form.sections.what-the-payer-sees.fields.display.label",
              kind: "text",
            },
            {
              id: "desc",
              label: "views.form.sections.what-the-payer-sees.fields.desc.label",
              kind: "textarea",
              help: "views.form.sections.what-the-payer-sees.fields.desc.help",
            },
            {
              id: "cur",
              label: "views.form.sections.what-the-payer-sees.fields.cur.label",
              kind: "tags",
              help: "views.form.sections.what-the-payer-sees.fields.cur.help",
            },
            {
              id: "order",
              label: "views.form.sections.what-the-payer-sees.fields.order.label",
              kind: "number",
              width: "half",
            },
            {
              id: "on",
              label: "views.form.sections.what-the-payer-sees.fields.on.label",
              kind: "toggle",
              width: "half",
            },
          ],
        },
        {
          id: "settings-and-credentials",
          title: "views.form.sections.settings-and-credentials.title",
          description: "views.form.sections.settings-and-credentials.description",
          fields: [
            {
              id: "settings",
              label: "views.form.sections.settings-and-credentials.fields.settings.label",
              kind: "readonly",
            },
          ],
        },
      ],
      side: [
        {
          id: "after-creating-it",
          type: "callout",
          title: "views.form.side.after-creating-it.title",
          tone: "info",
          body: "views.form.side.after-creating-it.body",
        },
      ],
      submit: {
        id: "submit",
        label: "views.form.submit.label",
        operation: createPaymentMethod,
        toast: "views.form.submit.toast",
      },
    },
  },
  dialogs: {
    disable: {
      kind: "confirm",
      icon: "pause",
      title: "dialogs.disable.title",
      body: "dialogs.disable.body",
      confirm: {
        id: "confirm",
        label: "dialogs.disable.confirm.label",
        operation: updatePaymentMethod,
      },
      toast: "dialogs.disable.toast",
    },
    trash: {
      kind: "confirm",
      tone: "danger",
      icon: "trash",
      title: "dialogs.trash.title",
      body: "dialogs.trash.body",
      callout: {
        tone: "info",
        body: "dialogs.trash.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.trash.confirm.label",
        operation: trashPaymentMethod,
      },
      toast: "dialogs.trash.toast",
    },
    restore: {
      kind: "confirm",
      icon: "undo",
      title: "dialogs.restore.title",
      body: "dialogs.restore.body",
      confirm: {
        id: "confirm",
        label: "dialogs.restore.confirm.label",
        operation: restorePaymentMethod,
      },
      toast: "dialogs.restore.toast",
    },
    credentials: {
      kind: "confirm",
      icon: "key",
      title: "dialogs.credentials.title",
      callout: {
        tone: "warning",
        body: "dialogs.credentials.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.credentials.confirm.label",
        operation: updatePaymentMethod,
      },
      toast: "dialogs.credentials.toast",
    },
  },
};
