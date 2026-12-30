/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  assignCase,
  downloadCaseDocument,
  getCase,
  getUser,
  listCaseAssignees,
  listCases,
  mintCaseDocumentDownloadToken,
  reviewCaseDocument,
  runBulkAction,
  updateCaseStatus,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "cases",
  nav: "engagement.cases",
  title: "title",
  operations: [
    assignCase,
    downloadCaseDocument,
    getCase,
    getUser,
    listCaseAssignees,
    listCases,
    mintCaseDocumentDownloadToken,
    reviewCaseDocument,
    runBulkAction,
    updateCaseStatus,
  ],
  views: {
    list: {
      kind: "list",
      title: "title",
      subtitle: "views.list.subtitle",
      path: "/engagement/cases",
      search: "views.list.search",
      filters: [
        {
          id: "type",
          label: "views.list.filters.type.label",
        },
        {
          id: "submitted",
          label: "views.list.filters.submitted.label",
        },
        {
          id: "label",
          label: "views.list.filters.label.label",
        },
      ],
      columns: [
        {
          id: "code",
          label: "views.list.columns.code.label",
          kind: "code",
        },
        {
          id: "entry",
          label: "views.list.columns.entry.label",
          kind: "title",
        },
        {
          id: "owner",
          label: "views.list.columns.owner.label",
          kind: "code",
        },
        {
          id: "status",
          label: "views.list.columns.status.label",
          kind: "chip",
        },
        {
          id: "who",
          label: "views.list.columns.who.label",
          kind: "person",
        },
        {
          id: "sub",
          label: "views.list.columns.sub.label",
          kind: "date",
        },
        {
          id: "upd",
          label: "views.list.columns.upd.label",
          kind: "date",
        },
      ],
      card: {
        title: "code",
        sub: "entry",
        chips: ["status"],
        meta: ["who", "sub"],
      },
      rowActions: [
        {
          id: "open",
          label: "views.list.rowActions.open.label",
          icon: "eye",
          operation: getCase,
          to: "view:detail",
        },
        {
          id: "take-it",
          label: "views.list.rowActions.take-it.label",
          icon: "user",
          operation: assignCase,
          toast: "views.list.rowActions.take-it.toast",
        },
        {
          id: "assign-to",
          label: "views.list.rowActions.assign-to.label",
          icon: "users",
          operation: assignCase,
          to: "dialog:assign",
        },
        {
          id: "move-to-a-status",
          label: "views.list.rowActions.move-to-a-status.label",
          icon: "flag",
          operation: updateCaseStatus,
          to: "dialog:status",
        },
      ],
      bulk: [
        {
          id: "set-status",
          label: "views.list.bulk.set-status.label",
          icon: "flag",
          primary: true,
          operation: runBulkAction,
        },
        {
          id: "label",
          label: "views.list.bulk.label.label",
          icon: "tags",
          operation: runBulkAction,
          toast: "views.list.bulk.label.toast",
        },
        {
          id: "remove-a-label",
          label: "views.list.bulk.remove-a-label.label",
          icon: "tags",
          operation: runBulkAction,
        },
      ],
      open: "view:detail",
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
        icon: "folder",
      },
    },
    detail: {
      kind: "detail",
      title: "title",
      path: "/engagement/cases/[id]",
      back: "list",
      actions: [
        {
          id: "assign",
          label: "views.detail.actions.assign.label",
          icon: "users",
          operation: assignCase,
          to: "dialog:assign",
        },
        {
          id: "move-to-a-status",
          label: "views.detail.actions.move-to-a-status.label",
          icon: "flag",
          primary: true,
          operation: updateCaseStatus,
          to: "dialog:status",
        },
      ],
      more: [
        {
          id: "take-it",
          label: "views.detail.more.take-it.label",
          icon: "user",
          operation: assignCase,
          toast: "views.detail.more.take-it.toast",
        },
        {
          id: "unassign",
          label: "views.detail.more.unassign.label",
          icon: "x",
          operation: assignCase,
          toast: "views.detail.more.unassign.toast",
        },
        {
          id: "open-the-applicant-s-account",
          label: "views.detail.more.open-the-applicant-s-account.label",
          icon: "external",
          operation: getUser,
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
          id: "answers",
          label: "views.detail.tabs.answers.label",
          main: [
            {
              id: "form-answers",
              type: "custom",
              design: "answers",
              title: "views.detail.tabs.answers.main.form-answers.title",
            },
            {
              id: "documents",
              type: "table",
              title: "views.detail.tabs.answers.main.documents.title",
              columns: [
                {
                  id: "type",
                  label: "views.detail.tabs.answers.main.documents.columns.type.label",
                  kind: "title",
                },
                {
                  id: "st",
                  label: "views.detail.tabs.answers.main.documents.columns.st.label",
                  kind: "chip",
                },
                {
                  id: "note",
                  label: "views.detail.tabs.answers.main.documents.columns.note.label",
                  kind: "text",
                },
                {
                  id: "at",
                  label: "views.detail.tabs.answers.main.documents.columns.at.label",
                  kind: "date",
                },
              ],
              rowActions: [
                {
                  id: "open-the-file",
                  label: "views.detail.tabs.answers.main.documents.rowActions.open-the-file.label",
                  icon: "download",
                  operation: mintCaseDocumentDownloadToken,
                  to: "dialog:download",
                },
                {
                  id: "approve",
                  label: "views.detail.tabs.answers.main.documents.rowActions.approve.label",
                  icon: "check",
                  operation: reviewCaseDocument,
                  toast: "views.detail.tabs.answers.main.documents.rowActions.approve.toast",
                },
                {
                  id: "reject-with-a-note",
                  label:
                    "views.detail.tabs.answers.main.documents.rowActions.reject-with-a-note.label",
                  icon: "x",
                  tone: "danger",
                  operation: reviewCaseDocument,
                  to: "dialog:review",
                },
              ],
            },
          ],
          side: [
            {
              id: "case",
              type: "fields",
              title: "views.detail.tabs.answers.side.case.title",
              rows: [
                {
                  id: "assignee",
                  label: "views.detail.tabs.answers.side.case.rows.assignee.label",
                  kind: "text",
                },
                {
                  id: "created",
                  label: "views.detail.tabs.answers.side.case.rows.created.label",
                  kind: "text",
                },
                {
                  id: "updated",
                  label: "views.detail.tabs.answers.side.case.rows.updated.label",
                  kind: "text",
                },
              ],
            },
          ],
        },
        {
          id: "timeline",
          label: "views.detail.tabs.timeline.label",
          main: [
            {
              id: "what-happened",
              type: "timeline",
              title: "views.detail.tabs.timeline.main.what-happened.title",
              note: "views.detail.tabs.timeline.main.what-happened.note",
            },
          ],
        },
      ],
    },
  },
  dialogs: {
    assign: {
      kind: "form",
      icon: "users",
      title: "dialogs.assign.title",
      body: "dialogs.assign.body",
      fields: [
        {
          id: "assignee",
          label: "dialogs.assign.fields.assignee.label",
          kind: "select",
          help: "dialogs.assign.fields.assignee.help",
          placeholder: "dialogs.assign.fields.assignee.placeholder",
          options: [
            {
              id: "nobody",
              label: "dialogs.assign.fields.assignee.options.nobody.label",
            },
            {
              id: "sara-mohammadi",
              label: "dialogs.assign.fields.assignee.options.sara-mohammadi.label",
            },
            {
              id: "amir-kazemi",
              label: "dialogs.assign.fields.assignee.options.amir-kazemi.label",
            },
            {
              id: "ali-nouri",
              label: "dialogs.assign.fields.assignee.options.ali-nouri.label",
            },
          ],
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.assign.confirm.label",
        operation: assignCase,
      },
      toast: "dialogs.assign.toast",
    },
    status: {
      kind: "form",
      icon: "flag",
      title: "dialogs.status.title",
      callout: {
        tone: "warning",
        body: "dialogs.status.callout.body",
      },
      fields: [
        {
          id: "status",
          label: "dialogs.status.fields.status.label",
          kind: "radio",
          options: [
            {
              id: "draft",
              label: "dialogs.status.fields.status.options.draft.label",
            },
            {
              id: "submitted",
              label: "dialogs.status.fields.status.options.submitted.label",
            },
            {
              id: "needs-info",
              label: "dialogs.status.fields.status.options.needs-info.label",
              description: "dialogs.status.fields.status.options.needs-info.description",
            },
            {
              id: "closed",
              label: "dialogs.status.fields.status.options.closed.label",
            },
          ],
        },
        {
          id: "note",
          label: "dialogs.status.fields.note.label",
          kind: "textarea",
          help: "dialogs.status.fields.note.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.status.confirm.label",
        operation: updateCaseStatus,
      },
      toast: "dialogs.status.toast",
    },
    review: {
      kind: "form",
      icon: "fileCheck",
      title: "dialogs.review.title",
      body: "dialogs.review.body",
      fields: [
        {
          id: "status",
          label: "dialogs.review.fields.status.label",
          kind: "radio",
          options: [
            {
              id: "approve",
              label: "dialogs.review.fields.status.options.approve.label",
            },
            {
              id: "reject",
              label: "dialogs.review.fields.status.options.reject.label",
              description: "dialogs.review.fields.status.options.reject.description",
            },
          ],
        },
        {
          id: "note",
          label: "dialogs.review.fields.note.label",
          kind: "textarea",
          required: true,
          help: "dialogs.review.fields.note.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.review.confirm.label",
        operation: reviewCaseDocument,
      },
      toast: "dialogs.review.toast",
    },
    download: {
      kind: "confirm",
      icon: "download",
      title: "dialogs.download.title",
      confirm: {
        id: "confirm",
        label: "dialogs.download.confirm.label",
        operation: downloadCaseDocument,
      },
      toast: "dialogs.download.toast",
    },
    docNotRecorded: {
      kind: "confirm",
      icon: "alert",
      title: "dialogs.docNotRecorded.title",
      callout: {
        tone: "danger",
        body: "dialogs.docNotRecorded.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.docNotRecorded.confirm.label",
        operation: mintCaseDocumentDownloadToken,
        to: "dialog:download",
      },
      toast: "dialogs.docNotRecorded.toast",
    },
  },
};
