/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  downloadSubmissionFile,
  exportFormSubmissions,
  getSubmission,
  getUser,
  listSubmissions,
  markSubmissionRead,
  replyToSubmission,
  runBulkAction,
  updateSubmissionStatus,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "submissions",
  nav: "engagement.leads",
  title: "title",
  operations: [
    downloadSubmissionFile,
    exportFormSubmissions,
    getSubmission,
    getUser,
    listSubmissions,
    markSubmissionRead,
    replyToSubmission,
    runBulkAction,
    updateSubmissionStatus,
  ],
  views: {
    list: {
      kind: "list",
      title: "title",
      path: "/engagement/submissions",
      actions: [
        {
          id: "export-a-form-s-leads",
          label: "views.list.actions.export-a-form-s-leads.label",
          icon: "download",
          operation: exportFormSubmissions,
          to: "dialog:export",
        },
      ],
      search: "views.list.search",
      filters: [
        {
          id: "form",
          label: "views.list.filters.form.label",
        },
        {
          id: "status",
          label: "views.list.filters.status.label",
        },
        {
          id: "read",
          label: "views.list.filters.read.label",
        },
        {
          id: "label",
          label: "views.list.filters.label.label",
        },
        {
          id: "received",
          label: "views.list.filters.received.label",
        },
      ],
      columns: [
        {
          id: "who",
          label: "views.list.columns.who.label",
          kind: "person",
        },
        {
          id: "form",
          label: "views.list.columns.form.label",
          kind: "text",
        },
        {
          id: "status",
          label: "views.list.columns.status.label",
          kind: "chip",
        },
        {
          id: "read",
          label: "views.list.columns.read.label",
          kind: "chip",
        },
        {
          id: "replies",
          label: "views.list.columns.replies.label",
          kind: "num",
        },
        {
          id: "at",
          label: "views.list.columns.at.label",
          kind: "date",
        },
      ],
      card: {
        title: "who",
        sub: "form",
        chips: ["status"],
        meta: ["at"],
        end: "replies",
      },
      rowActions: [
        {
          id: "open",
          label: "views.list.rowActions.open.label",
          icon: "eye",
          operation: getSubmission,
          to: "view:detail",
        },
        {
          id: "mark-as-read",
          label: "views.list.rowActions.mark-as-read.label",
          icon: "check",
          operation: markSubmissionRead,
          toast: "views.list.rowActions.mark-as-read.toast",
        },
        {
          id: "mark-as-unread",
          label: "views.list.rowActions.mark-as-unread.label",
          icon: "mail",
          operation: markSubmissionRead,
          toast: "views.list.rowActions.mark-as-unread.toast",
        },
        {
          id: "reply-by-email",
          label: "views.list.rowActions.reply-by-email.label",
          icon: "send",
          operation: replyToSubmission,
          to: "dialog:reply",
        },
        {
          id: "copy-the-phone-number",
          label: "views.list.rowActions.copy-the-phone-number.label",
          icon: "phone",
          toast: "views.list.rowActions.copy-the-phone-number.toast",
        },
        {
          id: "change-status",
          label: "views.list.rowActions.change-status.label",
          icon: "flag",
          operation: updateSubmissionStatus,
          to: "dialog:status",
        },
        {
          id: "archive",
          label: "views.list.rowActions.archive.label",
          icon: "archive",
          operation: updateSubmissionStatus,
          toast: "views.list.rowActions.archive.toast",
        },
      ],
      bulk: [
        {
          id: "mark-read",
          label: "views.list.bulk.mark-read.label",
          icon: "check",
          operation: runBulkAction,
        },
        {
          id: "mark-unread",
          label: "views.list.bulk.mark-unread.label",
          icon: "mail",
          operation: runBulkAction,
        },
        {
          id: "set-status",
          label: "views.list.bulk.set-status.label",
          icon: "flag",
          primary: true,
          operation: runBulkAction,
        },
      ],
      open: "view:detail",
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
        icon: "inbox",
      },
    },
    detail: {
      kind: "detail",
      title: "title",
      path: "/engagement/submissions/[id]",
      back: "list",
      actions: [
        {
          id: "change-status",
          label: "views.detail.actions.change-status.label",
          icon: "flag",
          operation: updateSubmissionStatus,
          to: "dialog:status",
        },
        {
          id: "reply-by-email",
          label: "views.detail.actions.reply-by-email.label",
          icon: "send",
          primary: true,
          operation: replyToSubmission,
          to: "dialog:reply",
        },
      ],
      more: [
        {
          id: "mark-as-unread",
          label: "views.detail.more.mark-as-unread.label",
          icon: "mail",
          operation: markSubmissionRead,
          toast: "views.detail.more.mark-as-unread.toast",
        },
        {
          id: "close",
          label: "views.detail.more.close.label",
          icon: "check",
          operation: updateSubmissionStatus,
          toast: "views.detail.more.close.toast",
        },
        {
          id: "archive",
          label: "views.detail.more.archive.label",
          icon: "archive",
          operation: updateSubmissionStatus,
          toast: "views.detail.more.archive.toast",
        },
        {
          id: "export-this-form-s-leads",
          label: "views.detail.more.export-this-form-s-leads.label",
          icon: "download",
          operation: exportFormSubmissions,
          to: "dialog:export",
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
          id: "message",
          label: "views.detail.tabs.message.label",
          main: [
            {
              id: "form-answers",
              type: "custom",
              design: "answers",
              title: "views.detail.tabs.message.main.form-answers.title",
              note: "views.detail.tabs.message.main.form-answers.note",
            },
            {
              id: "files-the-sender-attached",
              type: "custom",
              design: "files",
              title: "views.detail.tabs.message.main.files-the-sender-attached.title",
            },
            {
              id: "answer-on-this-number",
              type: "callout",
              title: "views.detail.tabs.message.main.answer-on-this-number.title",
              tone: "info",
              body: "views.detail.tabs.message.main.answer-on-this-number.body",
              action: {
                id: "copy-the-phone-number",
                label: "views.detail.tabs.message.main.answer-on-this-number.action.label",
                icon: "phone",
                toast: "views.detail.tabs.message.main.answer-on-this-number.action.toast",
              },
            },
            {
              id: "replies-sent",
              type: "timeline",
              title: "views.detail.tabs.message.main.replies-sent.title",
              actions: [
                {
                  id: "new-reply",
                  label: "views.detail.tabs.message.main.replies-sent.actions.new-reply.label",
                  icon: "send",
                  operation: replyToSubmission,
                  to: "dialog:reply",
                },
              ],
            },
          ],
          side: [
            {
              id: "sender",
              type: "fields",
              title: "views.detail.tabs.message.side.sender.title",
              actions: [
                {
                  id: "open-the-account",
                  label: "views.detail.tabs.message.side.sender.actions.open-the-account.label",
                  icon: "external",
                  operation: getUser,
                },
              ],
              rows: [
                {
                  id: "account",
                  label: "views.detail.tabs.message.side.sender.rows.account.label",
                  kind: "text",
                },
                {
                  id: "contact-email",
                  label: "views.detail.tabs.message.side.sender.rows.contact-email.label",
                  kind: "code",
                },
                {
                  id: "contact-phone",
                  label: "views.detail.tabs.message.side.sender.rows.contact-phone.label",
                  kind: "code",
                },
              ],
            },
            {
              id: "the-sender-s-answer-does-not-come-here",
              type: "callout",
              title: "views.detail.tabs.message.side.the-sender-s-answer-does-not-come-here.title",
              tone: "info",
              body: "views.detail.tabs.message.side.the-sender-s-answer-does-not-come-here.body",
            },
          ],
        },
        {
          id: "replies",
          label: "views.detail.tabs.replies.label",
          main: [
            {
              id: "replies-and-delivery",
              type: "table",
              title: "views.detail.tabs.replies.main.replies-and-delivery.title",
              note: "views.detail.tabs.replies.main.replies-and-delivery.note",
              columns: [
                {
                  id: "by",
                  label: "views.detail.tabs.replies.main.replies-and-delivery.columns.by.label",
                  kind: "person",
                },
                {
                  id: "body",
                  label: "views.detail.tabs.replies.main.replies-and-delivery.columns.body.label",
                  kind: "text",
                },
                {
                  id: "state",
                  label: "views.detail.tabs.replies.main.replies-and-delivery.columns.state.label",
                  kind: "chip",
                },
                {
                  id: "at",
                  label: "views.detail.tabs.replies.main.replies-and-delivery.columns.at.label",
                  kind: "date",
                },
              ],
            },
          ],
        },
      ],
    },
  },
  dialogs: {
    reply: {
      kind: "form",
      icon: "send",
      title: "dialogs.reply.title",
      callout: {
        tone: "warning",
        body: "dialogs.reply.callout.body",
      },
      fields: [
        {
          id: "to",
          label: "dialogs.reply.fields.to.label",
          kind: "readonly",
        },
        {
          id: "body",
          label: "dialogs.reply.fields.body.label",
          kind: "textarea",
          required: true,
          help: "dialogs.reply.fields.body.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.reply.confirm.label",
        operation: replyToSubmission,
      },
      toast: "dialogs.reply.toast",
    },
    status: {
      kind: "form",
      icon: "flag",
      title: "dialogs.status.title",
      body: "dialogs.status.body",
      fields: [
        {
          id: "status",
          label: "dialogs.status.fields.status.label",
          kind: "radio",
          options: [
            {
              id: "new",
              label: "dialogs.status.fields.status.options.new.label",
              description: "dialogs.status.fields.status.options.new.description",
            },
            {
              id: "in-progress",
              label: "dialogs.status.fields.status.options.in-progress.label",
              description: "dialogs.status.fields.status.options.in-progress.description",
            },
            {
              id: "closed",
              label: "dialogs.status.fields.status.options.closed.label",
              description: "dialogs.status.fields.status.options.closed.description",
            },
            {
              id: "archived",
              label: "dialogs.status.fields.status.options.archived.label",
              description: "dialogs.status.fields.status.options.archived.description",
            },
          ],
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.status.confirm.label",
        operation: updateSubmissionStatus,
      },
      toast: "dialogs.status.toast",
    },
    export: {
      kind: "form",
      icon: "download",
      title: "dialogs.export.title",
      body: "dialogs.export.body",
      fields: [
        {
          id: "form",
          label: "dialogs.export.fields.form.label",
          kind: "select",
          required: true,
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.export.confirm.label",
        operation: exportFormSubmissions,
      },
      toast: "dialogs.export.toast",
    },
  },
};
