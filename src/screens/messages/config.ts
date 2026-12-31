/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  deleteMessageOverride,
  getMessage,
  getRecordHistory,
  listAuditLogs,
  listLocales,
  listMessages,
  listTranslatableTypes,
  replaceMessageOverride,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "messages",
  nav: "system.messages",
  title: "title",
  operations: [
    deleteMessageOverride,
    getMessage,
    getRecordHistory,
    listAuditLogs,
    listLocales,
    listMessages,
    listTranslatableTypes,
    replaceMessageOverride,
  ],
  views: {
    list: {
      kind: "list",
      title: "views.list.title",
      subtitle: "views.list.subtitle",
      path: "/system/messages",
      actions: [
        {
          id: "reload",
          label: "views.list.actions.reload.label",
          icon: "refresh",
          operation: listMessages,
        },
      ],
      search: "views.list.search",
      filters: [
        {
          id: "unit",
          label: "views.list.filters.unit.label",
        },
        {
          id: "state",
          label: "views.list.filters.state.label",
        },
      ],
      columns: [
        {
          id: "eff",
          label: "views.list.columns.eff.label",
          kind: "title",
        },
        {
          id: "en",
          label: "views.list.columns.en.label",
          kind: "text",
        },
        {
          id: "base",
          label: "views.list.columns.base.label",
          kind: "text",
        },
        {
          id: "s",
          label: "views.list.columns.s.label",
          kind: "chip",
        },
        {
          id: "by",
          label: "views.list.columns.by.label",
          kind: "text",
        },
      ],
      card: {
        title: "eff",
        sub: "en",
        chips: ["s"],
        meta: ["by"],
      },
      rowActions: [
        {
          id: "open-and-write",
          label: "views.list.rowActions.open-and-write.label",
          icon: "edit",
          operation: getMessage,
          to: "view:message",
        },
        {
          id: "use-the-system-s",
          label: "views.list.rowActions.use-the-system-s.label",
          icon: "undo",
          tone: "danger",
          operation: deleteMessageOverride,
          to: "dialog:remove",
        },
      ],
      open: "view:message",
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
      },
    },
    message: {
      kind: "form",
      title: "views.message.title",
      subtitle: "views.message.subtitle",
      path: "/system/messages/[locale]/[key]",
      back: "list",
      editPath: "/system/messages/[locale]/[key]",
      more: [
        {
          id: "use-the-system-s",
          label: "views.message.more.use-the-system-s.label",
          icon: "undo",
          tone: "danger",
          operation: deleteMessageOverride,
          to: "dialog:remove",
        },
      ],
      sections: [
        {
          id: "the-system-s-text",
          title: "views.message.sections.the-system-s-text.title",
          fields: [
            {
              id: "en",
              label: "views.message.sections.the-system-s-text.fields.en.label",
              kind: "readonly",
            },
            {
              id: "base",
              label: "views.message.sections.the-system-s-text.fields.base.label",
              kind: "readonly",
            },
            {
              id: "effective",
              label: "views.message.sections.the-system-s-text.fields.effective.label",
              kind: "readonly",
            },
          ],
        },
        {
          id: "your-sentence",
          title: "views.message.sections.your-sentence.title",
          fields: [
            {
              id: "message",
              label: "views.message.sections.your-sentence.fields.message.label",
              kind: "textarea",
              required: true,
              help: "views.message.sections.your-sentence.fields.message.help",
            },
          ],
        },
      ],
      side: [
        {
          id: "the-base-changed-after-you-wrote-this",
          type: "callout",
          title: "views.message.side.the-base-changed-after-you-wrote-this.title",
          tone: "warning",
          body: "views.message.side.the-base-changed-after-you-wrote-this.body",
        },
        {
          id: "readers-are-seeing-the-base",
          type: "callout",
          title: "views.message.side.readers-are-seeing-the-base.title",
          tone: "danger",
          body: "views.message.side.readers-are-seeing-the-base.body",
        },
        {
          id: "this-sentence-is-said-nowhere-any-more",
          type: "callout",
          title: "views.message.side.this-sentence-is-said-nowhere-any-more.title",
          tone: "warning",
          body: "views.message.side.this-sentence-is-said-nowhere-any-more.body",
        },
        {
          id: "it-shows-at-once",
          type: "callout",
          title: "views.message.side.it-shows-at-once.title",
          tone: "info",
          body: "views.message.side.it-shows-at-once.body",
        },
        {
          id: "history",
          type: "timeline",
          title: "views.message.side.history.title",
        },
      ],
      submit: {
        id: "submit",
        label: "views.message.submit.label",
        operation: replaceMessageOverride,
        toast: "views.message.submit.toast",
      },
    },
  },
  dialogs: {
    remove: {
      kind: "confirm",
      icon: "undo",
      title: "dialogs.remove.title",
      body: "dialogs.remove.body",
      confirm: {
        id: "confirm",
        label: "dialogs.remove.confirm.label",
        operation: deleteMessageOverride,
      },
      toast: "dialogs.remove.toast",
    },
  },
};
