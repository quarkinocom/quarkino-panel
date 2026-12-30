/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  createClaimReason,
  decideClaimItem,
  deleteClaimReason,
  getClaim,
  getOrder,
  getUser,
  inspectClaimItem,
  listClaimReasonsForAdmin,
  listClaims,
  mintMediaPrivateLink,
  raiseClaimAtDesk,
  transitionClaim,
  updateClaimReason,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "claims",
  nav: "commerce.claims",
  title: "title",
  operations: [
    createClaimReason,
    decideClaimItem,
    deleteClaimReason,
    getClaim,
    getOrder,
    getUser,
    inspectClaimItem,
    listClaimReasonsForAdmin,
    listClaims,
    mintMediaPrivateLink,
    raiseClaimAtDesk,
    transitionClaim,
    updateClaimReason,
  ],
  views: {
    list: {
      kind: "list",
      title: "title",
      path: "/commerce/claims",
      actions: [
        {
          id: "open-a-return-for-a-customer",
          label: "views.list.actions.open-a-return-for-a-customer.label",
          icon: "plus",
          operation: raiseClaimAtDesk,
          to: "dialog:pickOrder",
        },
        {
          id: "return-reasons",
          label: "views.list.actions.return-reasons.label",
          icon: "list",
          operation: listClaimReasonsForAdmin,
          to: "view:reasons",
        },
      ],
      search: "views.list.search",
      filters: [
        {
          id: "state",
          label: "views.list.filters.state.label",
        },
        {
          id: "reason",
          label: "views.list.filters.reason.label",
        },
        {
          id: "raised",
          label: "views.list.filters.raised.label",
        },
      ],
      columns: [
        {
          id: "no",
          label: "views.list.columns.no.label",
          kind: "code",
        },
        {
          id: "who",
          label: "views.list.columns.who.label",
          kind: "person",
        },
        {
          id: "order",
          label: "views.list.columns.order.label",
          kind: "code",
        },
        {
          id: "reason",
          label: "views.list.columns.reason.label",
          kind: "chip",
        },
        {
          id: "items",
          label: "views.list.columns.items.label",
          kind: "num",
        },
        {
          id: "state",
          label: "views.list.columns.state.label",
          kind: "chip",
        },
        {
          id: "raised",
          label: "views.list.columns.raised.label",
          kind: "date",
        },
        {
          id: "due",
          label: "views.list.columns.due.label",
          kind: "date",
        },
      ],
      card: {
        title: "who",
        sub: "no",
        chips: ["state"],
        meta: ["reason", "raised"],
        end: "items",
      },
      rowActions: [
        {
          id: "open",
          label: "views.list.rowActions.open.label",
          icon: "eye",
          operation: getClaim,
          to: "view:detail",
        },
        {
          id: "mark-received",
          label: "views.list.rowActions.mark-received.label",
          icon: "boxes",
          operation: transitionClaim,
          to: "dialog:receive",
        },
        {
          id: "inspection-complete",
          label: "views.list.rowActions.inspection-complete.label",
          icon: "fileCheck",
          operation: transitionClaim,
          to: "dialog:inspected",
        },
        {
          id: "finalise-and-refund",
          label: "views.list.rowActions.finalise-and-refund.label",
          icon: "coins",
          operation: transitionClaim,
          to: "dialog:finalise",
        },
        {
          id: "reject",
          label: "views.list.rowActions.reject.label",
          icon: "x",
          tone: "danger",
          operation: transitionClaim,
          to: "dialog:reject",
        },
        {
          id: "call-off",
          label: "views.list.rowActions.call-off.label",
          icon: "undo",
          tone: "danger",
          operation: transitionClaim,
          to: "dialog:cancel",
        },
      ],
      open: "view:detail",
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
        icon: "undo",
      },
    },
    detail: {
      kind: "detail",
      title: "title",
      path: "/commerce/claims/[id]",
      back: "list",
      actions: [
        {
          id: "finalise-and-refund",
          label: "views.detail.actions.finalise-and-refund.label",
          icon: "coins",
          primary: true,
          operation: transitionClaim,
          to: "dialog:finalise",
        },
      ],
      more: [
        {
          id: "open-the-order",
          label: "views.detail.more.open-the-order.label",
          icon: "external",
        },
        {
          id: "reject-the-whole-return",
          label: "views.detail.more.reject-the-whole-return.label",
          icon: "x",
          tone: "danger",
          operation: transitionClaim,
          to: "dialog:reject",
        },
        {
          id: "open-the-customer-s-account",
          label: "views.detail.more.open-the-customer-s-account.label",
          icon: "external",
          operation: getUser,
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
          id: "items",
          label: "views.detail.tabs.items.label",
          main: [
            {
              id: "steps",
              type: "custom",
              design: "steps",
            },
            {
              id: "items-coming-back",
              type: "table",
              title: "views.detail.tabs.items.main.items-coming-back.title",
              columns: [
                {
                  id: "item",
                  label: "views.detail.tabs.items.main.items-coming-back.columns.item.label",
                  kind: "title",
                },
                {
                  id: "qty",
                  label: "views.detail.tabs.items.main.items-coming-back.columns.qty.label",
                  kind: "num",
                },
                {
                  id: "insp",
                  label: "views.detail.tabs.items.main.items-coming-back.columns.insp.label",
                  kind: "text",
                },
                {
                  id: "out",
                  label: "views.detail.tabs.items.main.items-coming-back.columns.out.label",
                  kind: "chip",
                },
                {
                  id: "amt",
                  label: "views.detail.tabs.items.main.items-coming-back.columns.amt.label",
                  kind: "money",
                },
              ],
              rowActions: [
                {
                  id: "record-inspection",
                  label:
                    "views.detail.tabs.items.main.items-coming-back.rowActions.record-inspection.label",
                  icon: "eye",
                  operation: inspectClaimItem,
                  to: "dialog:inspect",
                },
                {
                  id: "decide",
                  label: "views.detail.tabs.items.main.items-coming-back.rowActions.decide.label",
                  icon: "check",
                  operation: decideClaimItem,
                  to: "dialog:decide",
                },
              ],
            },
            {
              id: "callout",
              type: "callout",
              tone: "info",
              body: "views.detail.tabs.items.main.callout.body",
            },
            {
              id: "customer-s-evidence",
              type: "custom",
              design: "media",
              title: "views.detail.tabs.items.main.customer-s-evidence.title",
              actions: [
                {
                  id: "open-a-photo",
                  label:
                    "views.detail.tabs.items.main.customer-s-evidence.actions.open-a-photo.label",
                  icon: "external",
                  operation: mintMediaPrivateLink,
                  toast:
                    "views.detail.tabs.items.main.customer-s-evidence.actions.open-a-photo.toast",
                },
              ],
            },
          ],
          side: [
            {
              id: "customer",
              type: "fields",
              title: "views.detail.tabs.items.side.customer.title",
              rows: [
                {
                  id: "name",
                  label: "views.detail.tabs.items.side.customer.rows.name.label",
                  kind: "text",
                },
                {
                  id: "email",
                  label: "views.detail.tabs.items.side.customer.rows.email.label",
                  kind: "code",
                },
                {
                  id: "phone",
                  label: "views.detail.tabs.items.side.customer.rows.phone.label",
                  kind: "code",
                },
              ],
            },
            {
              id: "the-return",
              type: "fields",
              title: "views.detail.tabs.items.side.the-return.title",
              rows: [
                {
                  id: "reason",
                  label: "views.detail.tabs.items.side.the-return.rows.reason.label",
                  kind: "text",
                },
                {
                  id: "customer-note",
                  label: "views.detail.tabs.items.side.the-return.rows.customer-note.label",
                  kind: "text",
                },
                {
                  id: "refunded",
                  label: "views.detail.tabs.items.side.the-return.rows.refunded.label",
                  kind: "money",
                },
              ],
            },
            {
              id: "if-accepted-as-it-stands",
              type: "fields",
              title: "views.detail.tabs.items.side.if-accepted-as-it-stands.title",
              rows: [
                {
                  id: "pieces",
                  label: "views.detail.tabs.items.side.if-accepted-as-it-stands.rows.pieces.label",
                  kind: "money",
                },
                {
                  id: "delivery",
                  label:
                    "views.detail.tabs.items.side.if-accepted-as-it-stands.rows.delivery.label",
                  kind: "money",
                },
                {
                  id: "total-back-at-most",
                  label:
                    "views.detail.tabs.items.side.if-accepted-as-it-stands.rows.total-back-at-most.label",
                  kind: "money",
                },
                {
                  id: "to-the-payment",
                  label:
                    "views.detail.tabs.items.side.if-accepted-as-it-stands.rows.to-the-payment.label",
                  kind: "money",
                },
                {
                  id: "to-store-credit",
                  label:
                    "views.detail.tabs.items.side.if-accepted-as-it-stands.rows.to-store-credit.label",
                  kind: "money",
                },
              ],
            },
            {
              id: "callout-2",
              type: "callout",
              tone: "info",
              body: "views.detail.tabs.items.side.callout-2.body",
            },
          ],
        },
      ],
    },
    raise: {
      kind: "form",
      title: "views.raise.title",
      subtitle: "views.raise.subtitle",
      path: "/commerce/claims/raise/[order]",
      back: "list",
      sections: [
        {
          id: "order",
          title: "views.raise.sections.order.title",
          fields: [
            {
              id: "order",
              label: "views.raise.sections.order.fields.order.label",
              kind: "readonly",
              required: true,
              help: "views.raise.sections.order.fields.order.help",
            },
            {
              id: "reason",
              label: "views.raise.sections.order.fields.reason.label",
              kind: "select",
              required: true,
            },
          ],
        },
        {
          id: "items",
          title: "views.raise.sections.items.title",
          description: "views.raise.sections.items.description",
          fields: [
            {
              id: "items",
              label: "views.raise.sections.items.fields.items.label",
              kind: "repeater",
              columns: [
                {
                  id: "item",
                  label: "views.raise.sections.items.fields.items.columns.item.label",
                },
                {
                  id: "returning",
                  label: "views.raise.sections.items.fields.items.columns.returning.label",
                },
              ],
              add: "views.raise.sections.items.fields.items.add",
            },
            {
              id: "note",
              label: "views.raise.sections.items.fields.note.label",
              kind: "textarea",
            },
          ],
        },
      ],
      side: [
        {
          id: "outside-the-window",
          type: "callout",
          title: "views.raise.side.outside-the-window.title",
          tone: "warning",
          body: "views.raise.side.outside-the-window.body",
        },
      ],
      submit: {
        id: "submit",
        label: "views.raise.submit.label",
        operation: raiseClaimAtDesk,
        toast: "views.raise.submit.toast",
      },
    },
    reasons: {
      kind: "custom",
      title: "views.reasons.title",
      subtitle: "views.reasons.subtitle",
      path: "/commerce/claims/reasons",
      back: "list",
      actions: [
        {
          id: "returns-queue",
          label: "views.reasons.actions.returns-queue.label",
          icon: "undo",
          operation: listClaims,
          to: "view:list",
        },
        {
          id: "new-reason",
          label: "views.reasons.actions.new-reason.label",
          icon: "plus",
          primary: true,
          operation: createClaimReason,
          to: "dialog:reason",
        },
      ],
    },
  },
  dialogs: {
    receive: {
      kind: "form",
      icon: "boxes",
      title: "dialogs.receive.title",
      body: "dialogs.receive.body",
      fields: [
        {
          id: "notify",
          label: "dialogs.receive.fields.notify.label",
          kind: "toggle",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.receive.confirm.label",
        operation: transitionClaim,
      },
      toast: "dialogs.receive.toast",
    },
    inspect: {
      kind: "form",
      icon: "eye",
      title: "dialogs.inspect.title",
      body: "dialogs.inspect.body",
      fields: [
        {
          id: "damaged",
          label: "dialogs.inspect.fields.damaged.label",
          kind: "toggle",
        },
        {
          id: "condition",
          label: "dialogs.inspect.fields.condition.label",
          kind: "text",
          help: "dialogs.inspect.fields.condition.help",
        },
        {
          id: "reason",
          label: "dialogs.inspect.fields.reason.label",
          kind: "textarea",
          placeholder: "dialogs.inspect.fields.reason.placeholder",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.inspect.confirm.label",
        operation: inspectClaimItem,
      },
      toast: "dialogs.inspect.toast",
    },
    decide: {
      kind: "form",
      icon: "check",
      title: "dialogs.decide.title",
      callout: {
        tone: "warning",
        body: "dialogs.decide.callout.body",
      },
      fields: [
        {
          id: "outcome",
          label: "dialogs.decide.fields.outcome.label",
          kind: "radio",
          options: [
            {
              id: "accept",
              label: "dialogs.decide.fields.outcome.options.accept.label",
              description: "dialogs.decide.fields.outcome.options.accept.description",
            },
            {
              id: "reject",
              label: "dialogs.decide.fields.outcome.options.reject.label",
              description: "dialogs.decide.fields.outcome.options.reject.description",
            },
          ],
        },
        {
          id: "qty",
          label: "dialogs.decide.fields.qty.label",
          kind: "number",
          ltr: true,
          width: "half",
          help: "dialogs.decide.fields.qty.help",
        },
        {
          id: "why",
          label: "dialogs.decide.fields.why.label",
          kind: "textarea",
          help: "dialogs.decide.fields.why.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.decide.confirm.label",
        to: "dialog:decideSure",
      },
    },
    decideSure: {
      kind: "confirm",
      icon: "check",
      title: "dialogs.decideSure.title",
      body: "dialogs.decideSure.body",
      confirm: {
        id: "confirm",
        label: "dialogs.decideSure.confirm.label",
        operation: decideClaimItem,
      },
      toast: "dialogs.decideSure.toast",
    },
    inspected: {
      kind: "confirm",
      icon: "fileCheck",
      title: "dialogs.inspected.title",
      body: "dialogs.inspected.body",
      confirm: {
        id: "confirm",
        label: "dialogs.inspected.confirm.label",
        operation: transitionClaim,
      },
      toast: "dialogs.inspected.toast",
    },
    finalise: {
      kind: "form",
      tone: "danger",
      title: "dialogs.finalise.title",
      callout: {
        tone: "danger",
        body: "dialogs.finalise.callout.body",
      },
      fields: [
        {
          id: "notify",
          label: "dialogs.finalise.fields.notify.label",
          kind: "toggle",
        },
        {
          id: "note",
          label: "dialogs.finalise.fields.note.label",
          kind: "textarea",
          help: "dialogs.finalise.fields.note.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.finalise.confirm.label",
        operation: transitionClaim,
      },
      toast: "dialogs.finalise.toast",
    },
    reject: {
      kind: "form",
      tone: "danger",
      title: "dialogs.reject.title",
      body: "dialogs.reject.body",
      fields: [
        {
          id: "note",
          label: "dialogs.reject.fields.note.label",
          kind: "textarea",
          required: true,
        },
        {
          id: "notify",
          label: "dialogs.reject.fields.notify.label",
          kind: "toggle",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.reject.confirm.label",
        operation: transitionClaim,
      },
      toast: "dialogs.reject.toast",
    },
    cancel: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.cancel.title",
      body: "dialogs.cancel.body",
      confirm: {
        id: "confirm",
        label: "dialogs.cancel.confirm.label",
        operation: transitionClaim,
      },
      toast: "dialogs.cancel.toast",
    },
    reason: {
      kind: "form",
      icon: "plus",
      title: "dialogs.reason.title",
      callout: {
        tone: "info",
        body: "dialogs.reason.callout.body",
      },
      fields: [
        {
          id: "key",
          label: "dialogs.reason.fields.key.label",
          kind: "text",
          required: true,
          ltr: true,
          width: "half",
          help: "dialogs.reason.fields.key.help",
        },
        {
          id: "name",
          label: "dialogs.reason.fields.name.label",
          kind: "text",
          required: true,
          width: "half",
          help: "dialogs.reason.fields.name.help",
        },
        {
          id: "days",
          label: "dialogs.reason.fields.days.label",
          kind: "number",
          required: true,
          ltr: true,
          width: "half",
          help: "dialogs.reason.fields.days.help",
        },
        {
          id: "sort",
          label: "dialogs.reason.fields.sort.label",
          kind: "number",
          ltr: true,
          width: "half",
        },
        {
          id: "ev",
          label: "dialogs.reason.fields.ev.label",
          kind: "toggle",
        },
        {
          id: "rs",
          label: "dialogs.reason.fields.rs.label",
          kind: "toggle",
        },
        {
          id: "on",
          label: "dialogs.reason.fields.on.label",
          kind: "toggle",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.reason.confirm.label",
        operation: createClaimReason,
      },
      toast: "dialogs.reason.toast",
    },
    reasonEdit: {
      kind: "form",
      icon: "edit",
      title: "dialogs.reasonEdit.title",
      callout: {
        tone: "info",
        body: "dialogs.reasonEdit.callout.body",
      },
      fields: [
        {
          id: "key",
          label: "dialogs.reasonEdit.fields.key.label",
          kind: "readonly",
        },
        {
          id: "name",
          label: "dialogs.reasonEdit.fields.name.label",
          kind: "text",
          help: "dialogs.reasonEdit.fields.name.help",
        },
        {
          id: "days",
          label: "dialogs.reasonEdit.fields.days.label",
          kind: "number",
          ltr: true,
          width: "half",
        },
        {
          id: "ev",
          label: "dialogs.reasonEdit.fields.ev.label",
          kind: "toggle",
          help: "dialogs.reasonEdit.fields.ev.help",
        },
        {
          id: "rs",
          label: "dialogs.reasonEdit.fields.rs.label",
          kind: "toggle",
        },
        {
          id: "on",
          label: "dialogs.reasonEdit.fields.on.label",
          kind: "toggle",
          help: "dialogs.reasonEdit.fields.on.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.reasonEdit.confirm.label",
        operation: updateClaimReason,
      },
      toast: "dialogs.reasonEdit.toast",
    },
    reasonDelete: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.reasonDelete.title",
      body: "dialogs.reasonDelete.body",
      confirm: {
        id: "confirm",
        label: "dialogs.reasonDelete.confirm.label",
        operation: deleteClaimReason,
      },
      toast: "dialogs.reasonDelete.toast",
    },
    pickOrder: {
      kind: "form",
      icon: "search",
      title: "dialogs.pickOrder.title",
      fields: [
        {
          id: "order",
          label: "dialogs.pickOrder.fields.order.label",
          kind: "select",
          required: true,
          help: "dialogs.pickOrder.fields.order.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.pickOrder.confirm.label",
        operation: getOrder,
      },
    },
  },
};
