/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  createWalletTopUpProduct,
  getWalletTopUpProduct,
  listWalletTopUpProducts,
  updateWalletTopUpProduct,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "wallet-top-ups",
  nav: "commerce.wallet_top_up_products",
  title: "title",
  operations: [
    createWalletTopUpProduct,
    getWalletTopUpProduct,
    listWalletTopUpProducts,
    updateWalletTopUpProduct,
  ],
  views: {
    list: {
      kind: "list",
      title: "title",
      subtitle: "views.list.subtitle",
      path: "/commerce/wallet-top-up-products",
      actions: [
        {
          id: "new-product",
          label: "views.list.actions.new-product.label",
          icon: "plus",
          primary: true,
          operation: createWalletTopUpProduct,
          to: "view:form",
        },
      ],
      search: "views.list.search",
      filters: [
        {
          id: "created",
          label: "views.list.filters.created.label",
        },
      ],
      columns: [
        {
          id: "name",
          label: "views.list.columns.name.label",
          kind: "title",
        },
        {
          id: "credit",
          label: "views.list.columns.credit.label",
          kind: "money",
        },
        {
          id: "price",
          label: "views.list.columns.price.label",
          kind: "money",
        },
        {
          id: "ways",
          label: "views.list.columns.ways.label",
          kind: "chips",
        },
        {
          id: "vis",
          label: "views.list.columns.vis.label",
          kind: "text",
        },
        {
          id: "on",
          label: "views.list.columns.on.label",
          kind: "toggle",
        },
      ],
      card: {
        title: "name",
        sub: "vis",
        chips: ["ways"],
        end: "price",
      },
      rowActions: [
        {
          id: "open",
          label: "views.list.rowActions.open.label",
          icon: "eye",
          operation: getWalletTopUpProduct,
          to: "view:detail",
        },
        {
          id: "edit",
          label: "views.list.rowActions.edit.label",
          icon: "edit",
          operation: updateWalletTopUpProduct,
          to: "view:edit",
        },
        {
          id: "switch-on",
          label: "views.list.rowActions.switch-on.label",
          icon: "play",
          operation: updateWalletTopUpProduct,
          to: "dialog:enable",
        },
        {
          id: "switch-off",
          label: "views.list.rowActions.switch-off.label",
          icon: "pause",
          operation: updateWalletTopUpProduct,
          to: "dialog:disable",
        },
      ],
      open: "view:detail",
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
        icon: "wallet",
        action: {
          id: "new-product",
          label: "views.list.empty.action.label",
          icon: "plus",
          to: "view:form",
        },
      },
    },
    detail: {
      kind: "detail",
      title: "title",
      path: "/commerce/wallet-top-up-products/[key]",
      back: "list",
      actions: [
        {
          id: "switch-off",
          label: "views.detail.actions.switch-off.label",
          icon: "pause",
          operation: updateWalletTopUpProduct,
          to: "dialog:disable",
        },
        {
          id: "edit",
          label: "views.detail.actions.edit.label",
          icon: "edit",
          primary: true,
          operation: updateWalletTopUpProduct,
          to: "view:edit",
        },
      ],
      callout: {
        id: "callout",
        type: "callout",
        title: "views.detail.callout.title",
        tone: "danger",
        body: "views.detail.callout.body",
      },
      tabs: [
        {
          id: "overview",
          label: "views.detail.tabs.overview.label",
          main: [
            {
              id: "fields",
              type: "fields",
              rows: [
                {
                  id: "credit",
                  label: "views.detail.tabs.overview.main.fields.rows.credit.label",
                  kind: "money",
                },
                {
                  id: "price",
                  label: "views.detail.tabs.overview.main.fields.rows.price.label",
                  kind: "money",
                },
                {
                  id: "price-currency",
                  label: "views.detail.tabs.overview.main.fields.rows.price-currency.label",
                  kind: "code",
                },
                {
                  id: "sold-by-payment",
                  label: "views.detail.tabs.overview.main.fields.rows.sold-by-payment.label",
                  kind: "bool",
                },
                {
                  id: "payment-works-now",
                  label: "views.detail.tabs.overview.main.fields.rows.payment-works-now.label",
                  kind: "bool",
                },
                {
                  id: "store",
                  label: "views.detail.tabs.overview.main.fields.rows.store.label",
                  kind: "code",
                },
                {
                  id: "store-available-now",
                  label: "views.detail.tabs.overview.main.fields.rows.store-available-now.label",
                  kind: "bool",
                },
                {
                  id: "visibility",
                  label: "views.detail.tabs.overview.main.fields.rows.visibility.label",
                  kind: "text",
                },
                {
                  id: "order",
                  label: "views.detail.tabs.overview.main.fields.rows.order.label",
                  kind: "text",
                },
              ],
            },
          ],
          side: [
            {
              id: "callout",
              type: "callout",
              tone: "info",
              body: "views.detail.tabs.overview.side.callout.body",
            },
          ],
        },
        {
          id: "history",
          label: "views.detail.tabs.history.label",
          main: [
            {
              id: "the-amounts-after-each-change",
              type: "timeline",
              title: "views.detail.tabs.history.main.the-amounts-after-each-change.title",
            },
          ],
        },
      ],
    },
    form: {
      kind: "form",
      title: "views.form.title",
      path: "/commerce/wallet-top-up-products/new",
      back: "list",
      sections: [
        {
          id: "product",
          title: "views.form.sections.product.title",
          fields: [
            {
              id: "key",
              label: "views.form.sections.product.fields.key.label",
              kind: "text",
              required: true,
              ltr: true,
              width: "half",
              help: "views.form.sections.product.fields.key.help",
            },
            {
              id: "title",
              label: "views.form.sections.product.fields.title.label",
              kind: "text",
              width: "half",
              help: "views.form.sections.product.fields.title.help",
            },
            {
              id: "desc",
              label: "views.form.sections.product.fields.desc.label",
              kind: "textarea",
            },
          ],
        },
        {
          id: "credit-and-price",
          title: "views.form.sections.credit-and-price.title",
          fields: [
            {
              id: "credit",
              label: "views.form.sections.credit-and-price.fields.credit.label",
              kind: "money",
              required: true,
              width: "half",
            },
            {
              id: "cur",
              label: "views.form.sections.credit-and-price.fields.cur.label",
              kind: "select",
              required: true,
              width: "half",
              help: "views.form.sections.credit-and-price.fields.cur.help",
            },
            {
              id: "price",
              label: "views.form.sections.credit-and-price.fields.price.label",
              kind: "money",
              required: true,
              width: "half",
              help: "views.form.sections.credit-and-price.fields.price.help",
            },
            {
              id: "pcur",
              label: "views.form.sections.credit-and-price.fields.pcur.label",
              kind: "select",
              width: "half",
            },
          ],
        },
        {
          id: "how-it-is-sold",
          title: "views.form.sections.how-it-is-sold.title",
          fields: [
            {
              id: "pay",
              label: "views.form.sections.how-it-is-sold.fields.pay.label",
              kind: "toggle",
            },
            {
              id: "prov",
              label: "views.form.sections.how-it-is-sold.fields.prov.label",
              kind: "select",
              width: "half",
              help: "views.form.sections.how-it-is-sold.fields.prov.help",
              options: [
                {
                  id: "none",
                  label: "views.form.sections.how-it-is-sold.fields.prov.options.none.label",
                },
              ],
            },
            {
              id: "pid",
              label: "views.form.sections.how-it-is-sold.fields.pid.label",
              kind: "text",
              ltr: true,
              width: "half",
              help: "views.form.sections.how-it-is-sold.fields.pid.help",
            },
            {
              id: "vis",
              label: "views.form.sections.how-it-is-sold.fields.vis.label",
              kind: "radio",
              options: [
                {
                  id: "listed",
                  label: "views.form.sections.how-it-is-sold.fields.vis.options.listed.label",
                },
                {
                  id: "unlisted",
                  label: "views.form.sections.how-it-is-sold.fields.vis.options.unlisted.label",
                  description:
                    "views.form.sections.how-it-is-sold.fields.vis.options.unlisted.description",
                },
              ],
            },
            {
              id: "order",
              label: "views.form.sections.how-it-is-sold.fields.order.label",
              kind: "number",
              width: "half",
            },
            {
              id: "on",
              label: "views.form.sections.how-it-is-sold.fields.on.label",
              kind: "toggle",
              width: "half",
              help: "views.form.sections.how-it-is-sold.fields.on.help",
            },
          ],
        },
      ],
      submit: {
        id: "submit",
        label: "views.form.submit.label",
        operation: createWalletTopUpProduct,
        toast: "views.form.submit.toast",
      },
    },
    edit: {
      kind: "form",
      title: "views.edit.title",
      path: "/commerce/wallet-top-up-products/[key]/edit",
      back: "detail",
      editPath: "/commerce/wallet-top-up-products/[key]/edit",
      sections: [
        {
          id: "product",
          title: "views.edit.sections.product.title",
          fields: [
            {
              id: "key",
              label: "views.edit.sections.product.fields.key.label",
              kind: "readonly",
              width: "half",
            },
            {
              id: "title",
              label: "views.edit.sections.product.fields.title.label",
              kind: "text",
              width: "half",
            },
            {
              id: "credit",
              label: "views.edit.sections.product.fields.credit.label",
              kind: "money",
              width: "half",
            },
            {
              id: "price",
              label: "views.edit.sections.product.fields.price.label",
              kind: "money",
              width: "half",
              help: "views.edit.sections.product.fields.price.help",
            },
            {
              id: "pay",
              label: "views.edit.sections.product.fields.pay.label",
              kind: "toggle",
            },
            {
              id: "on",
              label: "views.edit.sections.product.fields.on.label",
              kind: "toggle",
              help: "views.edit.sections.product.fields.on.help",
            },
          ],
        },
      ],
      submit: {
        id: "submit",
        label: "views.edit.submit.label",
        operation: updateWalletTopUpProduct,
        toast: "views.edit.submit.toast",
      },
    },
  },
  dialogs: {
    enable: {
      kind: "confirm",
      icon: "play",
      title: "dialogs.enable.title",
      body: "dialogs.enable.body",
      confirm: {
        id: "confirm",
        label: "dialogs.enable.confirm.label",
        operation: updateWalletTopUpProduct,
      },
      toast: "dialogs.enable.toast",
    },
    disable: {
      kind: "confirm",
      icon: "pause",
      title: "dialogs.disable.title",
      body: "dialogs.disable.body",
      confirm: {
        id: "confirm",
        label: "dialogs.disable.confirm.label",
        operation: updateWalletTopUpProduct,
      },
      toast: "dialogs.disable.toast",
    },
  },
};
