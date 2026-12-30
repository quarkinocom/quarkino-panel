/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  createWebhookSubscription,
  deleteWebhookSubscription,
  getWebhookSubscription,
  listWebhookDeliveries,
  listWebhookEvents,
  listWebhookSubscriptions,
  resendWebhookDelivery,
  rotateWebhookSecret,
  sendTestWebhook,
  updateWebhookSubscription,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "webhooks",
  nav: "system.webhooks",
  title: "title",
  operations: [
    createWebhookSubscription,
    deleteWebhookSubscription,
    getWebhookSubscription,
    listWebhookDeliveries,
    listWebhookEvents,
    listWebhookSubscriptions,
    resendWebhookDelivery,
    rotateWebhookSecret,
    sendTestWebhook,
    updateWebhookSubscription,
  ],
  views: {
    list: {
      kind: "list",
      title: "title",
      subtitle: "views.list.subtitle",
      path: "/system/webhooks",
      actions: [
        {
          id: "subscribable-events",
          label: "views.list.actions.subscribable-events.label",
          icon: "list",
          operation: listWebhookEvents,
          to: "view:events",
        },
        {
          id: "new-subscription",
          label: "views.list.actions.new-subscription.label",
          icon: "plus",
          primary: true,
          operation: createWebhookSubscription,
          to: "view:form",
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
          id: "url",
          label: "views.list.columns.url.label",
          kind: "title",
        },
        {
          id: "ev",
          label: "views.list.columns.ev.label",
          kind: "chips",
        },
        {
          id: "s",
          label: "views.list.columns.s.label",
          kind: "chip",
        },
        {
          id: "ok",
          label: "views.list.columns.ok.label",
          kind: "date",
        },
      ],
      card: {
        title: "url",
        sub: "ev",
        chips: ["s"],
        meta: ["ok"],
      },
      rowActions: [
        {
          id: "open",
          label: "views.list.rowActions.open.label",
          icon: "eye",
          operation: getWebhookSubscription,
          to: "view:detail",
        },
        {
          id: "send-a-test-event",
          label: "views.list.rowActions.send-a-test-event.label",
          icon: "send",
          operation: sendTestWebhook,
          to: "dialog:test",
        },
        {
          id: "switch-off",
          label: "views.list.rowActions.switch-off.label",
          icon: "pause",
          operation: updateWebhookSubscription,
          to: "dialog:off",
        },
        {
          id: "delete",
          label: "views.list.rowActions.delete.label",
          icon: "trash",
          tone: "danger",
          operation: deleteWebhookSubscription,
          to: "dialog:delete",
        },
      ],
      open: "view:detail",
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
        icon: "webhook",
        action: {
          id: "new-subscription",
          label: "views.list.empty.action.label",
          icon: "plus",
          to: "view:form",
        },
      },
    },
    detail: {
      kind: "detail",
      title: "title",
      path: "/system/webhooks/[id]",
      back: "list",
      actions: [
        {
          id: "test-event",
          label: "views.detail.actions.test-event.label",
          icon: "send",
          operation: sendTestWebhook,
          to: "dialog:test",
        },
        {
          id: "edit",
          label: "views.detail.actions.edit.label",
          icon: "edit",
          primary: true,
          operation: updateWebhookSubscription,
          to: "dialog:edit",
        },
      ],
      more: [
        {
          id: "rotate-signing-secret",
          label: "views.detail.more.rotate-signing-secret.label",
          icon: "key",
          operation: rotateWebhookSecret,
          to: "dialog:rotate",
        },
        {
          id: "switch-off",
          label: "views.detail.more.switch-off.label",
          icon: "pause",
          operation: updateWebhookSubscription,
          to: "dialog:off",
        },
        {
          id: "delete-subscription",
          label: "views.detail.more.delete-subscription.label",
          icon: "trash",
          tone: "danger",
          operation: deleteWebhookSubscription,
          to: "dialog:delete",
        },
      ],
      callout: {
        id: "callout",
        type: "callout",
        title: "views.detail.callout.title",
        tone: "danger",
        body: "views.detail.callout.body",
      },
      tabs: [
        {
          id: "overview",
          label: "views.detail.tabs.overview.label",
          main: [
            {
              id: "subscription",
              type: "fields",
              title: "views.detail.tabs.overview.main.subscription.title",
              actions: [
                {
                  id: "edit",
                  label: "views.detail.tabs.overview.main.subscription.actions.edit.label",
                  icon: "edit",
                  operation: updateWebhookSubscription,
                  to: "dialog:edit",
                },
              ],
              rows: [
                {
                  id: "url",
                  label: "views.detail.tabs.overview.main.subscription.rows.url.label",
                  kind: "code",
                },
                {
                  id: "description",
                  label: "views.detail.tabs.overview.main.subscription.rows.description.label",
                  kind: "text",
                },
                {
                  id: "events",
                  label: "views.detail.tabs.overview.main.subscription.rows.events.label",
                  kind: "code",
                },
                {
                  id: "signing-secret",
                  label: "views.detail.tabs.overview.main.subscription.rows.signing-secret.label",
                  kind: "text",
                },
                {
                  id: "last-success",
                  label: "views.detail.tabs.overview.main.subscription.rows.last-success.label",
                  kind: "text",
                },
                {
                  id: "failing-since",
                  label: "views.detail.tabs.overview.main.subscription.rows.failing-since.label",
                  kind: "text",
                },
              ],
            },
          ],
          side: [
            {
              id: "what-the-receiver-must-do",
              type: "callout",
              title: "views.detail.tabs.overview.side.what-the-receiver-must-do.title",
              tone: "info",
              body: "views.detail.tabs.overview.side.what-the-receiver-must-do.body",
            },
            {
              id: "history",
              type: "timeline",
              title: "views.detail.tabs.overview.side.history.title",
            },
          ],
        },
        {
          id: "deliveries",
          label: "views.detail.tabs.deliveries.label",
          main: [
            {
              id: "what-was-sent",
              type: "table",
              title: "views.detail.tabs.deliveries.main.what-was-sent.title",
              note: "views.detail.tabs.deliveries.main.what-was-sent.note",
              columns: [
                {
                  id: "ev",
                  label: "views.detail.tabs.deliveries.main.what-was-sent.columns.ev.label",
                  kind: "code",
                },
                {
                  id: "s",
                  label: "views.detail.tabs.deliveries.main.what-was-sent.columns.s.label",
                  kind: "chip",
                },
                {
                  id: "code",
                  label: "views.detail.tabs.deliveries.main.what-was-sent.columns.code.label",
                  kind: "code",
                },
                {
                  id: "n",
                  label: "views.detail.tabs.deliveries.main.what-was-sent.columns.n.label",
                  kind: "num",
                },
                {
                  id: "next",
                  label: "views.detail.tabs.deliveries.main.what-was-sent.columns.next.label",
                  kind: "date",
                },
                {
                  id: "at",
                  label: "views.detail.tabs.deliveries.main.what-was-sent.columns.at.label",
                  kind: "date",
                },
              ],
              rowActions: [
                {
                  id: "details",
                  label: "views.detail.tabs.deliveries.main.what-was-sent.rowActions.details.label",
                  icon: "eye",
                  operation: listWebhookDeliveries,
                  to: "dialog:delivery",
                },
                {
                  id: "send-again",
                  label:
                    "views.detail.tabs.deliveries.main.what-was-sent.rowActions.send-again.label",
                  icon: "refresh",
                  operation: resendWebhookDelivery,
                  to: "dialog:resend",
                },
              ],
            },
          ],
        },
        {
          id: "events",
          label: "views.detail.tabs.events.label",
          main: [
            {
              id: "events-of-this-subscription",
              type: "list",
              title: "views.detail.tabs.events.main.events-of-this-subscription.title",
              actions: [
                {
                  id: "change",
                  label:
                    "views.detail.tabs.events.main.events-of-this-subscription.actions.change.label",
                  icon: "edit",
                  operation: updateWebhookSubscription,
                  to: "dialog:edit",
                },
              ],
              items: [
                {
                  id: "kernel-user-registered",
                  label:
                    "views.detail.tabs.events.main.events-of-this-subscription.items.kernel-user-registered.label",
                  description:
                    "views.detail.tabs.events.main.events-of-this-subscription.items.kernel-user-registered.description",
                  icon: "webhook",
                },
                {
                  id: "kernel-user-absorbed",
                  label:
                    "views.detail.tabs.events.main.events-of-this-subscription.items.kernel-user-absorbed.label",
                  description:
                    "views.detail.tabs.events.main.events-of-this-subscription.items.kernel-user-absorbed.description",
                  icon: "webhook",
                },
              ],
            },
          ],
        },
      ],
    },
    form: {
      kind: "form",
      title: "views.form.title",
      subtitle: "views.form.subtitle",
      path: "/system/webhooks/new",
      back: "list",
      sections: [
        {
          id: "receiver",
          title: "views.form.sections.receiver.title",
          fields: [
            {
              id: "url",
              label: "views.form.sections.receiver.fields.url.label",
              kind: "text",
              required: true,
              ltr: true,
              help: "views.form.sections.receiver.fields.url.help",
            },
            {
              id: "desc",
              label: "views.form.sections.receiver.fields.desc.label",
              kind: "textarea",
              help: "views.form.sections.receiver.fields.desc.help",
            },
            {
              id: "on",
              label: "views.form.sections.receiver.fields.on.label",
              kind: "toggle",
            },
          ],
        },
        {
          id: "events",
          title: "views.form.sections.events.title",
          description: "views.form.sections.events.description",
          fields: [
            {
              id: "events",
              label: "views.form.sections.events.fields.events.label",
              kind: "multiselect",
              required: true,
            },
          ],
        },
      ],
      side: [
        {
          id: "every-organisation",
          type: "callout",
          title: "views.form.side.every-organisation.title",
          tone: "warning",
          body: "views.form.side.every-organisation.body",
        },
        {
          id: "callout",
          type: "callout",
          tone: "info",
          body: "views.form.side.callout.body",
        },
      ],
      submit: {
        id: "submit",
        label: "views.form.submit.label",
        operation: createWebhookSubscription,
        to: "dialog:secret",
        toast: "views.form.submit.toast",
      },
    },
    events: {
      kind: "custom",
      title: "views.events.title",
      subtitle: "views.events.subtitle",
      path: "/system/webhooks/events",
      back: "list",
    },
  },
  dialogs: {
    secret: {
      kind: "form",
      icon: "key",
      title: "dialogs.secret.title",
      body: "dialogs.secret.body",
      design: ["code", "callout"],
      confirm: {
        id: "confirm",
        label: "dialogs.secret.confirm.label",
      },
      toast: "dialogs.secret.toast",
    },
    edit: {
      kind: "form",
      icon: "edit",
      title: "dialogs.edit.title",
      fields: [
        {
          id: "url",
          label: "dialogs.edit.fields.url.label",
          kind: "text",
          ltr: true,
        },
        {
          id: "desc",
          label: "dialogs.edit.fields.desc.label",
          kind: "textarea",
        },
        {
          id: "events",
          label: "dialogs.edit.fields.events.label",
          kind: "multiselect",
        },
        {
          id: "on",
          label: "dialogs.edit.fields.on.label",
          kind: "toggle",
          help: "dialogs.edit.fields.on.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.edit.confirm.label",
        operation: updateWebhookSubscription,
      },
      toast: "dialogs.edit.toast",
    },
    off: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.off.title",
      body: "dialogs.off.body",
      confirm: {
        id: "confirm",
        label: "dialogs.off.confirm.label",
        operation: updateWebhookSubscription,
      },
      toast: "dialogs.off.toast",
    },
    delete: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.delete.title",
      body: "dialogs.delete.body",
      confirm: {
        id: "confirm",
        label: "dialogs.delete.confirm.label",
        operation: deleteWebhookSubscription,
      },
      toast: "dialogs.delete.toast",
    },
    rotate: {
      kind: "form",
      icon: "key",
      title: "dialogs.rotate.title",
      body: "dialogs.rotate.body",
      callout: {
        tone: "warning",
        body: "dialogs.rotate.callout.body",
      },
      fields: [
        {
          id: "exp",
          label: "dialogs.rotate.fields.exp.label",
          kind: "toggle",
          help: "dialogs.rotate.fields.exp.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.rotate.confirm.label",
        operation: rotateWebhookSecret,
        to: "dialog:secret",
      },
      toast: "dialogs.rotate.toast",
    },
    test: {
      kind: "confirm",
      icon: "send",
      title: "dialogs.test.title",
      body: "dialogs.test.body",
      callout: {
        tone: "info",
        body: "dialogs.test.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.test.confirm.label",
        operation: sendTestWebhook,
      },
      toast: "dialogs.test.toast",
    },
    resend: {
      kind: "confirm",
      icon: "refresh",
      title: "dialogs.resend.title",
      body: "dialogs.resend.body",
      callout: {
        tone: "warning",
        body: "dialogs.resend.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.resend.confirm.label",
        operation: resendWebhookDelivery,
      },
      toast: "dialogs.resend.toast",
    },
    delivery: {
      kind: "form",
      title: "dialogs.delivery.title",
      design: ["fields", "callout"],
      confirm: {
        id: "confirm",
        label: "dialogs.delivery.confirm.label",
      },
    },
    schema: {
      kind: "form",
      title: "dialogs.schema.title",
      design: ["code"],
      confirm: {
        id: "confirm",
        label: "dialogs.schema.confirm.label",
      },
    },
  },
};
