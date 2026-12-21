/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  getOrder,
  listFiscalDocuments,
  listOrderPaymentLinks,
  listOrderReopens,
  listOrders,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "orders",
  nav: "commerce.orders",
  title: "title",
  operations: [getOrder, listFiscalDocuments, listOrderPaymentLinks, listOrderReopens, listOrders],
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
  dialogs: {},
};
