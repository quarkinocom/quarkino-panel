/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  confirmCustomerVatId,
  createTaxClass,
  createTaxRate,
  createTaxZone,
  deleteTaxClass,
  deleteTaxRate,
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
    deleteTaxClass,
    deleteTaxRate,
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
          id: "look-up-a-customer",
          label: "views.hub.actions.look-up-a-customer.label",
          icon: "user",
          operation: getCustomerTaxProfile,
          to: "dialog:lookup",
        },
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
              id: "list",
              type: "list",
              items: [],
            },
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
                  operation: getTaxRate,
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
                  operation: updateTaxRate,
                  to: "dialog:offRate",
                },
                {
                  id: "delete",
                  label: "views.hub.tabs.rates.main.rates.rowActions.delete.label",
                  icon: "trash",
                  tone: "danger",
                  operation: deleteTaxRate,
                  to: "dialog:deleteRate",
                },
              ],
              foot: "new-rate",
            },
          ],
        },
        {
          id: "classes",
          label: "views.hub.tabs.classes.label",
          main: [
            {
              id: "callout",
              type: "callout",
              tone: "info",
              body: "views.hub.tabs.classes.main.callout.body",
            },
            {
              id: "tax-classes",
              type: "table",
              title: "views.hub.tabs.classes.main.tax-classes.title",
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
                  id: "s",
                  label: "views.hub.tabs.classes.main.tax-classes.columns.s.label",
                  kind: "chip",
                },
                {
                  id: "o",
                  label: "views.hub.tabs.classes.main.tax-classes.columns.o.label",
                  kind: "num",
                },
              ],
              card: {
                title: "n",
                chips: ["s"],
                meta: ["o"],
              },
              rowActions: [
                {
                  id: "edit",
                  label: "views.hub.tabs.classes.main.tax-classes.rowActions.edit.label",
                  icon: "edit",
                  operation: updateTaxClass,
                  to: "dialog:class",
                },
                {
                  id: "retire",
                  label: "views.hub.tabs.classes.main.tax-classes.rowActions.retire.label",
                  icon: "archive",
                  operation: updateTaxClass,
                  to: "dialog:retireClass",
                },
                {
                  id: "restore",
                  label: "views.hub.tabs.classes.main.tax-classes.rowActions.restore.label",
                  icon: "undo",
                  operation: updateTaxClass,
                  toast: "views.hub.tabs.classes.main.tax-classes.rowActions.restore.toast",
                },
                {
                  id: "delete",
                  label: "views.hub.tabs.classes.main.tax-classes.rowActions.delete.label",
                  icon: "trash",
                  tone: "danger",
                  operation: deleteTaxClass,
                  to: "dialog:deleteClass",
                },
              ],
              foot: "new-class",
            },
          ],
        },
        {
          id: "zones",
          label: "views.hub.tabs.zones.label",
          main: [
            {
              id: "one-zone-is-the-default",
              type: "callout",
              title: "views.hub.tabs.zones.main.one-zone-is-the-default.title",
              tone: "info",
              body: "views.hub.tabs.zones.main.one-zone-is-the-default.body",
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
                {
                  id: "delete",
                  label: "views.hub.tabs.zones.main.tax-zones.rowActions.delete.label",
                  icon: "trash",
                  tone: "danger",
                  operation: deleteTaxZone,
                  to: "dialog:deleteZone",
                },
              ],
              foot: "new-zone",
            },
          ],
        },
        {
          id: "check",
          label: "views.hub.tabs.check.label",
          main: [
            {
              id: "what-would-be-charged",
              type: "form",
              title: "views.hub.tabs.check.main.what-would-be-charged.title",
              width: "half",
              fields: [
                {
                  id: "country",
                  label: "views.hub.tabs.check.main.what-would-be-charged.fields.country.label",
                  kind: "text",
                  width: "half",
                },
                {
                  id: "region",
                  label: "views.hub.tabs.check.main.what-would-be-charged.fields.region.label",
                  kind: "text",
                  width: "half",
                },
                {
                  id: "post",
                  label: "views.hub.tabs.check.main.what-would-be-charged.fields.post.label",
                  kind: "text",
                  ltr: true,
                  width: "half",
                },
                {
                  id: "class",
                  label: "views.hub.tabs.check.main.what-would-be-charged.fields.class.label",
                  kind: "select",
                  width: "half",
                },
                {
                  id: "type",
                  label: "views.hub.tabs.check.main.what-would-be-charged.fields.type.label",
                  kind: "select",
                  help: "views.hub.tabs.check.main.what-would-be-charged.fields.type.help",
                },
                {
                  id: "kind",
                  label: "views.hub.tabs.check.main.what-would-be-charged.fields.kind.label",
                  kind: "select",
                  width: "half",
                },
                {
                  id: "at",
                  label: "views.hub.tabs.check.main.what-would-be-charged.fields.at.label",
                  kind: "datetime",
                  width: "half",
                },
                {
                  id: "user",
                  label: "views.hub.tabs.check.main.what-would-be-charged.fields.user.label",
                  kind: "select",
                  help: "views.hub.tabs.check.main.what-would-be-charged.fields.user.help",
                },
              ],
              submit: {
                id: "check",
                label: "views.hub.tabs.check.main.what-would-be-charged.submit.label",
                icon: "search",
                operation: resolveTax,
              },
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
          operation: updateTaxRate,
          to: "dialog:offRate",
        },
        {
          id: "delete-rate",
          label: "views.rate.more.delete-rate.label",
          icon: "trash",
          tone: "danger",
          operation: deleteTaxRate,
          to: "dialog:deleteRate",
        },
      ],
      tabs: [
        {
          id: "overview",
          label: "views.rate.tabs.overview.label",
          main: [
            {
              id: "list",
              type: "list",
              items: [],
            },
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
            {
              id: "callout",
              type: "callout",
              tone: "info",
              body: "views.rate.tabs.overview.side.callout.body",
            },
          ],
        },
        {
          id: "periods-of-this-class-and-zone",
          label: "views.rate.tabs.periods-of-this-class-and-zone.label",
          main: [
            {
              id: "periods",
              type: "list",
              title: "views.rate.tabs.periods-of-this-class-and-zone.main.periods.title",
              items: [],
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
      side: [
        {
          id: "leave-no-gap",
          type: "callout",
          title: "views.rateForm.side.leave-no-gap.title",
          tone: "warning",
          body: "views.rateForm.side.leave-no-gap.body",
          action: {
            id: "rate-ending-alert-setting",
            label: "views.rateForm.side.leave-no-gap.action.label",
            icon: "external",
          },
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
      side: [
        {
          id: "callout",
          type: "callout",
          tone: "info",
          body: "views.zoneForm.side.callout.body",
          action: {
            id: "check",
            label: "views.zoneForm.side.callout.action.label",
            icon: "search",
            operation: resolveTax,
          },
        },
      ],
      submit: {
        id: "submit",
        label: "views.zoneForm.submit.label",
        operation: updateTaxZone,
        toast: "views.zoneForm.submit.toast",
      },
    },
    customer: {
      kind: "detail",
      title: "title",
      path: "/commerce/tax/customers/[userId]",
      back: "hub",
      actions: [
        {
          id: "confirm-the-number",
          label: "views.customer.actions.confirm-the-number.label",
          icon: "shieldCheck",
          operation: confirmCustomerVatId,
          to: "dialog:confirmVat",
        },
        {
          id: "edit-tax-details",
          label: "views.customer.actions.edit-tax-details.label",
          icon: "edit",
          primary: true,
          operation: setCustomerTaxProfile,
          to: "dialog:profile",
        },
      ],
      more: [
        {
          id: "check-a-number",
          label: "views.customer.more.check-a-number.label",
          icon: "search",
          operation: validateVatId,
          to: "dialog:validate",
        },
        {
          id: "what-is-this-customer-charged",
          label: "views.customer.more.what-is-this-customer-charged.label",
          icon: "percent",
          operation: resolveTax,
          to: "view:hub",
        },
        {
          id: "user-page",
          label: "views.customer.more.user-page.label",
          icon: "external",
        },
      ],
      tabs: [
        {
          id: "tax-details",
          label: "views.customer.tabs.tax-details.label",
          main: [
            {
              id: "vat-number",
              type: "fields",
              title: "views.customer.tabs.tax-details.main.vat-number.title",
              note: "views.customer.tabs.tax-details.main.vat-number.note",
              actions: [
                {
                  id: "refresh",
                  label: "views.customer.tabs.tax-details.main.vat-number.actions.refresh.label",
                  icon: "refresh",
                  operation: getCustomerTaxProfile,
                },
              ],
              rows: [
                {
                  id: "number",
                  label: "views.customer.tabs.tax-details.main.vat-number.rows.number.label",
                  kind: "code",
                },
                {
                  id: "country-of-the-number",
                  label:
                    "views.customer.tabs.tax-details.main.vat-number.rows.country-of-the-number.label",
                  kind: "code",
                },
                {
                  id: "form-valid",
                  label: "views.customer.tabs.tax-details.main.vat-number.rows.form-valid.label",
                  kind: "bool",
                },
                {
                  id: "confirmed",
                  label: "views.customer.tabs.tax-details.main.vat-number.rows.confirmed.label",
                  kind: "bool",
                },
                {
                  id: "source",
                  label: "views.customer.tabs.tax-details.main.vat-number.rows.source.label",
                  kind: "text",
                },
                {
                  id: "checked-on",
                  label: "views.customer.tabs.tax-details.main.vat-number.rows.checked-on.label",
                  kind: "text",
                },
                {
                  id: "confirmation-note",
                  label:
                    "views.customer.tabs.tax-details.main.vat-number.rows.confirmation-note.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "exemption",
              type: "fields",
              title: "views.customer.tabs.tax-details.main.exemption.title",
              note: "views.customer.tabs.tax-details.main.exemption.note",
              rows: [
                {
                  id: "exempt",
                  label: "views.customer.tabs.tax-details.main.exemption.rows.exempt.label",
                  kind: "bool",
                },
                {
                  id: "certificate-reference",
                  label:
                    "views.customer.tabs.tax-details.main.exemption.rows.certificate-reference.label",
                  kind: "text",
                },
                {
                  id: "valid-until",
                  label: "views.customer.tabs.tax-details.main.exemption.rows.valid-until.label",
                  kind: "text",
                },
                {
                  id: "note",
                  label: "views.customer.tabs.tax-details.main.exemption.rows.note.label",
                  kind: "text",
                },
              ],
            },
          ],
          side: [
            {
              id: "customer",
              type: "fields",
              title: "views.customer.tabs.tax-details.side.customer.title",
              rows: [
                {
                  id: "name",
                  label: "views.customer.tabs.tax-details.side.customer.rows.name.label",
                  kind: "text",
                },
                {
                  id: "email",
                  label: "views.customer.tabs.tax-details.side.customer.rows.email.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "a-manual-confirmation-is-fragile",
              type: "callout",
              title: "views.customer.tabs.tax-details.side.a-manual-confirmation-is-fragile.title",
              tone: "warning",
              body: "views.customer.tabs.tax-details.side.a-manual-confirmation-is-fragile.body",
            },
          ],
        },
      ],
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
          help: "dialogs.class.fields.kind.help",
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
        {
          id: "act",
          label: "dialogs.class.fields.act.label",
          kind: "toggle",
          help: "dialogs.class.fields.act.help",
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
    deleteZone: {
      kind: "confirm",
      tone: "danger",
      icon: "trash",
      title: "dialogs.deleteZone.title",
      body: "dialogs.deleteZone.body",
      confirm: {
        id: "confirm",
        label: "dialogs.deleteZone.confirm.label",
        operation: deleteTaxZone,
      },
      toast: "dialogs.deleteZone.toast",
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
      icon: "pause",
      title: "dialogs.offRate.title",
      body: "dialogs.offRate.body",
      confirm: {
        id: "confirm",
        label: "dialogs.offRate.confirm.label",
        operation: updateTaxRate,
      },
      toast: "dialogs.offRate.toast",
    },
    deleteRate: {
      kind: "confirm",
      tone: "danger",
      icon: "trash",
      title: "dialogs.deleteRate.title",
      body: "dialogs.deleteRate.body",
      callout: {
        tone: "warning",
        body: "dialogs.deleteRate.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.deleteRate.confirm.label",
        operation: deleteTaxRate,
      },
      toast: "dialogs.deleteRate.toast",
    },
    deleteClass: {
      kind: "confirm",
      tone: "danger",
      icon: "trash",
      title: "dialogs.deleteClass.title",
      body: "dialogs.deleteClass.body",
      confirm: {
        id: "confirm",
        label: "dialogs.deleteClass.confirm.label",
        operation: deleteTaxClass,
      },
      toast: "dialogs.deleteClass.toast",
    },
    retireClass: {
      kind: "confirm",
      icon: "archive",
      title: "dialogs.retireClass.title",
      body: "dialogs.retireClass.body",
      confirm: {
        id: "confirm",
        label: "dialogs.retireClass.confirm.label",
        operation: updateTaxClass,
      },
      toast: "dialogs.retireClass.toast",
    },
    profile: {
      kind: "form",
      icon: "idCard",
      title: "dialogs.profile.title",
      fields: [
        {
          id: "biz",
          label: "dialogs.profile.fields.biz.label",
          kind: "toggle",
          help: "dialogs.profile.fields.biz.help",
        },
        {
          id: "bname",
          label: "dialogs.profile.fields.bname.label",
          kind: "text",
        },
        {
          id: "vat",
          label: "dialogs.profile.fields.vat.label",
          kind: "text",
          ltr: true,
          help: "dialogs.profile.fields.vat.help",
          placeholder: "dialogs.profile.fields.vat.placeholder",
        },
        {
          id: "exempt",
          label: "dialogs.profile.fields.exempt.label",
          kind: "toggle",
          help: "dialogs.profile.fields.exempt.help",
        },
        {
          id: "ref",
          label: "dialogs.profile.fields.ref.label",
          kind: "text",
          width: "half",
          help: "dialogs.profile.fields.ref.help",
        },
        {
          id: "until",
          label: "dialogs.profile.fields.until.label",
          kind: "date",
          width: "half",
          help: "dialogs.profile.fields.until.help",
        },
        {
          id: "note",
          label: "dialogs.profile.fields.note.label",
          kind: "textarea",
        },
        {
          id: "reval",
          label: "dialogs.profile.fields.reval.label",
          kind: "toggle",
          help: "dialogs.profile.fields.reval.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.profile.confirm.label",
        operation: setCustomerTaxProfile,
      },
      toast: "dialogs.profile.toast",
    },
    confirmVat: {
      kind: "form",
      icon: "shieldCheck",
      title: "dialogs.confirmVat.title",
      callout: {
        tone: "warning",
        body: "dialogs.confirmVat.callout.body",
      },
      fields: [
        {
          id: "valid",
          label: "dialogs.confirmVat.fields.valid.label",
          kind: "radio",
          options: [
            {
              id: "it-is-valid",
              label: "dialogs.confirmVat.fields.valid.options.it-is-valid.label",
              description: "dialogs.confirmVat.fields.valid.options.it-is-valid.description",
            },
            {
              id: "it-is-not-valid",
              label: "dialogs.confirmVat.fields.valid.options.it-is-not-valid.label",
              description: "dialogs.confirmVat.fields.valid.options.it-is-not-valid.description",
            },
          ],
        },
        {
          id: "note",
          label: "dialogs.confirmVat.fields.note.label",
          kind: "text",
          help: "dialogs.confirmVat.fields.note.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.confirmVat.confirm.label",
        operation: confirmCustomerVatId,
      },
      toast: "dialogs.confirmVat.toast",
    },
    validate: {
      kind: "form",
      icon: "search",
      title: "dialogs.validate.title",
      fields: [
        {
          id: "vat",
          label: "dialogs.validate.fields.vat.label",
          kind: "text",
          required: true,
          ltr: true,
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.validate.confirm.label",
        operation: validateVatId,
      },
    },
    lookup: {
      kind: "form",
      icon: "user",
      title: "dialogs.lookup.title",
      fields: [
        {
          id: "who",
          label: "dialogs.lookup.fields.who.label",
          kind: "select",
          required: true,
          help: "dialogs.lookup.fields.who.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.lookup.confirm.label",
        operation: getCustomerTaxProfile,
      },
    },
    classInUse: {
      kind: "confirm",
      tone: "danger",
      icon: "trash",
      title: "dialogs.classInUse.title",
      confirm: {
        id: "confirm",
        label: "dialogs.classInUse.confirm.label",
      },
    },
  },
};
