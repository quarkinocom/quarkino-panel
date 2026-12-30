/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  exportNewsletterSubscribers,
  getNewsletterSubscriber,
  listNewsletterSubscribers,
  unsubscribeNewsletterSubscriber,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "newsletter",
  nav: "engagement.newsletter",
  title: "title",
  operations: [
    exportNewsletterSubscribers,
    getNewsletterSubscriber,
    listNewsletterSubscribers,
    unsubscribeNewsletterSubscriber,
  ],
  views: {
    list: {
      kind: "list",
      title: "title",
      subtitle: "views.list.subtitle",
      path: "/engagement/newsletter",
      actions: [
        {
          id: "export-csv",
          label: "views.list.actions.export-csv.label",
          icon: "download",
          primary: true,
          operation: exportNewsletterSubscribers,
          to: "dialog:export",
        },
      ],
      search: "views.list.search",
      filters: [
        {
          id: "consent",
          label: "views.list.filters.consent.label",
        },
        {
          id: "source",
          label: "views.list.filters.source.label",
        },
        {
          id: "joined",
          label: "views.list.filters.joined.label",
        },
      ],
      columns: [
        {
          id: "email",
          label: "views.list.columns.email.label",
          kind: "text",
        },
        {
          id: "status",
          label: "views.list.columns.status.label",
          kind: "chip",
        },
        {
          id: "source",
          label: "views.list.columns.source.label",
          kind: "chip",
        },
        {
          id: "account",
          label: "views.list.columns.account.label",
          kind: "person",
        },
        {
          id: "joined",
          label: "views.list.columns.joined.label",
          kind: "date",
        },
        {
          id: "proof",
          label: "views.list.columns.proof.label",
          kind: "date",
        },
      ],
      card: {
        title: "email",
        chips: ["status"],
        meta: ["source", "joined"],
      },
      rowActions: [
        {
          id: "consent-details-2",
          label: "views.list.rowActions.consent-details-2.label",
          icon: "eye",
          operation: getNewsletterSubscriber,
          to: "dialog:row",
        },
        {
          id: "open-the-person",
          label: "views.list.rowActions.open-the-person.label",
          icon: "user",
        },
        {
          id: "unsubscribe-on-request",
          label: "views.list.rowActions.unsubscribe-on-request.label",
          icon: "x",
          tone: "danger",
          operation: unsubscribeNewsletterSubscriber,
          to: "dialog:remove",
        },
      ],
      open: "dialog:row",
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
        icon: "mail",
      },
    },
  },
  dialogs: {
    row: {
      kind: "confirm",
      icon: "mail",
      title: "dialogs.row.title",
      confirm: {
        id: "confirm",
        label: "dialogs.row.confirm.label",
      },
    },
    remove: {
      kind: "form",
      tone: "danger",
      icon: "mail",
      title: "dialogs.remove.title",
      body: "dialogs.remove.body",
      callout: {
        tone: "warning",
        body: "dialogs.remove.callout.body",
      },
      fields: [
        {
          id: "reason",
          label: "dialogs.remove.fields.reason.label",
          kind: "textarea",
          required: true,
          help: "dialogs.remove.fields.reason.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.remove.confirm.label",
        operation: unsubscribeNewsletterSubscriber,
      },
      toast: "dialogs.remove.toast",
    },
    export: {
      kind: "confirm",
      icon: "download",
      title: "dialogs.export.title",
      body: "dialogs.export.body",
      callout: {
        tone: "info",
        body: "dialogs.export.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.export.confirm.label",
        operation: exportNewsletterSubscribers,
      },
      toast: "dialogs.export.toast",
    },
  },
};
