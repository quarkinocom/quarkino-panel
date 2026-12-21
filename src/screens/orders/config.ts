/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  closeOrder,
  getOrder,
  handoverOrder,
  listFiscalDocuments,
  listOrderPaymentLinks,
  listOrderReopens,
  listOrders,
  mintOrderPaymentLink,
  recordOrderPayment,
  refundOrder,
  releaseOrderCoupon,
  reopenOrder,
  revokeOrderPaymentLink,
  updateOrderStatus,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "orders",
  nav: "commerce.orders",
  title: "title",
  operations: [
    closeOrder,
    getOrder,
    handoverOrder,
    listFiscalDocuments,
    listOrderPaymentLinks,
    listOrderReopens,
    listOrders,
    mintOrderPaymentLink,
    recordOrderPayment,
    refundOrder,
    releaseOrderCoupon,
    reopenOrder,
    revokeOrderPaymentLink,
    updateOrderStatus,
  ],
  views: {
    list: {
      kind: "list",
      title: "title",
      path: "/commerce/orders",
      search: "views.list.search",
      filters: [
        {
          id: "state",
          label: "views.list.filters.state.label",
        },
        {
          id: "created",
          label: "views.list.filters.created.label",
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
          id: "state",
          label: "views.list.columns.state.label",
          kind: "chip",
        },
        {
          id: "pay",
          label: "views.list.columns.pay.label",
          kind: "chip",
        },
        {
          id: "total",
          label: "views.list.columns.total.label",
          kind: "money",
        },
        {
          id: "items",
          label: "views.list.columns.items.label",
          kind: "num",
        },
        {
          id: "when",
          label: "views.list.columns.when.label",
          kind: "date",
        },
      ],
      card: {
        title: "who",
        sub: "no",
        chips: ["state"],
        meta: ["pay", "when"],
        end: "total",
      },
      rowActions: [
        {
          id: "open",
          label: "views.list.rowActions.open.label",
          icon: "eye",
          operation: getOrder,
          to: "view:detail",
        },
        {
          id: "move-to",
          label: "views.list.rowActions.move-to.label",
          icon: "chevFwd",
          operation: updateOrderStatus,
          to: "dialog:status",
        },
        {
          id: "payment-link",
          label: "views.list.rowActions.payment-link.label",
          icon: "link",
          operation: mintOrderPaymentLink,
          to: "dialog:mintLink",
        },
        {
          id: "record-a-payment",
          label: "views.list.rowActions.record-a-payment.label",
          icon: "coins",
          operation: recordOrderPayment,
          to: "dialog:recordPayment",
        },
      ],
      open: "view:detail",
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
        icon: "receipt",
      },
    },
    detail: {
      kind: "detail",
      title: "title",
      path: "/commerce/orders/[id]",
      back: "list",
      actions: [
        {
          id: "refund",
          label: "views.detail.actions.refund.label",
          icon: "undo",
          tone: "danger",
          operation: refundOrder,
          to: "dialog:refund",
        },
        {
          id: "move-to",
          label: "views.detail.actions.move-to.label",
          icon: "truck",
          primary: true,
          operation: updateOrderStatus,
          to: "dialog:status",
        },
      ],
      more: [
        {
          id: "record-a-handover",
          label: "views.detail.more.record-a-handover.label",
          icon: "user",
          operation: handoverOrder,
          to: "dialog:handover",
        },
        {
          id: "record-a-payment",
          label: "views.detail.more.record-a-payment.label",
          icon: "coins",
          operation: recordOrderPayment,
          to: "dialog:recordPayment",
        },
        {
          id: "payment-link",
          label: "views.detail.more.payment-link.label",
          icon: "link",
          operation: mintOrderPaymentLink,
          to: "dialog:mintLink",
        },
        {
          id: "close-the-order",
          label: "views.detail.more.close-the-order.label",
          icon: "lock",
          operation: closeOrder,
          to: "dialog:close",
        },
        {
          id: "reopen",
          label: "views.detail.more.reopen.label",
          icon: "undo",
          operation: reopenOrder,
          to: "dialog:reopen",
        },
      ],
      tabs: [
        {
          id: "overview",
          label: "views.detail.tabs.overview.label",
          main: [
            {
              id: "items",
              type: "table",
              title: "views.detail.tabs.overview.main.items.title",
              columns: [
                {
                  id: "item",
                  label: "views.detail.tabs.overview.main.items.columns.item.label",
                  kind: "title",
                },
                {
                  id: "kind",
                  label: "views.detail.tabs.overview.main.items.columns.kind.label",
                  kind: "chip",
                },
                {
                  id: "qty",
                  label: "views.detail.tabs.overview.main.items.columns.qty.label",
                  kind: "num",
                },
                {
                  id: "unit",
                  label: "views.detail.tabs.overview.main.items.columns.unit.label",
                  kind: "money",
                },
              ],
            },
            {
              id: "money",
              type: "fields",
              title: "views.detail.tabs.overview.main.money.title",
              actions: [
                {
                  id: "release-coupon",
                  label: "views.detail.tabs.overview.main.money.actions.release-coupon.label",
                  icon: "ticket",
                  operation: releaseOrderCoupon,
                  to: "dialog:releaseCoupon",
                },
              ],
              rows: [
                {
                  id: "subtotal",
                  label: "views.detail.tabs.overview.main.money.rows.subtotal.label",
                  kind: "money",
                },
                {
                  id: "shipping",
                  label: "views.detail.tabs.overview.main.money.rows.shipping.label",
                  kind: "money",
                },
                {
                  id: "discount",
                  label: "views.detail.tabs.overview.main.money.rows.discount.label",
                  kind: "text",
                },
                {
                  id: "tax",
                  label: "views.detail.tabs.overview.main.money.rows.tax.label",
                  kind: "text",
                },
                {
                  id: "total",
                  label: "views.detail.tabs.overview.main.money.rows.total.label",
                  kind: "money",
                },
                {
                  id: "paid",
                  label: "views.detail.tabs.overview.main.money.rows.paid.label",
                  kind: "money",
                },
              ],
            },
          ],
          side: [
            {
              id: "customer",
              type: "fields",
              title: "views.detail.tabs.overview.side.customer.title",
              rows: [
                {
                  id: "name",
                  label: "views.detail.tabs.overview.side.customer.rows.name.label",
                  kind: "text",
                },
                {
                  id: "email",
                  label: "views.detail.tabs.overview.side.customer.rows.email.label",
                  kind: "code",
                },
                {
                  id: "phone",
                  label: "views.detail.tabs.overview.side.customer.rows.phone.label",
                  kind: "code",
                },
                {
                  id: "order-language",
                  label: "views.detail.tabs.overview.side.customer.rows.order-language.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "delivery",
              type: "fields",
              title: "views.detail.tabs.overview.side.delivery.title",
              rows: [
                {
                  id: "address",
                  label: "views.detail.tabs.overview.side.delivery.rows.address.label",
                  kind: "text",
                },
                {
                  id: "method",
                  label: "views.detail.tabs.overview.side.delivery.rows.method.label",
                  kind: "text",
                },
                {
                  id: "tracking-code",
                  label: "views.detail.tabs.overview.side.delivery.rows.tracking-code.label",
                  kind: "text",
                },
                {
                  id: "estimated-delivery",
                  label: "views.detail.tabs.overview.side.delivery.rows.estimated-delivery.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "handover",
              type: "fields",
              title: "views.detail.tabs.overview.side.handover.title",
              note: "views.detail.tabs.overview.side.handover.note",
              actions: [
                {
                  id: "record-a-handover",
                  label: "views.detail.tabs.overview.side.handover.actions.record-a-handover.label",
                  icon: "user",
                  operation: handoverOrder,
                  to: "dialog:handover",
                },
              ],
              rows: [
                {
                  id: "received-by",
                  label: "views.detail.tabs.overview.side.handover.rows.received-by.label",
                  kind: "text",
                },
                {
                  id: "when",
                  label: "views.detail.tabs.overview.side.handover.rows.when.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "callout",
              type: "callout",
              title: "views.detail.tabs.overview.side.callout.title",
              tone: "info",
              body: "views.detail.tabs.overview.side.callout.body",
            },
          ],
        },
        {
          id: "payments",
          label: "views.detail.tabs.payments.label",
          main: [
            {
              id: "payment-links",
              type: "table",
              title: "views.detail.tabs.payments.main.payment-links.title",
              actions: [
                {
                  id: "payment-link",
                  label: "views.detail.tabs.payments.main.payment-links.actions.payment-link.label",
                  icon: "link",
                  operation: mintOrderPaymentLink,
                  to: "dialog:mintLink",
                },
              ],
              columns: [
                {
                  id: "id",
                  label: "views.detail.tabs.payments.main.payment-links.columns.id.label",
                  kind: "code",
                },
                {
                  id: "amt",
                  label: "views.detail.tabs.payments.main.payment-links.columns.amt.label",
                  kind: "money",
                },
                {
                  id: "st",
                  label: "views.detail.tabs.payments.main.payment-links.columns.st.label",
                  kind: "chip",
                },
                {
                  id: "opened",
                  label: "views.detail.tabs.payments.main.payment-links.columns.opened.label",
                  kind: "num",
                },
                {
                  id: "until",
                  label: "views.detail.tabs.payments.main.payment-links.columns.until.label",
                  kind: "date",
                },
              ],
              rowActions: [
                {
                  id: "revoke-link",
                  label:
                    "views.detail.tabs.payments.main.payment-links.rowActions.revoke-link.label",
                  icon: "x",
                  tone: "danger",
                  operation: revokeOrderPaymentLink,
                  to: "dialog:revokeLink",
                },
              ],
            },
            {
              id: "refund",
              type: "callout",
              title: "views.detail.tabs.payments.main.refund.title",
              tone: "info",
              body: "views.detail.tabs.payments.main.refund.body",
              action: {
                id: "refund",
                label: "views.detail.tabs.payments.main.refund.action.label",
                icon: "undo",
                operation: refundOrder,
                to: "dialog:refund",
              },
            },
          ],
        },
        {
          id: "invoices",
          label: "views.detail.tabs.invoices.label",
          main: [
            {
              id: "invoice-and-credit-notes",
              type: "table",
              title: "views.detail.tabs.invoices.main.invoice-and-credit-notes.title",
              columns: [
                {
                  id: "no",
                  label:
                    "views.detail.tabs.invoices.main.invoice-and-credit-notes.columns.no.label",
                  kind: "code",
                },
                {
                  id: "kind",
                  label:
                    "views.detail.tabs.invoices.main.invoice-and-credit-notes.columns.kind.label",
                  kind: "chip",
                },
                {
                  id: "date",
                  label:
                    "views.detail.tabs.invoices.main.invoice-and-credit-notes.columns.date.label",
                  kind: "date",
                },
                {
                  id: "total",
                  label:
                    "views.detail.tabs.invoices.main.invoice-and-credit-notes.columns.total.label",
                  kind: "money",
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
              id: "order-events",
              type: "timeline",
              title: "views.detail.tabs.timeline.main.order-events.title",
            },
            {
              id: "internal-remarks",
              type: "timeline",
              title: "views.detail.tabs.timeline.main.internal-remarks.title",
            },
          ],
        },
        {
          id: "closing",
          label: "views.detail.tabs.closing.label",
          main: [
            {
              id: "only-a-finished-order-can-be-closed",
              type: "callout",
              title: "views.detail.tabs.closing.main.only-a-finished-order-can-be-closed.title",
              tone: "info",
              body: "views.detail.tabs.closing.main.only-a-finished-order-can-be-closed.body",
            },
            {
              id: "closure",
              type: "fields",
              title: "views.detail.tabs.closing.main.closure.title",
              actions: [
                {
                  id: "close-the-order",
                  label: "views.detail.tabs.closing.main.closure.actions.close-the-order.label",
                  icon: "lock",
                  operation: closeOrder,
                  to: "dialog:close",
                },
                {
                  id: "reopen",
                  label: "views.detail.tabs.closing.main.closure.actions.reopen.label",
                  icon: "undo",
                  operation: reopenOrder,
                  to: "dialog:reopen",
                },
              ],
              rows: [
                {
                  id: "closed",
                  label: "views.detail.tabs.closing.main.closure.rows.closed.label",
                  kind: "bool",
                },
              ],
            },
            {
              id: "reopens",
              type: "timeline",
              title: "views.detail.tabs.closing.main.reopens.title",
            },
          ],
        },
      ],
    },
  },
  dialogs: {
    status: {
      kind: "form",
      icon: "truck",
      title: "dialogs.status.title",
      callout: {
        tone: "info",
        body: "dialogs.status.callout.body",
      },
      fields: [
        {
          id: "to",
          label: "dialogs.status.fields.to.label",
          kind: "radio",
        },
        {
          id: "tracking",
          label: "dialogs.status.fields.tracking.label",
          kind: "text",
          ltr: true,
          width: "half",
          help: "dialogs.status.fields.tracking.help",
        },
        {
          id: "eta",
          label: "dialogs.status.fields.eta.label",
          kind: "date",
          width: "half",
        },
        {
          id: "note",
          label: "dialogs.status.fields.note.label",
          kind: "textarea",
          placeholder: "dialogs.status.fields.note.placeholder",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.status.confirm.label",
        operation: updateOrderStatus,
      },
      toast: "dialogs.status.toast",
    },
    handover: {
      kind: "form",
      icon: "user",
      title: "dialogs.handover.title",
      body: "dialogs.handover.body",
      fields: [
        {
          id: "to",
          label: "dialogs.handover.fields.to.label",
          kind: "text",
          required: true,
        },
        {
          id: "at",
          label: "dialogs.handover.fields.at.label",
          kind: "datetime",
          help: "dialogs.handover.fields.at.help",
          placeholder: "dialogs.handover.fields.at.placeholder",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.handover.confirm.label",
        operation: handoverOrder,
      },
      toast: "dialogs.handover.toast",
    },
    refund: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.refund.title",
      body: "dialogs.refund.body",
      callout: {
        tone: "danger",
        body: "dialogs.refund.callout.body",
      },
      typed: true,
      confirm: {
        id: "confirm",
        label: "dialogs.refund.confirm.label",
        operation: refundOrder,
      },
      toast: "dialogs.refund.toast",
    },
    close: {
      kind: "confirm",
      icon: "lock",
      title: "dialogs.close.title",
      body: "dialogs.close.body",
      confirm: {
        id: "confirm",
        label: "dialogs.close.confirm.label",
        operation: closeOrder,
      },
      toast: "dialogs.close.toast",
    },
    reopen: {
      kind: "form",
      icon: "undo",
      title: "dialogs.reopen.title",
      body: "dialogs.reopen.body",
      fields: [
        {
          id: "reason",
          label: "dialogs.reopen.fields.reason.label",
          kind: "textarea",
          required: true,
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.reopen.confirm.label",
        operation: reopenOrder,
      },
      toast: "dialogs.reopen.toast",
    },
    releaseCoupon: {
      kind: "confirm",
      icon: "ticket",
      title: "dialogs.releaseCoupon.title",
      body: "dialogs.releaseCoupon.body",
      confirm: {
        id: "confirm",
        label: "dialogs.releaseCoupon.confirm.label",
        operation: releaseOrderCoupon,
      },
      toast: "dialogs.releaseCoupon.toast",
    },
    mintLink: {
      kind: "form",
      icon: "link",
      title: "dialogs.mintLink.title",
      callout: {
        tone: "warning",
        body: "dialogs.mintLink.callout.body",
      },
      fields: [
        {
          id: "ttl",
          label: "dialogs.mintLink.fields.ttl.label",
          kind: "number",
          ltr: true,
          width: "half",
          help: "dialogs.mintLink.fields.ttl.help",
        },
        {
          id: "replace",
          label: "dialogs.mintLink.fields.replace.label",
          kind: "toggle",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.mintLink.confirm.label",
        operation: mintOrderPaymentLink,
      },
      toast: "dialogs.mintLink.toast",
    },
    revokeLink: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.revokeLink.title",
      body: "dialogs.revokeLink.body",
      confirm: {
        id: "confirm",
        label: "dialogs.revokeLink.confirm.label",
        operation: revokeOrderPaymentLink,
      },
      toast: "dialogs.revokeLink.toast",
    },
    recordPayment: {
      kind: "form",
      icon: "coins",
      title: "dialogs.recordPayment.title",
      body: "dialogs.recordPayment.body",
      callout: {
        tone: "warning",
        body: "dialogs.recordPayment.callout.body",
      },
      fields: [
        {
          id: "amount",
          label: "dialogs.recordPayment.fields.amount.label",
          kind: "money",
          required: true,
          width: "half",
        },
        {
          id: "method",
          label: "dialogs.recordPayment.fields.method.label",
          kind: "select",
          required: true,
          width: "half",
          options: [
            {
              id: "cash",
              label: "dialogs.recordPayment.fields.method.options.cash.label",
            },
            {
              id: "bank-transfer",
              label: "dialogs.recordPayment.fields.method.options.bank-transfer.label",
            },
            {
              id: "card-reader",
              label: "dialogs.recordPayment.fields.method.options.card-reader.label",
            },
          ],
        },
        {
          id: "bankRef",
          label: "dialogs.recordPayment.fields.bankRef.label",
          kind: "text",
          ltr: true,
          width: "half",
        },
        {
          id: "at",
          label: "dialogs.recordPayment.fields.at.label",
          kind: "date",
          width: "half",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.recordPayment.confirm.label",
        operation: recordOrderPayment,
      },
      toast: "dialogs.recordPayment.toast",
    },
  },
};
