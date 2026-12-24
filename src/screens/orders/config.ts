/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  abandonOrderDraft,
  addOrderDraftFreeLine,
  addOrderDraftLine,
  addOrderLine,
  attachOrderDraftCoupon,
  closeOrder,
  correctOrderAddress,
  createDeskCustomer,
  createOrderDraft,
  detachOrderDraftCoupon,
  downloadFiscalDocumentPdf,
  finaliseOrderDraft,
  getFiscalDocument,
  getOrder,
  getOrderDraft,
  getOrderEditPolicy,
  getUser,
  handoverOrder,
  listDeskCustomerAddresses,
  listFiscalDocuments,
  listOrderPaymentLinks,
  listOrderReopens,
  listOrders,
  lookupDeskCustomers,
  lookupDeskPieces,
  mintOrderPaymentLink,
  overrideOrderDraftLinePrice,
  recordOrderPayment,
  refundOrder,
  releaseOrderCoupon,
  removeOrderDraftAdjustment,
  removeOrderDraftLine,
  removeOrderLine,
  renderFiscalDocument,
  reopenOrder,
  revokeOrderPaymentLink,
  setOrderDraftAddress,
  setOrderDraftAdjustment,
  setOrderDraftPriceLock,
  setOrderDraftProvenance,
  setOrderDraftShipping,
  setOrderDraftSuppression,
  updateOrderStatus,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "orders",
  nav: "commerce.orders",
  title: "title",
  operations: [
    abandonOrderDraft,
    addOrderDraftFreeLine,
    addOrderDraftLine,
    addOrderLine,
    attachOrderDraftCoupon,
    closeOrder,
    correctOrderAddress,
    createDeskCustomer,
    createOrderDraft,
    detachOrderDraftCoupon,
    downloadFiscalDocumentPdf,
    finaliseOrderDraft,
    getFiscalDocument,
    getOrder,
    getOrderDraft,
    getOrderEditPolicy,
    getUser,
    handoverOrder,
    listDeskCustomerAddresses,
    listFiscalDocuments,
    listOrderPaymentLinks,
    listOrderReopens,
    listOrders,
    lookupDeskCustomers,
    lookupDeskPieces,
    mintOrderPaymentLink,
    overrideOrderDraftLinePrice,
    recordOrderPayment,
    refundOrder,
    releaseOrderCoupon,
    removeOrderDraftAdjustment,
    removeOrderDraftLine,
    removeOrderLine,
    renderFiscalDocument,
    reopenOrder,
    revokeOrderPaymentLink,
    setOrderDraftAddress,
    setOrderDraftAdjustment,
    setOrderDraftPriceLock,
    setOrderDraftProvenance,
    setOrderDraftShipping,
    setOrderDraftSuppression,
    updateOrderStatus,
  ],
  views: {
    list: {
      kind: "list",
      title: "title",
      path: "/commerce/orders",
      actions: [
        {
          id: "invoices-and-credit-notes",
          label: "views.list.actions.invoices-and-credit-notes.label",
          icon: "fileText",
          operation: listFiscalDocuments,
          to: "view:invoices",
        },
        {
          id: "new-order",
          label: "views.list.actions.new-order.label",
          icon: "plus",
          primary: true,
          operation: createOrderDraft,
          to: "view:newDraft",
        },
      ],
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
        {
          id: "continue-the-draft",
          label: "views.list.rowActions.continue-the-draft.label",
          icon: "edit",
          operation: getOrderDraft,
          to: "view:draft",
        },
      ],
      open: "view:detail",
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
        icon: "receipt",
        action: {
          id: "new-order",
          label: "views.list.empty.action.label",
          icon: "plus",
          to: "view:newDraft",
        },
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
          id: "edit-the-order",
          label: "views.detail.more.edit-the-order.label",
          icon: "edit",
          operation: getOrderEditPolicy,
          to: "view:edit",
        },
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
        {
          id: "open-the-customer-s-account",
          label: "views.detail.more.open-the-customer-s-account.label",
          icon: "external",
          operation: getUser,
        },
      ],
      tabs: [
        {
          id: "overview",
          label: "views.detail.tabs.overview.label",
          main: [
            {
              id: "steps",
              type: "custom",
              design: "steps",
            },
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
                {
                  id: "owed",
                  label: "views.detail.tabs.overview.main.money.rows.owed.label",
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
              actions: [
                {
                  id: "correct-address",
                  label: "views.detail.tabs.overview.side.delivery.actions.correct-address.label",
                  icon: "edit",
                  operation: correctOrderAddress,
                  to: "dialog:address",
                },
              ],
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
              id: "payments",
              type: "table",
              title: "views.detail.tabs.payments.main.payments.title",
              actions: [
                {
                  id: "record-a-payment",
                  label: "views.detail.tabs.payments.main.payments.actions.record-a-payment.label",
                  icon: "plus",
                  operation: recordOrderPayment,
                  to: "dialog:recordPayment",
                },
              ],
              columns: [
                {
                  id: "code",
                  label: "views.detail.tabs.payments.main.payments.columns.code.label",
                  kind: "code",
                },
                {
                  id: "how",
                  label: "views.detail.tabs.payments.main.payments.columns.how.label",
                  kind: "text",
                },
                {
                  id: "amt",
                  label: "views.detail.tabs.payments.main.payments.columns.amt.label",
                  kind: "money",
                },
                {
                  id: "st",
                  label: "views.detail.tabs.payments.main.payments.columns.st.label",
                  kind: "chip",
                },
                {
                  id: "when",
                  label: "views.detail.tabs.payments.main.payments.columns.when.label",
                  kind: "date",
                },
              ],
            },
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
              rowActions: [
                {
                  id: "open",
                  label:
                    "views.detail.tabs.invoices.main.invoice-and-credit-notes.rowActions.open.label",
                  icon: "eye",
                  operation: getFiscalDocument,
                  to: "view:invoice",
                },
                {
                  id: "download-pdf",
                  label:
                    "views.detail.tabs.invoices.main.invoice-and-credit-notes.rowActions.download-pdf.label",
                  icon: "download",
                  operation: downloadFiscalDocumentPdf,
                  toast:
                    "views.detail.tabs.invoices.main.invoice-and-credit-notes.rowActions.download-pdf.toast",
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
    edit: {
      kind: "custom",
      title: "views.edit.title",
      subtitle: "views.edit.subtitle",
      path: "/commerce/orders/[id]/edit",
      back: "detail",
      submit: {
        id: "submit",
        label: "views.edit.submit.label",
        operation: correctOrderAddress,
        toast: "views.edit.submit.toast",
      },
    },
    newDraft: {
      kind: "custom",
      title: "views.newDraft.title",
      subtitle: "views.newDraft.subtitle",
      path: "/commerce/orders/new",
      back: "list",
      submit: {
        id: "submit",
        label: "views.newDraft.submit.label",
        operation: createOrderDraft,
        toast: "views.newDraft.submit.toast",
      },
    },
    draft: {
      kind: "blocks",
      title: "views.draft.title",
      path: "/commerce/orders/drafts/[id]",
      back: "list",
      actions: [
        {
          id: "read-again",
          label: "views.draft.actions.read-again.label",
          icon: "refresh",
          operation: getOrderDraft,
        },
        {
          id: "give-up",
          label: "views.draft.actions.give-up.label",
          icon: "trash",
          tone: "danger",
          operation: abandonOrderDraft,
          to: "dialog:abandon",
        },
        {
          id: "finalise",
          label: "views.draft.actions.finalise.label",
          icon: "check",
          primary: true,
          operation: finaliseOrderDraft,
          to: "dialog:finalise",
        },
      ],
      more: [
        {
          id: "sale-date-referrer-language",
          label: "views.draft.more.sale-date-referrer-language.label",
          icon: "calendar",
          operation: setOrderDraftProvenance,
          to: "dialog:provenance",
        },
        {
          id: "silence-the-customer-s-emails",
          label: "views.draft.more.silence-the-customer-s-emails.label",
          icon: "bell",
          operation: setOrderDraftSuppression,
          to: "dialog:suppression",
        },
      ],
      tabs: [
        {
          id: "lines-and-prices",
          label: "views.draft.tabs.lines-and-prices.label",
          main: [
            {
              id: "lines",
              type: "table",
              title: "views.draft.tabs.lines-and-prices.main.lines.title",
              actions: [
                {
                  id: "add-a-piece",
                  label: "views.draft.tabs.lines-and-prices.main.lines.actions.add-a-piece.label",
                  icon: "plus",
                  operation: addOrderDraftLine,
                  to: "dialog:addPiece",
                },
                {
                  id: "free-line",
                  label: "views.draft.tabs.lines-and-prices.main.lines.actions.free-line.label",
                  icon: "edit",
                  operation: addOrderDraftFreeLine,
                  to: "dialog:freeLine",
                },
              ],
              columns: [
                {
                  id: "item",
                  label: "views.draft.tabs.lines-and-prices.main.lines.columns.item.label",
                  kind: "title",
                },
                {
                  id: "qty",
                  label: "views.draft.tabs.lines-and-prices.main.lines.columns.qty.label",
                  kind: "num",
                },
                {
                  id: "cat",
                  label: "views.draft.tabs.lines-and-prices.main.lines.columns.cat.label",
                  kind: "money",
                },
                {
                  id: "agreed",
                  label: "views.draft.tabs.lines-and-prices.main.lines.columns.agreed.label",
                  kind: "money",
                },
                {
                  id: "flag",
                  label: "views.draft.tabs.lines-and-prices.main.lines.columns.flag.label",
                  kind: "chip",
                },
              ],
              foot: "add-a-piece",
            },
          ],
          side: [
            {
              id: "totals",
              type: "fields",
              title: "views.draft.tabs.lines-and-prices.side.totals.title",
              actions: [
                {
                  id: "discount",
                  label: "views.draft.tabs.lines-and-prices.side.totals.actions.discount.label",
                  icon: "percent",
                  operation: setOrderDraftAdjustment,
                  to: "dialog:adjustment",
                },
                {
                  id: "remove-discount",
                  label:
                    "views.draft.tabs.lines-and-prices.side.totals.actions.remove-discount.label",
                  icon: "x",
                  operation: removeOrderDraftAdjustment,
                  to: "dialog:removeAdjustment",
                },
              ],
              rows: [
                {
                  id: "subtotal",
                  label: "views.draft.tabs.lines-and-prices.side.totals.rows.subtotal.label",
                  kind: "money",
                },
                {
                  id: "discount",
                  label: "views.draft.tabs.lines-and-prices.side.totals.rows.discount.label",
                  kind: "text",
                },
                {
                  id: "shipping",
                  label: "views.draft.tabs.lines-and-prices.side.totals.rows.shipping.label",
                  kind: "money",
                },
                {
                  id: "tax",
                  label: "views.draft.tabs.lines-and-prices.side.totals.rows.tax.label",
                  kind: "text",
                },
                {
                  id: "total",
                  label: "views.draft.tabs.lines-and-prices.side.totals.rows.total.label",
                  kind: "money",
                },
              ],
            },
            {
              id: "price-lock",
              type: "list",
              title: "views.draft.tabs.lines-and-prices.side.price-lock.title",
              items: [
                {
                  id: "prices-are-locked",
                  label:
                    "views.draft.tabs.lines-and-prices.side.price-lock.items.prices-are-locked.label",
                  description:
                    "views.draft.tabs.lines-and-prices.side.price-lock.items.prices-are-locked.description",
                  icon: "lock",
                  action: {
                    id: "unlock",
                    label:
                      "views.draft.tabs.lines-and-prices.side.price-lock.items.prices-are-locked.action.label",
                    operation: setOrderDraftPriceLock,
                    to: "dialog:priceLock",
                  },
                },
              ],
            },
          ],
        },
        {
          id: "delivery-and-codes",
          label: "views.draft.tabs.delivery-and-codes.label",
          main: [
            {
              id: "address",
              type: "fields",
              title: "views.draft.tabs.delivery-and-codes.main.address.title",
              actions: [
                {
                  id: "change",
                  label: "views.draft.tabs.delivery-and-codes.main.address.actions.change.label",
                  icon: "map",
                  operation: setOrderDraftAddress,
                  to: "dialog:draftAddress",
                },
              ],
              rows: [
                {
                  id: "recipient",
                  label: "views.draft.tabs.delivery-and-codes.main.address.rows.recipient.label",
                  kind: "text",
                },
                {
                  id: "address",
                  label: "views.draft.tabs.delivery-and-codes.main.address.rows.address.label",
                  kind: "text",
                },
                {
                  id: "postcode",
                  label: "views.draft.tabs.delivery-and-codes.main.address.rows.postcode.label",
                  kind: "code",
                },
              ],
            },
            {
              id: "courier-and-slot",
              type: "fields",
              title: "views.draft.tabs.delivery-and-codes.main.courier-and-slot.title",
              note: "views.draft.tabs.delivery-and-codes.main.courier-and-slot.note",
              actions: [
                {
                  id: "choose",
                  label:
                    "views.draft.tabs.delivery-and-codes.main.courier-and-slot.actions.choose.label",
                  icon: "truck",
                  operation: setOrderDraftShipping,
                  to: "dialog:shipping",
                },
              ],
              rows: [
                {
                  id: "method",
                  label:
                    "views.draft.tabs.delivery-and-codes.main.courier-and-slot.rows.method.label",
                  kind: "text",
                },
                {
                  id: "fee",
                  label: "views.draft.tabs.delivery-and-codes.main.courier-and-slot.rows.fee.label",
                  kind: "money",
                },
              ],
            },
            {
              id: "codes",
              type: "list",
              title: "views.draft.tabs.delivery-and-codes.main.codes.title",
              actions: [
                {
                  id: "add-a-code",
                  label: "views.draft.tabs.delivery-and-codes.main.codes.actions.add-a-code.label",
                  icon: "ticket",
                  operation: attachOrderDraftCoupon,
                  to: "dialog:coupon",
                },
              ],
              items: [],
            },
          ],
        },
        {
          id: "origin-and-emails",
          label: "views.draft.tabs.origin-and-emails.label",
          main: [
            {
              id: "where-the-sale-came-from",
              type: "fields",
              title: "views.draft.tabs.origin-and-emails.main.where-the-sale-came-from.title",
              actions: [
                {
                  id: "edit",
                  label:
                    "views.draft.tabs.origin-and-emails.main.where-the-sale-came-from.actions.edit.label",
                  icon: "edit",
                  operation: setOrderDraftProvenance,
                  to: "dialog:provenance",
                },
              ],
              rows: [
                {
                  id: "sale-date",
                  label:
                    "views.draft.tabs.origin-and-emails.main.where-the-sale-came-from.rows.sale-date.label",
                  kind: "text",
                },
                {
                  id: "email-language",
                  label:
                    "views.draft.tabs.origin-and-emails.main.where-the-sale-came-from.rows.email-language.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "customer-emails",
              type: "fields",
              title: "views.draft.tabs.origin-and-emails.main.customer-emails.title",
              actions: [
                {
                  id: "silence",
                  label:
                    "views.draft.tabs.origin-and-emails.main.customer-emails.actions.silence.label",
                  icon: "bell",
                  operation: setOrderDraftSuppression,
                  to: "dialog:suppression",
                },
              ],
              rows: [
                {
                  id: "silenced",
                  label:
                    "views.draft.tabs.origin-and-emails.main.customer-emails.rows.silenced.label",
                  kind: "bool",
                },
              ],
            },
          ],
        },
      ],
    },
    invoices: {
      kind: "list",
      title: "views.invoices.title",
      path: "/commerce/orders/invoices",
      back: "list",
      actions: [
        {
          id: "orders",
          label: "views.invoices.actions.orders.label",
          icon: "receipt",
          operation: listOrders,
          to: "view:list",
        },
      ],
      search: "views.invoices.search",
      filters: [
        {
          id: "kind",
          label: "views.invoices.filters.kind.label",
        },
        {
          id: "issued",
          label: "views.invoices.filters.issued.label",
        },
        {
          id: "effective",
          label: "views.invoices.filters.effective.label",
        },
      ],
      columns: [
        {
          id: "no",
          label: "views.invoices.columns.no.label",
          kind: "code",
        },
        {
          id: "kind",
          label: "views.invoices.columns.kind.label",
          kind: "chip",
        },
        {
          id: "order",
          label: "views.invoices.columns.order.label",
          kind: "code",
        },
        {
          id: "buyer",
          label: "views.invoices.columns.buyer.label",
          kind: "person",
        },
        {
          id: "date",
          label: "views.invoices.columns.date.label",
          kind: "date",
        },
        {
          id: "total",
          label: "views.invoices.columns.total.label",
          kind: "money",
        },
      ],
      card: {
        title: "no",
        sub: "buyer",
        chips: ["kind"],
        meta: ["order", "date"],
        end: "total",
      },
      rowActions: [
        {
          id: "open",
          label: "views.invoices.rowActions.open.label",
          icon: "eye",
          operation: getFiscalDocument,
          to: "view:invoice",
        },
        {
          id: "download-pdf",
          label: "views.invoices.rowActions.download-pdf.label",
          icon: "download",
          operation: downloadFiscalDocumentPdf,
          toast: "views.invoices.rowActions.download-pdf.toast",
        },
      ],
      open: "view:invoice",
      empty: {
        title: "views.invoices.empty.title",
        body: "views.invoices.empty.body",
        icon: "fileText",
      },
    },
    invoice: {
      kind: "detail",
      title: "views.invoice.title",
      path: "/commerce/orders/invoices/[id]",
      back: "invoices",
      actions: [
        {
          id: "download-pdf",
          label: "views.invoice.actions.download-pdf.label",
          icon: "download",
          primary: true,
          operation: downloadFiscalDocumentPdf,
          toast: "views.invoice.actions.download-pdf.toast",
        },
      ],
      tabs: [
        {
          id: "document",
          label: "views.invoice.tabs.document.label",
          main: [
            {
              id: "seller-and-buyer-as-printed",
              type: "fields",
              title: "views.invoice.tabs.document.main.seller-and-buyer-as-printed.title",
              rows: [
                {
                  id: "seller",
                  label:
                    "views.invoice.tabs.document.main.seller-and-buyer-as-printed.rows.seller.label",
                  kind: "text",
                },
                {
                  id: "buyer",
                  label:
                    "views.invoice.tabs.document.main.seller-and-buyer-as-printed.rows.buyer.label",
                  kind: "text",
                },
                {
                  id: "due",
                  label:
                    "views.invoice.tabs.document.main.seller-and-buyer-as-printed.rows.due.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "lines",
              type: "table",
              title: "views.invoice.tabs.document.main.lines.title",
              columns: [
                {
                  id: "item",
                  label: "views.invoice.tabs.document.main.lines.columns.item.label",
                  kind: "title",
                },
                {
                  id: "net",
                  label: "views.invoice.tabs.document.main.lines.columns.net.label",
                  kind: "money",
                },
                {
                  id: "tax",
                  label: "views.invoice.tabs.document.main.lines.columns.tax.label",
                  kind: "text",
                },
                {
                  id: "sum",
                  label: "views.invoice.tabs.document.main.lines.columns.sum.label",
                  kind: "money",
                },
              ],
            },
            {
              id: "credit-notes-on-this-invoice",
              type: "list",
              title: "views.invoice.tabs.document.main.credit-notes-on-this-invoice.title",
              items: [],
            },
          ],
        },
        {
          id: "files",
          label: "views.invoice.tabs.files.label",
          main: [
            {
              id: "rendered-pages",
              type: "table",
              title: "views.invoice.tabs.files.main.rendered-pages.title",
              note: "views.invoice.tabs.files.main.rendered-pages.note",
              columns: [
                {
                  id: "loc",
                  label: "views.invoice.tabs.files.main.rendered-pages.columns.loc.label",
                  kind: "text",
                },
                {
                  id: "st",
                  label: "views.invoice.tabs.files.main.rendered-pages.columns.st.label",
                  kind: "chip",
                },
                {
                  id: "tries",
                  label: "views.invoice.tabs.files.main.rendered-pages.columns.tries.label",
                  kind: "num",
                },
                {
                  id: "when",
                  label: "views.invoice.tabs.files.main.rendered-pages.columns.when.label",
                  kind: "date",
                },
              ],
              rowActions: [
                {
                  id: "try-again",
                  label: "views.invoice.tabs.files.main.rendered-pages.rowActions.try-again.label",
                  icon: "refresh",
                  operation: renderFiscalDocument,
                  toast: "views.invoice.tabs.files.main.rendered-pages.rowActions.try-again.toast",
                },
                {
                  id: "download",
                  label: "views.invoice.tabs.files.main.rendered-pages.rowActions.download.label",
                  icon: "download",
                  operation: downloadFiscalDocumentPdf,
                },
              ],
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
    address: {
      kind: "confirm",
      icon: "map",
      title: "dialogs.address.title",
      callout: {
        tone: "warning",
        body: "dialogs.address.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.address.confirm.label",
        operation: correctOrderAddress,
      },
      toast: "dialogs.address.toast",
    },
    addLine: {
      kind: "form",
      icon: "plus",
      title: "dialogs.addLine.title",
      callout: {
        tone: "warning",
        body: "dialogs.addLine.callout.body",
      },
      fields: [
        {
          id: "title",
          label: "dialogs.addLine.fields.title.label",
          kind: "text",
          required: true,
        },
        {
          id: "price",
          label: "dialogs.addLine.fields.price.label",
          kind: "money",
          required: true,
          width: "half",
        },
        {
          id: "qty",
          label: "dialogs.addLine.fields.qty.label",
          kind: "number",
          ltr: true,
          width: "half",
        },
        {
          id: "kind",
          label: "dialogs.addLine.fields.kind.label",
          kind: "select",
          options: [
            {
              id: "physical",
              label: "dialogs.addLine.fields.kind.options.physical.label",
            },
            {
              id: "digital",
              label: "dialogs.addLine.fields.kind.options.digital.label",
            },
            {
              id: "service",
              label: "dialogs.addLine.fields.kind.options.service.label",
            },
          ],
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.addLine.confirm.label",
        operation: addOrderLine,
      },
      toast: "dialogs.addLine.toast",
    },
    removeLine: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.removeLine.title",
      body: "dialogs.removeLine.body",
      confirm: {
        id: "confirm",
        label: "dialogs.removeLine.confirm.label",
        operation: removeOrderLine,
      },
      toast: "dialogs.removeLine.toast",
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
    newCustomer: {
      kind: "form",
      icon: "user",
      title: "dialogs.newCustomer.title",
      callout: {
        tone: "info",
        body: "dialogs.newCustomer.callout.body",
      },
      fields: [
        {
          id: "first",
          label: "dialogs.newCustomer.fields.first.label",
          kind: "text",
          required: true,
          width: "half",
        },
        {
          id: "last",
          label: "dialogs.newCustomer.fields.last.label",
          kind: "text",
          required: true,
          width: "half",
        },
        {
          id: "email",
          label: "dialogs.newCustomer.fields.email.label",
          kind: "email",
          required: true,
          ltr: true,
        },
        {
          id: "phone",
          label: "dialogs.newCustomer.fields.phone.label",
          kind: "text",
          ltr: true,
          width: "half",
        },
        {
          id: "locale",
          label: "dialogs.newCustomer.fields.locale.label",
          kind: "select",
          width: "half",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.newCustomer.confirm.label",
        operation: createDeskCustomer,
      },
      toast: "dialogs.newCustomer.toast",
    },
    addPiece: {
      kind: "form",
      icon: "boxes",
      title: "dialogs.addPiece.title",
      fields: [
        {
          id: "qty",
          label: "dialogs.addPiece.fields.qty.label",
          kind: "number",
          ltr: true,
          width: "half",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.addPiece.confirm.label",
        operation: addOrderDraftLine,
      },
      toast: "dialogs.addPiece.toast",
    },
    freeLine: {
      kind: "form",
      icon: "edit",
      title: "dialogs.freeLine.title",
      body: "dialogs.freeLine.body",
      fields: [
        {
          id: "title",
          label: "dialogs.freeLine.fields.title.label",
          kind: "text",
          required: true,
        },
        {
          id: "desc",
          label: "dialogs.freeLine.fields.desc.label",
          kind: "text",
        },
        {
          id: "price",
          label: "dialogs.freeLine.fields.price.label",
          kind: "money",
          required: true,
          width: "half",
        },
        {
          id: "qty",
          label: "dialogs.freeLine.fields.qty.label",
          kind: "number",
          ltr: true,
          width: "half",
        },
        {
          id: "kind",
          label: "dialogs.freeLine.fields.kind.label",
          kind: "select",
          required: true,
          width: "half",
          options: [
            {
              id: "physical",
              label: "dialogs.freeLine.fields.kind.options.physical.label",
            },
            {
              id: "digital",
              label: "dialogs.freeLine.fields.kind.options.digital.label",
            },
            {
              id: "service",
              label: "dialogs.freeLine.fields.kind.options.service.label",
            },
          ],
        },
        {
          id: "tax",
          label: "dialogs.freeLine.fields.tax.label",
          kind: "select",
          required: true,
          width: "half",
        },
        {
          id: "reason",
          label: "dialogs.freeLine.fields.reason.label",
          kind: "text",
          required: true,
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.freeLine.confirm.label",
        operation: addOrderDraftFreeLine,
      },
      toast: "dialogs.freeLine.toast",
    },
    linePrice: {
      kind: "form",
      icon: "coins",
      title: "dialogs.linePrice.title",
      body: "dialogs.linePrice.body",
      fields: [
        {
          id: "price",
          label: "dialogs.linePrice.fields.price.label",
          kind: "money",
          required: true,
          help: "dialogs.linePrice.fields.price.help",
        },
        {
          id: "reason",
          label: "dialogs.linePrice.fields.reason.label",
          kind: "text",
          required: true,
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.linePrice.confirm.label",
        operation: overrideOrderDraftLinePrice,
      },
      toast: "dialogs.linePrice.toast",
    },
    priceLock: {
      kind: "confirm",
      icon: "lock",
      title: "dialogs.priceLock.title",
      body: "dialogs.priceLock.body",
      confirm: {
        id: "confirm",
        label: "dialogs.priceLock.confirm.label",
        operation: setOrderDraftPriceLock,
      },
      toast: "dialogs.priceLock.toast",
    },
    adjustment: {
      kind: "confirm",
      icon: "percent",
      title: "dialogs.adjustment.title",
      confirm: {
        id: "confirm",
        label: "dialogs.adjustment.confirm.label",
        operation: setOrderDraftAdjustment,
      },
      toast: "dialogs.adjustment.toast",
    },
    removeAdjustment: {
      kind: "confirm",
      title: "dialogs.removeAdjustment.title",
      body: "dialogs.removeAdjustment.body",
      confirm: {
        id: "confirm",
        label: "dialogs.removeAdjustment.confirm.label",
        operation: removeOrderDraftAdjustment,
      },
      toast: "dialogs.removeAdjustment.toast",
    },
    draftAddress: {
      kind: "confirm",
      icon: "map",
      title: "dialogs.draftAddress.title",
      callout: {
        tone: "info",
        body: "dialogs.draftAddress.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.draftAddress.confirm.label",
        operation: setOrderDraftAddress,
      },
      toast: "dialogs.draftAddress.toast",
    },
    shipping: {
      kind: "confirm",
      icon: "truck",
      title: "dialogs.shipping.title",
      confirm: {
        id: "confirm",
        label: "dialogs.shipping.confirm.label",
        operation: setOrderDraftShipping,
      },
      toast: "dialogs.shipping.toast",
    },
    coupon: {
      kind: "form",
      icon: "ticket",
      title: "dialogs.coupon.title",
      body: "dialogs.coupon.body",
      fields: [
        {
          id: "code",
          label: "dialogs.coupon.fields.code.label",
          kind: "text",
          required: true,
          ltr: true,
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.coupon.confirm.label",
        operation: attachOrderDraftCoupon,
      },
      toast: "dialogs.coupon.toast",
    },
    provenance: {
      kind: "form",
      icon: "calendar",
      title: "dialogs.provenance.title",
      fields: [
        {
          id: "at",
          label: "dialogs.provenance.fields.at.label",
          kind: "date",
          help: "dialogs.provenance.fields.at.help",
        },
        {
          id: "locale",
          label: "dialogs.provenance.fields.locale.label",
          kind: "select",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.provenance.confirm.label",
        operation: setOrderDraftProvenance,
      },
      toast: "dialogs.provenance.toast",
    },
    suppression: {
      kind: "form",
      icon: "bell",
      title: "dialogs.suppression.title",
      callout: {
        tone: "warning",
        body: "dialogs.suppression.callout.body",
      },
      fields: [
        {
          id: "on",
          label: "dialogs.suppression.fields.on.label",
          kind: "toggle",
        },
        {
          id: "reason",
          label: "dialogs.suppression.fields.reason.label",
          kind: "text",
          required: true,
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.suppression.confirm.label",
        operation: setOrderDraftSuppression,
      },
      toast: "dialogs.suppression.toast",
    },
    abandon: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.abandon.title",
      body: "dialogs.abandon.body",
      confirm: {
        id: "confirm",
        label: "dialogs.abandon.confirm.label",
        operation: abandonOrderDraft,
      },
      toast: "dialogs.abandon.toast",
    },
    finalise: {
      kind: "form",
      icon: "check",
      title: "dialogs.finalise.title",
      body: "dialogs.finalise.body",
      callout: {
        tone: "warning",
        body: "dialogs.finalise.callout.body",
      },
      fields: [
        {
          id: "channel",
          label: "dialogs.finalise.fields.channel.label",
          kind: "select",
          required: true,
          options: [
            {
              id: "phone",
              label: "dialogs.finalise.fields.channel.options.phone.label",
            },
            {
              id: "in-person",
              label: "dialogs.finalise.fields.channel.options.in-person.label",
            },
            {
              id: "email",
              label: "dialogs.finalise.fields.channel.options.email.label",
            },
          ],
        },
        {
          id: "doc",
          label: "dialogs.finalise.fields.doc.label",
          kind: "text",
          required: true,
          ltr: true,
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.finalise.confirm.label",
        operation: finaliseOrderDraft,
      },
      toast: "dialogs.finalise.toast",
    },
  },
};
