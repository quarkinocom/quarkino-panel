/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import { listRefundAttempts, resolveRefundAttempt } from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "refund-attempts",
  nav: "commerce.refund_attempts",
  title: "title",
  operations: [listRefundAttempts, resolveRefundAttempt],
  views: {
    list: {
      kind: "list",
      title: "title",
      subtitle: "views.list.subtitle",
      path: "/commerce/refund-attempts",
      actions: [
        {
          id: "how-to-decide",
          label: "views.list.actions.how-to-decide.label",
          icon: "fileText",
          to: "dialog:howto",
        },
      ],
      search: "views.list.search",
      filters: [
        {
          id: "pending-older-than",
          label: "views.list.filters.pending-older-than.label",
        },
        {
          id: "requested",
          label: "views.list.filters.requested.label",
        },
      ],
      columns: [
        {
          id: "order",
          label: "views.list.columns.order.label",
          kind: "code",
        },
        {
          id: "prov",
          label: "views.list.columns.prov.label",
          kind: "text",
        },
        {
          id: "amount",
          label: "views.list.columns.amount.label",
          kind: "money",
        },
        {
          id: "status",
          label: "views.list.columns.status.label",
          kind: "chip",
        },
        {
          id: "ref",
          label: "views.list.columns.ref.label",
          kind: "code",
        },
        {
          id: "age",
          label: "views.list.columns.age.label",
          kind: "date",
        },
      ],
      card: {
        title: "order",
        sub: "prov",
        chips: ["status"],
        meta: ["age"],
        end: "amount",
      },
      rowActions: [
        {
          id: "record-the-outcome",
          label: "views.list.rowActions.record-the-outcome.label",
          icon: "check",
          operation: resolveRefundAttempt,
          to: "dialog:resolve",
        },
        {
          id: "open-the-order",
          label: "views.list.rowActions.open-the-order.label",
          icon: "external",
        },
      ],
      open: "dialog:resolve",
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
        icon: "refresh",
      },
    },
  },
  dialogs: {
    resolve: {
      kind: "form",
      icon: "check",
      title: "dialogs.resolve.title",
      callout: {
        tone: "danger",
        body: "dialogs.resolve.callout.body",
      },
      fields: [
        {
          id: "outcome",
          label: "dialogs.resolve.fields.outcome.label",
          kind: "radio",
          required: true,
          options: [
            {
              id: "the-money-went-back-succeeded",
              label: "dialogs.resolve.fields.outcome.options.the-money-went-back-succeeded.label",
              description:
                "dialogs.resolve.fields.outcome.options.the-money-went-back-succeeded.description",
            },
            {
              id: "it-did-not-go-back-failed",
              label: "dialogs.resolve.fields.outcome.options.it-did-not-go-back-failed.label",
              description:
                "dialogs.resolve.fields.outcome.options.it-did-not-go-back-failed.description",
            },
          ],
        },
        {
          id: "note",
          label: "dialogs.resolve.fields.note.label",
          kind: "textarea",
          required: true,
          help: "dialogs.resolve.fields.note.help",
        },
        {
          id: "ref",
          label: "dialogs.resolve.fields.ref.label",
          kind: "text",
          ltr: true,
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.resolve.confirm.label",
        operation: resolveRefundAttempt,
      },
      toast: "dialogs.resolve.toast",
    },
    howto: {
      kind: "confirm",
      icon: "fileText",
      title: "dialogs.howto.title",
      confirm: {
        id: "confirm",
        label: "dialogs.howto.confirm.label",
      },
    },
  },
};
