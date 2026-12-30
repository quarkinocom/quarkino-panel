/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  downloadCaseDocument,
  getCase,
  listPendingCaseDocuments,
  listUploadPolicies,
  mintCaseDocumentDownloadToken,
  reviewCaseDocument,
  runBulkAction,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "case-documents",
  nav: "engagement.case_documents",
  title: "title",
  operations: [
    downloadCaseDocument,
    getCase,
    listPendingCaseDocuments,
    listUploadPolicies,
    mintCaseDocumentDownloadToken,
    reviewCaseDocument,
    runBulkAction,
  ],
  views: {
    list: {
      kind: "list",
      title: "title",
      subtitle: "views.list.subtitle",
      path: "/engagement/cases/documents",
      actions: [
        {
          id: "upload-policies",
          label: "views.list.actions.upload-policies.label",
          icon: "external",
          operation: listUploadPolicies,
        },
      ],
      filters: [
        {
          id: "document-label",
          label: "views.list.filters.document-label.label",
        },
      ],
      columns: [
        {
          id: "doc",
          label: "views.list.columns.doc.label",
          kind: "title",
        },
        {
          id: "case",
          label: "views.list.columns.case.label",
          kind: "code",
        },
        {
          id: "owner",
          label: "views.list.columns.owner.label",
          kind: "code",
        },
        {
          id: "st",
          label: "views.list.columns.st.label",
          kind: "chip",
        },
        {
          id: "at",
          label: "views.list.columns.at.label",
          kind: "date",
        },
      ],
      card: {
        title: "doc",
        sub: "case",
        chips: ["st"],
        meta: ["at"],
      },
      rowActions: [
        {
          id: "open-the-file",
          label: "views.list.rowActions.open-the-file.label",
          icon: "download",
          operation: mintCaseDocumentDownloadToken,
          to: "dialog:download",
        },
        {
          id: "approve",
          label: "views.list.rowActions.approve.label",
          icon: "check",
          operation: reviewCaseDocument,
          toast: "views.list.rowActions.approve.toast",
        },
        {
          id: "reject-with-a-note",
          label: "views.list.rowActions.reject-with-a-note.label",
          icon: "x",
          tone: "danger",
          operation: reviewCaseDocument,
          to: "dialog:review",
        },
        {
          id: "open-the-case",
          label: "views.list.rowActions.open-the-case.label",
          icon: "folder",
          operation: getCase,
        },
      ],
      bulk: [
        {
          id: "approve",
          label: "views.list.bulk.approve.label",
          icon: "check",
          primary: true,
          operation: runBulkAction,
        },
        {
          id: "reject",
          label: "views.list.bulk.reject.label",
          icon: "x",
          tone: "danger",
          operation: runBulkAction,
        },
      ],
      open: "dialog:review",
      callout: {
        tone: "info",
        body: "views.list.callout.body",
      },
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
        icon: "fileCheck",
      },
    },
  },
  dialogs: {
    review: {
      kind: "form",
      icon: "fileCheck",
      title: "dialogs.review.title",
      callout: {
        tone: "info",
        body: "dialogs.review.callout.body",
      },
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
            },
          ],
        },
        {
          id: "note",
          label: "dialogs.review.fields.note.label",
          kind: "textarea",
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
