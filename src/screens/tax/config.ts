/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  confirmCustomerVatId,
  createTaxClass,
  createTaxRate,
  createTaxZone,
  deleteTaxZone,
  getCustomerTaxProfile,
  getTaxClass,
  getTaxRate,
  getTaxZone,
  listTaxClasses,
  listTaxRates,
  listTaxZones,
  resolveTax,
  setCustomerTaxProfile,
  updateTaxClass,
  updateTaxRate,
  updateTaxZone,
  validateVatId,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "tax",
  nav: "commerce.tax",
  title: "title",
  operations: [
    confirmCustomerVatId,
    createTaxClass,
    createTaxRate,
    createTaxZone,
    deleteTaxZone,
    getCustomerTaxProfile,
    getTaxClass,
    getTaxRate,
    getTaxZone,
    listTaxClasses,
    listTaxRates,
    listTaxZones,
    resolveTax,
    setCustomerTaxProfile,
    updateTaxClass,
    updateTaxRate,
    updateTaxZone,
    validateVatId,
  ],
  views: {
    hub: {
      kind: "blocks",
      title: "views.hub.title",
      subtitle: "views.hub.subtitle",
      path: "/commerce/tax",
      actions: [
        {
          id: "new-rate",
          label: "views.hub.actions.new-rate.label",
          icon: "plus",
          primary: true,
          operation: createTaxRate,
          to: "view:rateForm",
        },
      ],
      tabs: [
        {
          id: "rates",
          label: "views.hub.tabs.rates.label",
          main: [
            {
              id: "rates",
              type: "table",
              title: "views.hub.tabs.rates.main.rates.title",
              actions: [
                {
                  id: "new-rate",
                  label: "views.hub.tabs.rates.main.rates.actions.new-rate.label",
                  icon: "plus",
                  operation: createTaxRate,
                  to: "view:rateForm",
                },
              ],
              columns: [
                {
                  id: "n",
                  label: "views.hub.tabs.rates.main.rates.columns.n.label",
                  kind: "title",
                },
                {
                  id: "p",
                  label: "views.hub.tabs.rates.main.rates.columns.p.label",
                  kind: "text",
                },
                {
                  id: "w",
                  label: "views.hub.tabs.rates.main.rates.columns.w.label",
                  kind: "text",
                },
                {
                  id: "s",
                  label: "views.hub.tabs.rates.main.rates.columns.s.label",
                  kind: "chip",
                },
              ],
              card: {
                title: "n",
                chips: ["s"],
                meta: ["w"],
                end: "p",
              },
              rowActions: [
                {
                  id: "open",
                  label: "views.hub.tabs.rates.main.rates.rowActions.open.label",
                  icon: "eye",
                  operation: listTaxRates,
                  to: "view:rate",
                },
                {
                  id: "edit",
                  label: "views.hub.tabs.rates.main.rates.rowActions.edit.label",
                  icon: "edit",
                  operation: updateTaxRate,
                  to: "view:rateForm",
                },
                {
                  id: "end-on-a-date",
                  label: "views.hub.tabs.rates.main.rates.rowActions.end-on-a-date.label",
                  icon: "calendar",
                  operation: updateTaxRate,
                  to: "dialog:endRate",
                },
                {
                  id: "switch-off",
                  label: "views.hub.tabs.rates.main.rates.rowActions.switch-off.label",
                  icon: "pause",
                  tone: "danger",
                  operation: updateTaxRate,
                  to: "dialog:offRate",
                },
              ],
            },
          ],
        },
        {
          id: "classes",
          label: "views.hub.tabs.classes.label",
          main: [
            {
              id: "tax-classes",
              type: "table",
              title: "views.hub.tabs.classes.main.tax-classes.title",
              note: "views.hub.tabs.classes.main.tax-classes.note",
              actions: [
                {
                  id: "new-class",
                  label: "views.hub.tabs.classes.main.tax-classes.actions.new-class.label",
                  icon: "plus",
                  operation: createTaxClass,
                  to: "dialog:newClass",
                },
              ],
              columns: [
                {
                  id: "n",
                  label: "views.hub.tabs.classes.main.tax-classes.columns.n.label",
                  kind: "title",
                },
                {
                  id: "k",
                  label: "views.hub.tabs.classes.main.tax-classes.columns.k.label",
                  kind: "chip",
                },
                {
                  id: "d",
                  label: "views.hub.tabs.classes.main.tax-classes.columns.d.label",
                  kind: "bool",
                },
                {
                  id: "o",
                  label: "views.hub.tabs.classes.main.tax-classes.columns.o.label",
                  kind: "num",
                },
              ],
              rowActions: [
                {
                  id: "edit",
                  label: "views.hub.tabs.classes.main.tax-classes.rowActions.edit.label",
                  icon: "edit",
                  operation: updateTaxClass,
                  to: "dialog:class",
                },
              ],
            },
          ],
        },
        {
          id: "zones",
          label: "views.hub.tabs.zones.label",
          main: [
            {
              id: "two-default-zones",
              type: "callout",
              title: "views.hub.tabs.zones.main.two-default-zones.title",
              tone: "warning",
              body: "views.hub.tabs.zones.main.two-default-zones.body",
            },
            {
              id: "tax-zones",
              type: "table",
              title: "views.hub.tabs.zones.main.tax-zones.title",
              note: "views.hub.tabs.zones.main.tax-zones.note",
              actions: [
                {
                  id: "new-zone",
                  label: "views.hub.tabs.zones.main.tax-zones.actions.new-zone.label",
                  icon: "plus",
                  operation: createTaxZone,
                  to: "dialog:newZone",
                },
              ],
              columns: [
                {
                  id: "n",
                  label: "views.hub.tabs.zones.main.tax-zones.columns.n.label",
                  kind: "title",
                },
                {
                  id: "pl",
                  label: "views.hub.tabs.zones.main.tax-zones.columns.pl.label",
                  kind: "text",
                },
                {
                  id: "p",
                  label: "views.hub.tabs.zones.main.tax-zones.columns.p.label",
                  kind: "num",
                },
                {
                  id: "d",
                  label: "views.hub.tabs.zones.main.tax-zones.columns.d.label",
                  kind: "bool",
                },
              ],
              rowActions: [
                {
                  id: "edit",
                  label: "views.hub.tabs.zones.main.tax-zones.rowActions.edit.label",
                  icon: "edit",
                  operation: updateTaxZone,
                  to: "view:zoneForm",
                },
              ],
            },
          ],
        },
      ],
    },
    rate: {
      kind: "detail",
      title: "title",
      path: "/commerce/tax/rates/[id]",
      back: "hub",
      actions: [
        {
          id: "next-rate-from-this",
          label: "views.rate.actions.next-rate-from-this.label",
          icon: "copy",
          operation: createTaxRate,
          to: "view:rateForm",
        },
        {
          id: "edit",
          label: "views.rate.actions.edit.label",
          icon: "edit",
          primary: true,
          operation: updateTaxRate,
          to: "view:rateForm",
        },
      ],
      more: [
        {
          id: "end-on-a-date",
          label: "views.rate.more.end-on-a-date.label",
          icon: "calendar",
          operation: updateTaxRate,
          to: "dialog:endRate",
        },
        {
          id: "switch-off",
          label: "views.rate.more.switch-off.label",
          icon: "pause",
          tone: "danger",
          operation: updateTaxRate,
          to: "dialog:offRate",
        },
      ],
      tabs: [
        {
          id: "overview",
          label: "views.rate.tabs.overview.label",
          main: [
            {
              id: "components",
              type: "table",
              title: "views.rate.tabs.overview.main.components.title",
              columns: [
                {
                  id: "k",
                  label: "views.rate.tabs.overview.main.components.columns.k.label",
                  kind: "code",
                },
                {
                  id: "l",
                  label: "views.rate.tabs.overview.main.components.columns.l.label",
                  kind: "text",
                },
                {
                  id: "p",
                  label: "views.rate.tabs.overview.main.components.columns.p.label",
                  kind: "text",
                },
                {
                  id: "kd",
                  label: "views.rate.tabs.overview.main.components.columns.kd.label",
                  kind: "chip",
                },
                {
                  id: "c",
                  label: "views.rate.tabs.overview.main.components.columns.c.label",
                  kind: "bool",
                },
              ],
            },
            {
              id: "period-and-choice",
              type: "fields",
              title: "views.rate.tabs.overview.main.period-and-choice.title",
              rows: [
                {
                  id: "class",
                  label: "views.rate.tabs.overview.main.period-and-choice.rows.class.label",
                  kind: "text",
                },
                {
                  id: "zone",
                  label: "views.rate.tabs.overview.main.period-and-choice.rows.zone.label",
                  kind: "text",
                },
                {
                  id: "from",
                  label: "views.rate.tabs.overview.main.period-and-choice.rows.from.label",
                  kind: "text",
                },
                {
                  id: "until-not-included",
                  label:
                    "views.rate.tabs.overview.main.period-and-choice.rows.until-not-included.label",
                  kind: "text",
                },
                {
                  id: "priority",
                  label: "views.rate.tabs.overview.main.period-and-choice.rows.priority.label",
                  kind: "text",
                },
                {
                  id: "active",
                  label: "views.rate.tabs.overview.main.period-and-choice.rows.active.label",
                  kind: "bool",
                },
              ],
            },
          ],
          side: [
            {
              id: "stats",
              type: "stats",
              items: [
                {
                  id: "effective",
                  label: "views.rate.tabs.overview.side.stats.items.effective.label",
                  kind: "text",
                },
              ],
            },
          ],
        },
      ],
    },
    rateForm: {
      kind: "form",
      title: "views.rateForm.title",
      subtitle: "views.rateForm.subtitle",
      path: "/commerce/tax/rates/new",
      back: "hub",
      editPath: "/commerce/tax/rates/[id]/edit",
      sections: [
        {
          id: "where-and-what",
          title: "views.rateForm.sections.where-and-what.title",
          fields: [
            {
              id: "class",
              label: "views.rateForm.sections.where-and-what.fields.class.label",
              kind: "select",
              required: true,
              width: "half",
              help: "views.rateForm.sections.where-and-what.fields.class.help",
            },
            {
              id: "zone",
              label: "views.rateForm.sections.where-and-what.fields.zone.label",
              kind: "select",
              required: true,
              width: "half",
            },
            {
              id: "name",
              label: "views.rateForm.sections.where-and-what.fields.name.label",
              kind: "text",
              required: true,
            },
          ],
        },
        {
          id: "components",
          title: "views.rateForm.sections.components.title",
          description: "views.rateForm.sections.components.description",
          fields: [
            {
              id: "comp",
              label: "views.rateForm.sections.components.fields.comp.label",
              kind: "repeater",
              columns: [
                {
                  id: "key",
                  label: "views.rateForm.sections.components.fields.comp.columns.key.label",
                },
                {
                  id: "label",
                  label: "views.rateForm.sections.components.fields.comp.columns.label.label",
                },
                {
                  id: "percent",
                  label: "views.rateForm.sections.components.fields.comp.columns.percent.label",
                },
                {
                  id: "kind",
                  label: "views.rateForm.sections.components.fields.comp.columns.kind.label",
                },
                {
                  id: "compound",
                  label: "views.rateForm.sections.components.fields.comp.columns.compound.label",
                },
              ],
              add: "views.rateForm.sections.components.fields.comp.add",
            },
          ],
        },
        {
          id: "period",
          title: "views.rateForm.sections.period.title",
          description: "views.rateForm.sections.period.description",
          fields: [
            {
              id: "from",
              label: "views.rateForm.sections.period.fields.from.label",
              kind: "datetime",
              width: "half",
            },
            {
              id: "to",
              label: "views.rateForm.sections.period.fields.to.label",
              kind: "datetime",
              width: "half",
              placeholder: "views.rateForm.sections.period.fields.to.placeholder",
            },
            {
              id: "prio",
              label: "views.rateForm.sections.period.fields.prio.label",
              kind: "number",
              width: "half",
            },
            {
              id: "active",
              label: "views.rateForm.sections.period.fields.active.label",
              kind: "toggle",
              width: "half",
            },
          ],
        },
      ],
      submit: {
        id: "submit",
        label: "views.rateForm.submit.label",
        operation: createTaxRate,
        toast: "views.rateForm.submit.toast",
      },
    },
    zoneForm: {
      kind: "form",
      title: "views.zoneForm.title",
      subtitle: "views.zoneForm.subtitle",
      path: "/commerce/tax/zones/[id]",
      back: "hub",
      sections: [
        {
          id: "zone",
          title: "views.zoneForm.sections.zone.title",
          fields: [
            {
              id: "name",
              label: "views.zoneForm.sections.zone.fields.name.label",
              kind: "text",
              required: true,
              width: "half",
            },
            {
              id: "key",
              label: "views.zoneForm.sections.zone.fields.key.label",
              kind: "readonly",
              width: "half",
            },
            {
              id: "countries",
              label: "views.zoneForm.sections.zone.fields.countries.label",
              kind: "tags",
            },
            {
              id: "regions",
              label: "views.zoneForm.sections.zone.fields.regions.label",
              kind: "tags",
            },
            {
              id: "post",
              label: "views.zoneForm.sections.zone.fields.post.label",
              kind: "tags",
            },
            {
              id: "prio",
              label: "views.zoneForm.sections.zone.fields.prio.label",
              kind: "number",
              width: "half",
            },
            {
              id: "def",
              label: "views.zoneForm.sections.zone.fields.def.label",
              kind: "toggle",
              width: "half",
              help: "views.zoneForm.sections.zone.fields.def.help",
            },
          ],
        },
      ],
      submit: {
        id: "submit",
        label: "views.zoneForm.submit.label",
        operation: updateTaxZone,
        toast: "views.zoneForm.submit.toast",
      },
    },
  },
  dialogs: {
    newClass: {
      kind: "form",
      icon: "tags",
      title: "dialogs.newClass.title",
      callout: {
        tone: "info",
        body: "dialogs.newClass.callout.body",
      },
      fields: [
        {
          id: "name",
          label: "dialogs.newClass.fields.name.label",
          kind: "text",
          required: true,
          width: "half",
        },
        {
          id: "key",
          label: "dialogs.newClass.fields.key.label",
          kind: "text",
          required: true,
          ltr: true,
          width: "half",
          help: "dialogs.newClass.fields.key.help",
        },
        {
          id: "kind",
          label: "dialogs.newClass.fields.kind.label",
          kind: "select",
          width: "half",
          help: "dialogs.newClass.fields.kind.help",
        },
        {
          id: "order",
          label: "dialogs.newClass.fields.order.label",
          kind: "number",
          width: "half",
        },
        {
          id: "def",
          label: "dialogs.newClass.fields.def.label",
          kind: "toggle",
          help: "dialogs.newClass.fields.def.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.newClass.confirm.label",
        operation: createTaxClass,
      },
      toast: "dialogs.newClass.toast",
    },
    class: {
      kind: "form",
      icon: "edit",
      title: "dialogs.class.title",
      fields: [
        {
          id: "key",
          label: "dialogs.class.fields.key.label",
          kind: "readonly",
          width: "half",
        },
        {
          id: "name",
          label: "dialogs.class.fields.name.label",
          kind: "text",
          required: true,
          width: "half",
        },
        {
          id: "kind",
          label: "dialogs.class.fields.kind.label",
          kind: "select",
          width: "half",
        },
        {
          id: "order",
          label: "dialogs.class.fields.order.label",
          kind: "number",
          width: "half",
        },
        {
          id: "def",
          label: "dialogs.class.fields.def.label",
          kind: "toggle",
          help: "dialogs.class.fields.def.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.class.confirm.label",
        operation: updateTaxClass,
      },
      toast: "dialogs.class.toast",
    },
    newZone: {
      kind: "form",
      icon: "map",
      title: "dialogs.newZone.title",
      body: "dialogs.newZone.body",
      fields: [
        {
          id: "name",
          label: "dialogs.newZone.fields.name.label",
          kind: "text",
          required: true,
          width: "half",
        },
        {
          id: "key",
          label: "dialogs.newZone.fields.key.label",
          kind: "text",
          required: true,
          ltr: true,
          width: "half",
        },
        {
          id: "countries",
          label: "dialogs.newZone.fields.countries.label",
          kind: "tags",
        },
        {
          id: "prio",
          label: "dialogs.newZone.fields.prio.label",
          kind: "number",
          width: "half",
        },
        {
          id: "def",
          label: "dialogs.newZone.fields.def.label",
          kind: "toggle",
          width: "half",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.newZone.confirm.label",
        operation: createTaxZone,
      },
      toast: "dialogs.newZone.toast",
    },
    endRate: {
      kind: "form",
      icon: "calendar",
      title: "dialogs.endRate.title",
      callout: {
        tone: "warning",
        body: "dialogs.endRate.callout.body",
      },
      fields: [
        {
          id: "to",
          label: "dialogs.endRate.fields.to.label",
          kind: "datetime",
          required: true,
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.endRate.confirm.label",
        operation: updateTaxRate,
      },
      toast: "dialogs.endRate.toast",
    },
    offRate: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.offRate.title",
      body: "dialogs.offRate.body",
      confirm: {
        id: "confirm",
        label: "dialogs.offRate.confirm.label",
        operation: updateTaxRate,
      },
      toast: "dialogs.offRate.toast",
    },
  },
};
