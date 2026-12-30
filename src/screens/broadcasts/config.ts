/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  cancelBroadcast,
  createBroadcast,
  deleteBroadcast,
  getBroadcast,
  getBroadcastMessage,
  getUser,
  listBroadcastDeliveries,
  listBroadcasts,
  previewBroadcast,
  sendBroadcast,
  updateBroadcast,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "broadcasts",
  nav: "system.broadcasts",
  title: "title",
  operations: [
    cancelBroadcast,
    createBroadcast,
    deleteBroadcast,
    getBroadcast,
    getBroadcastMessage,
    getUser,
    listBroadcastDeliveries,
    listBroadcasts,
    previewBroadcast,
    sendBroadcast,
    updateBroadcast,
  ],
  views: {
    list: {
      kind: "list",
      title: "title",
      path: "/engagement/broadcasts",
      actions: [
        {
          id: "new-broadcast",
          label: "views.list.actions.new-broadcast.label",
          icon: "plus",
          primary: true,
          operation: createBroadcast,
          to: "view:form",
        },
      ],
      search: "views.list.search",
      filters: [
        {
          id: "status",
          label: "views.list.filters.status.label",
        },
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
          id: "status",
          label: "views.list.columns.status.label",
          kind: "chip",
        },
        {
          id: "cls",
          label: "views.list.columns.cls.label",
          kind: "chip",
        },
        {
          id: "aud",
          label: "views.list.columns.aud.label",
          kind: "text",
        },
        {
          id: "when",
          label: "views.list.columns.when.label",
          kind: "date",
        },
      ],
      card: {
        title: "title",
        chips: ["status"],
        meta: ["aud", "when"],
      },
      rowActions: [
        {
          id: "open",
          label: "views.list.rowActions.open.label",
          icon: "eye",
          operation: getBroadcast,
          to: "view:detail",
        },
        {
          id: "edit-draft",
          label: "views.list.rowActions.edit-draft.label",
          icon: "edit",
          operation: updateBroadcast,
          to: "view:form",
        },
        {
          id: "see-the-message",
          label: "views.list.rowActions.see-the-message.label",
          icon: "mail",
          operation: getBroadcastMessage,
          to: "dialog:message",
        },
        {
          id: "test-and-estimate",
          label: "views.list.rowActions.test-and-estimate.label",
          icon: "eye",
          operation: previewBroadcast,
          to: "dialog:preview",
        },
        {
          id: "send",
          label: "views.list.rowActions.send.label",
          icon: "send",
          operation: sendBroadcast,
          to: "dialog:send",
        },
        {
          id: "stop",
          label: "views.list.rowActions.stop.label",
          icon: "pause",
          tone: "danger",
          operation: cancelBroadcast,
          to: "dialog:cancel",
        },
        {
          id: "delete-draft",
          label: "views.list.rowActions.delete-draft.label",
          icon: "trash",
          tone: "danger",
          operation: deleteBroadcast,
          to: "dialog:delete",
        },
      ],
      open: "view:detail",
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
        icon: "send",
        action: {
          id: "new-broadcast",
          label: "views.list.empty.action.label",
          icon: "plus",
          to: "view:form",
        },
      },
    },
    detail: {
      kind: "detail",
      title: "title",
      path: "/engagement/broadcasts/[id]",
      back: "list",
      actions: [
        {
          id: "edit-draft",
          label: "views.detail.actions.edit-draft.label",
          icon: "edit",
          operation: updateBroadcast,
          to: "view:form",
        },
        {
          id: "test-and-estimate",
          label: "views.detail.actions.test-and-estimate.label",
          icon: "eye",
          operation: previewBroadcast,
          to: "dialog:preview",
        },
        {
          id: "send",
          label: "views.detail.actions.send.label",
          icon: "send",
          primary: true,
          operation: sendBroadcast,
          to: "dialog:send",
        },
        {
          id: "stop-sending",
          label: "views.detail.actions.stop-sending.label",
          icon: "pause",
          tone: "danger",
          primary: true,
          operation: cancelBroadcast,
          to: "dialog:cancel",
        },
      ],
      more: [
        {
          id: "see-the-message",
          label: "views.detail.more.see-the-message.label",
          icon: "mail",
          operation: getBroadcastMessage,
          to: "dialog:message",
        },
        {
          id: "refresh-counts",
          label: "views.detail.more.refresh-counts.label",
          icon: "refresh",
          operation: getBroadcast,
        },
        {
          id: "delete-draft",
          label: "views.detail.more.delete-draft.label",
          icon: "trash",
          tone: "danger",
          operation: deleteBroadcast,
          to: "dialog:delete",
        },
      ],
      callout: {
        id: "callout",
        type: "callout",
        title: "views.detail.callout.title",
        tone: "info",
        body: "views.detail.callout.body",
      },
      tabs: [
        {
          id: "overview",
          label: "views.detail.tabs.overview.label",
          main: [
            {
              id: "stats",
              type: "stats",
              items: [
                {
                  id: "sent",
                  label: "views.detail.tabs.overview.main.stats.items.sent.label",
                  kind: "text",
                },
                {
                  id: "pending",
                  label: "views.detail.tabs.overview.main.stats.items.pending.label",
                  kind: "text",
                },
                {
                  id: "skipped",
                  label: "views.detail.tabs.overview.main.stats.items.skipped.label",
                  kind: "text",
                },
                {
                  id: "failed",
                  label: "views.detail.tabs.overview.main.stats.items.failed.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "progress",
              type: "custom",
              design: "bars",
              title: "views.detail.tabs.overview.main.progress.title",
            },
            {
              id: "bars",
              type: "custom",
              design: "bars",
            },
          ],
          side: [
            {
              id: "details",
              type: "fields",
              title: "views.detail.tabs.overview.side.details.title",
              rows: [
                {
                  id: "channel",
                  label: "views.detail.tabs.overview.side.details.rows.channel.label",
                  kind: "text",
                },
                {
                  id: "audience",
                  label: "views.detail.tabs.overview.side.details.rows.audience.label",
                  kind: "code",
                },
                {
                  id: "class",
                  label: "views.detail.tabs.overview.side.details.rows.class.label",
                  kind: "chip",
                },
                {
                  id: "locales",
                  label: "views.detail.tabs.overview.side.details.rows.locales.label",
                  kind: "text",
                },
                {
                  id: "scheduled",
                  label: "views.detail.tabs.overview.side.details.rows.scheduled.label",
                  kind: "text",
                },
                {
                  id: "queued",
                  label: "views.detail.tabs.overview.side.details.rows.queued.label",
                  kind: "text",
                },
                {
                  id: "started",
                  label: "views.detail.tabs.overview.side.details.rows.started.label",
                  kind: "text",
                },
                {
                  id: "created-by",
                  label: "views.detail.tabs.overview.side.details.rows.created-by.label",
                  kind: "text",
                },
              ],
            },
          ],
        },
        {
          id: "not-delivered",
          label: "views.detail.tabs.not-delivered.label",
          main: [
            {
              id: "callout",
              type: "callout",
              tone: "info",
              body: "views.detail.tabs.not-delivered.main.callout.body",
            },
            {
              id: "failed",
              type: "table",
              title: "views.detail.tabs.not-delivered.main.failed.title",
              columns: [
                {
                  id: "user",
                  label: "views.detail.tabs.not-delivered.main.failed.columns.user.label",
                  kind: "code",
                },
                {
                  id: "reason",
                  label: "views.detail.tabs.not-delivered.main.failed.columns.reason.label",
                  kind: "text",
                },
                {
                  id: "cls",
                  label: "views.detail.tabs.not-delivered.main.failed.columns.cls.label",
                  kind: "chip",
                },
                {
                  id: "n",
                  label: "views.detail.tabs.not-delivered.main.failed.columns.n.label",
                  kind: "num",
                },
                {
                  id: "loc",
                  label: "views.detail.tabs.not-delivered.main.failed.columns.loc.label",
                  kind: "code",
                },
              ],
              rowActions: [
                {
                  id: "open-the-account",
                  label:
                    "views.detail.tabs.not-delivered.main.failed.rowActions.open-the-account.label",
                  icon: "user",
                  operation: getUser,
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
      path: "/engagement/broadcasts/new",
      back: "list",
      editPath: "/engagement/broadcasts/[id]/edit",
      sections: [
        {
          id: "basics",
          title: "views.form.sections.basics.title",
          fields: [
            {
              id: "title",
              label: "views.form.sections.basics.fields.title.label",
              kind: "text",
              required: true,
              help: "views.form.sections.basics.fields.title.help",
            },
            {
              id: "class",
              label: "views.form.sections.basics.fields.class.label",
              kind: "radio",
              help: "views.form.sections.basics.fields.class.help",
              options: [
                {
                  id: "service",
                  label: "views.form.sections.basics.fields.class.options.service.label",
                  description:
                    "views.form.sections.basics.fields.class.options.service.description",
                },
                {
                  id: "marketing",
                  label: "views.form.sections.basics.fields.class.options.marketing.label",
                  description:
                    "views.form.sections.basics.fields.class.options.marketing.description",
                },
              ],
            },
            {
              id: "confirmService",
              label: "views.form.sections.basics.fields.confirmService.label",
              kind: "toggle",
              help: "views.form.sections.basics.fields.confirmService.help",
            },
            {
              id: "channel",
              label: "views.form.sections.basics.fields.channel.label",
              kind: "select",
              required: true,
              width: "half",
            },
            {
              id: "audience",
              label: "views.form.sections.basics.fields.audience.label",
              kind: "select",
              required: true,
              width: "half",
            },
            {
              id: "provider",
              label: "views.form.sections.basics.fields.provider.label",
              kind: "select",
              width: "half",
              help: "views.form.sections.basics.fields.provider.help",
            },
            {
              id: "scheduledAt",
              label: "views.form.sections.basics.fields.scheduledAt.label",
              kind: "datetime",
              help: "views.form.sections.basics.fields.scheduledAt.help",
              placeholder: "views.form.sections.basics.fields.scheduledAt.placeholder",
            },
          ],
        },
        {
          id: "content",
          title: "views.form.sections.content.title",
          description: "views.form.sections.content.description",
          fields: [
            {
              id: "subject",
              label: "views.form.sections.content.fields.subject.label",
              kind: "translations",
              required: true,
              help: "views.form.sections.content.fields.subject.help",
            },
            {
              id: "text",
              label: "views.form.sections.content.fields.text.label",
              kind: "translations",
              required: true,
              help: "views.form.sections.content.fields.text.help",
            },
            {
              id: "buttons",
              label: "views.form.sections.content.fields.buttons.label",
              kind: "repeater",
              help: "views.form.sections.content.fields.buttons.help",
              columns: [
                {
                  id: "label",
                  label: "views.form.sections.content.fields.buttons.columns.label.label",
                },
                {
                  id: "url-or-data",
                  label: "views.form.sections.content.fields.buttons.columns.url-or-data.label",
                },
              ],
              add: "views.form.sections.content.fields.buttons.add",
            },
            {
              id: "asset",
              label: "views.form.sections.content.fields.asset.label",
              kind: "text",
              help: "views.form.sections.content.fields.asset.help",
            },
          ],
        },
      ],
      side: [
        {
          id: "no-channel-to-send-on",
          type: "callout",
          title: "views.form.side.no-channel-to-send-on.title",
          tone: "warning",
          body: "views.form.side.no-channel-to-send-on.body",
          action: {
            id: "set-up-a-channel",
            label: "views.form.side.no-channel-to-send-on.action.label",
            icon: "plus",
          },
        },
        {
          id: "before-sending",
          type: "callout",
          title: "views.form.side.before-sending.title",
          tone: "warning",
          body: "views.form.side.before-sending.body",
        },
      ],
      submit: {
        id: "submit",
        label: "views.form.submit.label",
        operation: createBroadcast,
        toast: "views.form.submit.toast",
      },
    },
  },
  dialogs: {
    message: {
      kind: "form",
      icon: "mail",
      title: "dialogs.message.title",
      fields: [
        {
          id: "locale",
          label: "dialogs.message.fields.locale.label",
          kind: "select",
        },
      ],
      design: ["callout", "preview", "text"],
      confirm: {
        id: "confirm",
        label: "dialogs.message.confirm.label",
      },
    },
    delete: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.delete.title",
      body: "dialogs.delete.body",
      confirm: {
        id: "confirm",
        label: "dialogs.delete.confirm.label",
        operation: deleteBroadcast,
      },
      toast: "dialogs.delete.toast",
    },
    preview: {
      kind: "form",
      icon: "eye",
      title: "dialogs.preview.title",
      callout: {
        tone: "warning",
        body: "dialogs.preview.callout.body",
      },
      fields: [
        {
          id: "locale",
          label: "dialogs.preview.fields.locale.label",
          kind: "select",
        },
      ],
      design: ["stats", "list"],
      confirm: {
        id: "confirm",
        label: "dialogs.preview.confirm.label",
        operation: previewBroadcast,
      },
      toast: "dialogs.preview.toast",
    },
    send: {
      kind: "confirm",
      tone: "danger",
      icon: "send",
      title: "dialogs.send.title",
      body: "dialogs.send.body",
      callout: {
        tone: "warning",
        body: "dialogs.send.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.send.confirm.label",
        operation: sendBroadcast,
      },
      toast: "dialogs.send.toast",
    },
    cancel: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.cancel.title",
      body: "dialogs.cancel.body",
      confirm: {
        id: "confirm",
        label: "dialogs.cancel.confirm.label",
        operation: cancelBroadcast,
      },
      toast: "dialogs.cancel.toast",
    },
  },
};
