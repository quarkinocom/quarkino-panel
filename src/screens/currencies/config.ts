/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  createCurrency,
  getCurrency,
  listCurrencies,
  listCurrencyRates,
  recordCurrencyRate,
  updateCurrency,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "currencies",
  nav: "system.currencies",
  title: "title",
  operations: [
    createCurrency,
    getCurrency,
    listCurrencies,
    listCurrencyRates,
    recordCurrencyRate,
    updateCurrency,
  ],
  views: {
    list: {
      kind: "list",
      title: "title",
      subtitle: "views.list.subtitle",
      path: "/system/currencies",
      actions: [
        {
          id: "new-currency",
          label: "views.list.actions.new-currency.label",
          icon: "plus",
          primary: true,
          operation: createCurrency,
          to: "view:form",
        },
      ],
      search: "views.list.search",
      filters: [
        {
          id: "state",
          label: "views.list.filters.state.label",
        },
      ],
      columns: [
        {
          id: "c",
          label: "views.list.columns.c.label",
          kind: "code",
        },
        {
          id: "n",
          label: "views.list.columns.n.label",
          kind: "title",
        },
        {
          id: "sym",
          label: "views.list.columns.sym.label",
          kind: "text",
        },
        {
          id: "mu",
          label: "views.list.columns.mu.label",
          kind: "num",
        },
        {
          id: "r",
          label: "views.list.columns.r.label",
          kind: "text",
        },
        {
          id: "s",
          label: "views.list.columns.s.label",
          kind: "chips",
        },
      ],
      card: {
        title: "n",
        sub: "c",
        chips: ["s"],
        meta: ["sym"],
        end: "mu",
      },
      rowActions: [
        {
          id: "open",
          label: "views.list.rowActions.open.label",
          icon: "eye",
          operation: getCurrency,
          to: "view:detail",
        },
        {
          id: "record-a-rate",
          label: "views.list.rowActions.record-a-rate.label",
          icon: "plus",
          operation: recordCurrencyRate,
          to: "dialog:rate",
        },
        {
          id: "deactivate",
          label: "views.list.rowActions.deactivate.label",
          icon: "pause",
          tone: "danger",
          operation: updateCurrency,
          to: "dialog:deactivate",
        },
      ],
      open: "view:detail",
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
        icon: "coins",
        action: {
          id: "new-currency",
          label: "views.list.empty.action.label",
          icon: "plus",
          to: "view:form",
        },
      },
    },
    detail: {
      kind: "detail",
      title: "title",
      path: "/system/currencies/[code]",
      back: "list",
      actions: [
        {
          id: "record-a-rate",
          label: "views.detail.actions.record-a-rate.label",
          icon: "plus",
          operation: recordCurrencyRate,
          to: "dialog:rate",
        },
        {
          id: "edit",
          label: "views.detail.actions.edit.label",
          icon: "edit",
          primary: true,
          operation: updateCurrency,
          to: "view:form",
        },
      ],
      more: [
        {
          id: "make-default",
          label: "views.detail.more.make-default.label",
          icon: "star",
          operation: updateCurrency,
          to: "dialog:default",
        },
        {
          id: "deactivate",
          label: "views.detail.more.deactivate.label",
          icon: "pause",
          tone: "danger",
          operation: updateCurrency,
          to: "dialog:deactivate",
        },
      ],
      tabs: [
        {
          id: "rates",
          label: "views.detail.tabs.rates.label",
          main: [
            {
              id: "rate-history",
              type: "table",
              title: "views.detail.tabs.rates.main.rate-history.title",
              note: "views.detail.tabs.rates.main.rate-history.note",
              actions: [
                {
                  id: "record-a-rate",
                  label: "views.detail.tabs.rates.main.rate-history.actions.record-a-rate.label",
                  icon: "plus",
                  operation: recordCurrencyRate,
                  to: "dialog:rate",
                },
              ],
              columns: [
                {
                  id: "to",
                  label: "views.detail.tabs.rates.main.rate-history.columns.to.label",
                  kind: "code",
                },
                {
                  id: "r",
                  label: "views.detail.tabs.rates.main.rate-history.columns.r.label",
                  kind: "code",
                },
                {
                  id: "at",
                  label: "views.detail.tabs.rates.main.rate-history.columns.at.label",
                  kind: "date",
                },
                {
                  id: "src",
                  label: "views.detail.tabs.rates.main.rate-history.columns.src.label",
                  kind: "text",
                },
              ],
            },
          ],
        },
        {
          id: "format",
          label: "views.detail.tabs.format.label",
          main: [
            {
              id: "fields",
              type: "fields",
              rows: [
                {
                  id: "symbol",
                  label: "views.detail.tabs.format.main.fields.rows.symbol.label",
                  kind: "text",
                },
                {
                  id: "symbol-position",
                  label: "views.detail.tabs.format.main.fields.rows.symbol-position.label",
                  kind: "text",
                },
                {
                  id: "thousand-separator",
                  label: "views.detail.tabs.format.main.fields.rows.thousand-separator.label",
                  kind: "text",
                },
                {
                  id: "decimal-separator",
                  label: "views.detail.tabs.format.main.fields.rows.decimal-separator.label",
                  kind: "text",
                },
                {
                  id: "minor-unit",
                  label: "views.detail.tabs.format.main.fields.rows.minor-unit.label",
                  kind: "text",
                },
                {
                  id: "rounding",
                  label: "views.detail.tabs.format.main.fields.rows.rounding.label",
                  kind: "text",
                },
              ],
            },
          ],
        },
      ],
    },
    form: {
      kind: "form",
      title: "views.form.title",
      subtitle: "views.form.subtitle",
      path: "/system/currencies/new",
      back: "list",
      editPath: "/system/currencies/[code]/edit",
      sections: [
        {
          id: "currency",
          title: "views.form.sections.currency.title",
          fields: [
            {
              id: "code",
              label: "views.form.sections.currency.fields.code.label",
              kind: "text",
              required: true,
              ltr: true,
              width: "half",
              help: "views.form.sections.currency.fields.code.help",
            },
            {
              id: "name",
              label: "views.form.sections.currency.fields.name.label",
              kind: "text",
              required: true,
              width: "half",
            },
            {
              id: "mu",
              label: "views.form.sections.currency.fields.mu.label",
              kind: "number",
              width: "half",
              help: "views.form.sections.currency.fields.mu.help",
            },
            {
              id: "round",
              label: "views.form.sections.currency.fields.round.label",
              kind: "select",
              width: "half",
              options: [
                {
                  id: "half-up-half-up",
                  label: "views.form.sections.currency.fields.round.options.half-up-half-up.label",
                },
                {
                  id: "half-even-half-even",
                  label:
                    "views.form.sections.currency.fields.round.options.half-even-half-even.label",
                },
                {
                  id: "down-down",
                  label: "views.form.sections.currency.fields.round.options.down-down.label",
                },
                {
                  id: "up-up",
                  label: "views.form.sections.currency.fields.round.options.up-up.label",
                },
              ],
            },
          ],
        },
        {
          id: "display",
          title: "views.form.sections.display.title",
          fields: [
            {
              id: "sym",
              label: "views.form.sections.display.fields.sym.label",
              kind: "text",
              required: true,
              width: "half",
            },
            {
              id: "pos",
              label: "views.form.sections.display.fields.pos.label",
              kind: "radio",
              width: "half",
              options: [
                {
                  id: "before",
                  label: "views.form.sections.display.fields.pos.options.before.label",
                },
                {
                  id: "after",
                  label: "views.form.sections.display.fields.pos.options.after.label",
                },
              ],
            },
            {
              id: "ts",
              label: "views.form.sections.display.fields.ts.label",
              kind: "text",
              width: "half",
            },
            {
              id: "ds",
              label: "views.form.sections.display.fields.ds.label",
              kind: "text",
              width: "half",
            },
            {
              id: "active",
              label: "views.form.sections.display.fields.active.label",
              kind: "toggle",
            },
            {
              id: "def",
              label: "views.form.sections.display.fields.def.label",
              kind: "toggle",
              help: "views.form.sections.display.fields.def.help",
            },
          ],
        },
      ],
      submit: {
        id: "submit",
        label: "views.form.submit.label",
        operation: createCurrency,
        toast: "views.form.submit.toast",
      },
    },
  },
  dialogs: {
    rate: {
      kind: "form",
      icon: "coins",
      title: "dialogs.rate.title",
      callout: {
        tone: "info",
        body: "dialogs.rate.callout.body",
      },
      fields: [
        {
          id: "to",
          label: "dialogs.rate.fields.to.label",
          kind: "select",
          required: true,
          width: "half",
        },
        {
          id: "rate",
          label: "dialogs.rate.fields.rate.label",
          kind: "text",
          required: true,
          ltr: true,
          width: "half",
          help: "dialogs.rate.fields.rate.help",
        },
        {
          id: "at",
          label: "dialogs.rate.fields.at.label",
          kind: "datetime",
          placeholder: "dialogs.rate.fields.at.placeholder",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.rate.confirm.label",
        operation: recordCurrencyRate,
      },
      toast: "dialogs.rate.toast",
    },
    deactivate: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.deactivate.title",
      body: "dialogs.deactivate.body",
      confirm: {
        id: "confirm",
        label: "dialogs.deactivate.confirm.label",
        operation: updateCurrency,
      },
      toast: "dialogs.deactivate.toast",
    },
    default: {
      kind: "confirm",
      title: "dialogs.default.title",
      body: "dialogs.default.body",
      confirm: {
        id: "confirm",
        label: "dialogs.default.confirm.label",
        operation: updateCurrency,
      },
      toast: "dialogs.default.toast",
    },
    defaultChanged: {
      kind: "confirm",
      icon: "refresh",
      title: "dialogs.defaultChanged.title",
      body: "dialogs.defaultChanged.body",
      confirm: {
        id: "confirm",
        label: "dialogs.defaultChanged.confirm.label",
        operation: listCurrencies,
        to: "view:list",
      },
      toast: "dialogs.defaultChanged.toast",
    },
  },
};
