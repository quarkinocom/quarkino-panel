/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  addShippingMethodSlot,
  createGiftPackagingOption,
  createShippingCarrier,
  createShippingMethod,
  createShippingRate,
  createShippingZone,
  deleteGiftPackagingOption,
  deleteShippingCarrier,
  deleteShippingMethod,
  deleteShippingMethodWindow,
  deleteShippingRate,
  deleteShippingSlot,
  deleteShippingZone,
  getGiftPackagingOption,
  getShippingCarrier,
  getShippingDescriptors,
  getShippingMethod,
  getShippingMethodAvailability,
  getShippingMethodWindow,
  getShippingRate,
  getShippingZone,
  listGiftPackagingOptions,
  listOrderDeliveries,
  listShippingCarriers,
  listShippingMethodSlots,
  listShippingMethods,
  listShippingRates,
  listShippingZones,
  setShippingMethodWindow,
  updateGiftPackagingOption,
  updateShippingCarrier,
  updateShippingMethod,
  updateShippingRate,
  updateShippingSlot,
  updateShippingZone,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "shipping",
  nav: "commerce.shipping",
  title: "title",
  operations: [
    addShippingMethodSlot,
    createGiftPackagingOption,
    createShippingCarrier,
    createShippingMethod,
    createShippingRate,
    createShippingZone,
    deleteGiftPackagingOption,
    deleteShippingCarrier,
    deleteShippingMethod,
    deleteShippingMethodWindow,
    deleteShippingRate,
    deleteShippingSlot,
    deleteShippingZone,
    getGiftPackagingOption,
    getShippingCarrier,
    getShippingDescriptors,
    getShippingMethod,
    getShippingMethodAvailability,
    getShippingMethodWindow,
    getShippingRate,
    getShippingZone,
    listGiftPackagingOptions,
    listOrderDeliveries,
    listShippingCarriers,
    listShippingMethodSlots,
    listShippingMethods,
    listShippingRates,
    listShippingZones,
    setShippingMethodWindow,
    updateGiftPackagingOption,
    updateShippingCarrier,
    updateShippingMethod,
    updateShippingRate,
    updateShippingSlot,
    updateShippingZone,
  ],
  views: {
    hub: {
      kind: "custom",
      title: "views.hub.title",
      subtitle: "views.hub.subtitle",
      path: "/commerce/shipping",
      actions: [
        {
          id: "new-method",
          label: "views.hub.actions.new-method.label",
          icon: "plus",
          primary: true,
          operation: createShippingMethod,
          to: "view:methodForm",
        },
      ],
    },
    giftForm: {
      kind: "form",
      title: "views.giftForm.title",
      subtitle: "views.giftForm.subtitle",
      path: "/commerce/shipping/gift-packaging/new",
      back: "hub",
      editPath: "/commerce/shipping/gift-packaging/[id]/edit",
      sections: [
        {
          id: "wrapping",
          title: "views.giftForm.sections.wrapping.title",
          fields: [
            {
              id: "name",
              label: "views.giftForm.sections.wrapping.fields.name.label",
              kind: "text",
              required: true,
              width: "half",
              help: "views.giftForm.sections.wrapping.fields.name.help",
            },
            {
              id: "key",
              label: "views.giftForm.sections.wrapping.fields.key.label",
              kind: "text",
              required: true,
              ltr: true,
              width: "half",
              help: "views.giftForm.sections.wrapping.fields.key.help",
            },
            {
              id: "nameKey",
              label: "views.giftForm.sections.wrapping.fields.nameKey.label",
              kind: "text",
              ltr: true,
              help: "views.giftForm.sections.wrapping.fields.nameKey.help",
            },
            {
              id: "pic",
              label: "views.giftForm.sections.wrapping.fields.pic.label",
              kind: "select",
              placeholder: "views.giftForm.sections.wrapping.fields.pic.placeholder",
            },
            {
              id: "pos",
              label: "views.giftForm.sections.wrapping.fields.pos.label",
              kind: "number",
              width: "half",
            },
            {
              id: "on",
              label: "views.giftForm.sections.wrapping.fields.on.label",
              kind: "toggle",
              width: "half",
            },
          ],
        },
        {
          id: "price-per-currency",
          title: "views.giftForm.sections.price-per-currency.title",
          description: "views.giftForm.sections.price-per-currency.description",
          fields: [
            {
              id: "prices",
              label: "views.giftForm.sections.price-per-currency.fields.prices.label",
              kind: "repeater",
              columns: [
                {
                  id: "currency",
                  label:
                    "views.giftForm.sections.price-per-currency.fields.prices.columns.currency.label",
                },
                {
                  id: "price",
                  label:
                    "views.giftForm.sections.price-per-currency.fields.prices.columns.price.label",
                },
              ],
              add: "views.giftForm.sections.price-per-currency.fields.prices.add",
            },
          ],
        },
      ],
      side: [
        {
          id: "callout",
          type: "callout",
          tone: "info",
          body: "views.giftForm.side.callout.body",
        },
      ],
      submit: {
        id: "submit",
        label: "views.giftForm.submit.label",
        operation: createGiftPackagingOption,
        toast: "views.giftForm.submit.toast",
      },
    },
    method: {
      kind: "detail",
      title: "views.method.title",
      path: "/commerce/shipping/methods/[id]",
      back: "hub",
      actions: [
        {
          id: "edit",
          label: "views.method.actions.edit.label",
          icon: "edit",
          primary: true,
          operation: updateShippingMethod,
          to: "view:methodForm",
        },
      ],
      more: [
        {
          id: "switch-on",
          label: "views.method.more.switch-on.label",
          icon: "play",
          operation: updateShippingMethod,
          toast: "views.method.more.switch-on.toast",
        },
        {
          id: "refresh",
          label: "views.method.more.refresh.label",
          icon: "refresh",
          operation: getShippingMethod,
        },
        {
          id: "switch-off",
          label: "views.method.more.switch-off.label",
          icon: "pause",
          operation: updateShippingMethod,
          to: "dialog:disableMethod",
        },
        {
          id: "delete-method-2",
          label: "views.method.more.delete-method-2.label",
          icon: "trash",
          tone: "danger",
          operation: deleteShippingMethod,
          to: "dialog:deleteUnused",
        },
      ],
      tabs: [
        {
          id: "overview",
          label: "views.method.tabs.overview.label",
          main: [
            {
              id: "settings",
              type: "fields",
              title: "views.method.tabs.overview.main.settings.title",
              rows: [
                {
                  id: "key",
                  label: "views.method.tabs.overview.main.settings.rows.key.label",
                  kind: "code",
                },
                {
                  id: "kind",
                  label: "views.method.tabs.overview.main.settings.rows.kind.label",
                  kind: "chip",
                },
                {
                  id: "needs-an-address",
                  label: "views.method.tabs.overview.main.settings.rows.needs-an-address.label",
                  kind: "bool",
                },
                {
                  id: "needs-a-slot",
                  label: "views.method.tabs.overview.main.settings.rows.needs-a-slot.label",
                  kind: "bool",
                },
                {
                  id: "makes-a-parcel",
                  label: "views.method.tabs.overview.main.settings.rows.makes-a-parcel.label",
                  kind: "bool",
                },
                {
                  id: "charges-a-fee",
                  label: "views.method.tabs.overview.main.settings.rows.charges-a-fee.label",
                  kind: "bool",
                },
                {
                  id: "tax-class-of-the-fee",
                  label: "views.method.tabs.overview.main.settings.rows.tax-class-of-the-fee.label",
                  kind: "text",
                },
                {
                  id: "checkout-form",
                  label: "views.method.tabs.overview.main.settings.rows.checkout-form.label",
                  kind: "text",
                },
                {
                  id: "most-offers",
                  label: "views.method.tabs.overview.main.settings.rows.most-offers.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "rules",
              type: "list",
              title: "views.method.tabs.overview.main.rules.title",
              note: "views.method.tabs.overview.main.rules.note",
              items: [],
            },
          ],
          side: [
            {
              id: "what-hangs-on-this-method",
              type: "fields",
              title: "views.method.tabs.overview.side.what-hangs-on-this-method.title",
              note: "views.method.tabs.overview.side.what-hangs-on-this-method.note",
              rows: [
                {
                  id: "rates",
                  label:
                    "views.method.tabs.overview.side.what-hangs-on-this-method.rows.rates.label",
                  kind: "text",
                },
                {
                  id: "slots",
                  label:
                    "views.method.tabs.overview.side.what-hangs-on-this-method.rows.slots.label",
                  kind: "text",
                },
                {
                  id: "deliveries-to-come",
                  label:
                    "views.method.tabs.overview.side.what-hangs-on-this-method.rows.deliveries-to-come.label",
                  kind: "chip",
                },
              ],
            },
            {
              id: "the-order-of-rules-matters",
              type: "callout",
              title: "views.method.tabs.overview.side.the-order-of-rules-matters.title",
              tone: "warning",
              body: "views.method.tabs.overview.side.the-order-of-rules-matters.body",
            },
          ],
        },
        {
          id: "rates",
          label: "views.method.tabs.rates.label",
          main: [
            {
              id: "fee-in-each-zone",
              type: "table",
              title: "views.method.tabs.rates.main.fee-in-each-zone.title",
              actions: [
                {
                  id: "rate-for-another-zone",
                  label:
                    "views.method.tabs.rates.main.fee-in-each-zone.actions.rate-for-another-zone.label",
                  icon: "plus",
                  operation: createShippingRate,
                  to: "dialog:newRate",
                },
              ],
              columns: [
                {
                  id: "z",
                  label: "views.method.tabs.rates.main.fee-in-each-zone.columns.z.label",
                  kind: "title",
                },
                {
                  id: "a",
                  label: "views.method.tabs.rates.main.fee-in-each-zone.columns.a.label",
                  kind: "money",
                },
                {
                  id: "q",
                  label: "views.method.tabs.rates.main.fee-in-each-zone.columns.q.label",
                  kind: "chip",
                },
              ],
              rowActions: [
                {
                  id: "change-fee",
                  label:
                    "views.method.tabs.rates.main.fee-in-each-zone.rowActions.change-fee.label",
                  icon: "edit",
                  operation: updateShippingRate,
                  to: "dialog:rate",
                },
                {
                  id: "delete-rate",
                  label:
                    "views.method.tabs.rates.main.fee-in-each-zone.rowActions.delete-rate.label",
                  icon: "trash",
                  tone: "danger",
                  operation: deleteShippingRate,
                  to: "dialog:deleteRate",
                },
              ],
              foot: "rate-for-another-zone",
            },
          ],
        },
        {
          id: "calendar-and-slots",
          label: "views.method.tabs.calendar-and-slots.label",
          main: [
            {
              id: "bookable-days",
              type: "fields",
              title: "views.method.tabs.calendar-and-slots.main.bookable-days.title",
              note: "views.method.tabs.calendar-and-slots.main.bookable-days.note",
              actions: [
                {
                  id: "refresh",
                  label:
                    "views.method.tabs.calendar-and-slots.main.bookable-days.actions.refresh.label",
                  icon: "refresh",
                  operation: getShippingMethodWindow,
                },
                {
                  id: "edit-days",
                  label:
                    "views.method.tabs.calendar-and-slots.main.bookable-days.actions.edit-days.label",
                  icon: "edit",
                  operation: setShippingMethodWindow,
                  to: "dialog:window",
                },
              ],
              rows: [
                {
                  id: "notice",
                  label:
                    "views.method.tabs.calendar-and-slots.main.bookable-days.rows.notice.label",
                  kind: "text",
                },
                {
                  id: "up-to",
                  label: "views.method.tabs.calendar-and-slots.main.bookable-days.rows.up-to.label",
                  kind: "text",
                },
                {
                  id: "closed-on",
                  label:
                    "views.method.tabs.calendar-and-slots.main.bookable-days.rows.closed-on.label",
                  kind: "text",
                },
                {
                  id: "cut-off",
                  label:
                    "views.method.tabs.calendar-and-slots.main.bookable-days.rows.cut-off.label",
                  kind: "code",
                },
                {
                  id: "time-zone",
                  label:
                    "views.method.tabs.calendar-and-slots.main.bookable-days.rows.time-zone.label",
                  kind: "code",
                },
                {
                  id: "holidays",
                  label:
                    "views.method.tabs.calendar-and-slots.main.bookable-days.rows.holidays.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "slots",
              type: "table",
              title: "views.method.tabs.calendar-and-slots.main.slots.title",
              actions: [
                {
                  id: "new-slot",
                  label: "views.method.tabs.calendar-and-slots.main.slots.actions.new-slot.label",
                  icon: "plus",
                  operation: addShippingMethodSlot,
                  to: "dialog:newSlot",
                },
                {
                  id: "refresh",
                  label: "views.method.tabs.calendar-and-slots.main.slots.actions.refresh.label",
                  icon: "refresh",
                  operation: listShippingMethodSlots,
                },
              ],
              columns: [
                {
                  id: "l",
                  label: "views.method.tabs.calendar-and-slots.main.slots.columns.l.label",
                  kind: "title",
                },
                {
                  id: "h",
                  label: "views.method.tabs.calendar-and-slots.main.slots.columns.h.label",
                  kind: "code",
                },
                {
                  id: "d",
                  label: "views.method.tabs.calendar-and-slots.main.slots.columns.d.label",
                  kind: "text",
                },
                {
                  id: "c",
                  label: "views.method.tabs.calendar-and-slots.main.slots.columns.c.label",
                  kind: "num",
                },
                {
                  id: "e",
                  label: "views.method.tabs.calendar-and-slots.main.slots.columns.e.label",
                  kind: "toggle",
                },
              ],
              rowActions: [
                {
                  id: "edit-slot",
                  label:
                    "views.method.tabs.calendar-and-slots.main.slots.rowActions.edit-slot.label",
                  icon: "edit",
                  operation: updateShippingSlot,
                  to: "dialog:slot",
                },
                {
                  id: "slot-off",
                  label:
                    "views.method.tabs.calendar-and-slots.main.slots.rowActions.slot-off.label",
                  icon: "pause",
                  operation: updateShippingSlot,
                  toast:
                    "views.method.tabs.calendar-and-slots.main.slots.rowActions.slot-off.toast",
                },
                {
                  id: "delete-2",
                  label:
                    "views.method.tabs.calendar-and-slots.main.slots.rowActions.delete-2.label",
                  icon: "trash",
                  tone: "danger",
                  operation: deleteShippingSlot,
                  to: "dialog:deleteSlotFree",
                },
              ],
              foot: "new-slot",
            },
          ],
          side: [
            {
              id: "callout",
              type: "callout",
              tone: "info",
              body: "views.method.tabs.calendar-and-slots.side.callout.body",
            },
            {
              id: "danger-zone",
              type: "list",
              title: "views.method.tabs.calendar-and-slots.side.danger-zone.title",
              items: [
                {
                  id: "remove-the-calendar",
                  label:
                    "views.method.tabs.calendar-and-slots.side.danger-zone.items.remove-the-calendar.label",
                  description:
                    "views.method.tabs.calendar-and-slots.side.danger-zone.items.remove-the-calendar.description",
                  icon: "trash",
                  action: {
                    id: "",
                    label:
                      "views.method.tabs.calendar-and-slots.side.danger-zone.items.remove-the-calendar.action.label",
                    to: "dialog:deleteWindow",
                  },
                },
              ],
            },
          ],
        },
        {
          id: "next-days",
          label: "views.method.tabs.next-days.label",
          main: [
            {
              id: "all-deliveries-to-come",
              type: "fields",
              title: "views.method.tabs.next-days.main.all-deliveries-to-come.title",
              rows: [
                {
                  id: "with-this-method",
                  label:
                    "views.method.tabs.next-days.main.all-deliveries-to-come.rows.with-this-method.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "callout",
              type: "callout",
              tone: "info",
              body: "views.method.tabs.next-days.main.callout.body",
            },
            {
              id: "seats-left-per-slot",
              type: "custom",
              design: "matrix",
              title: "views.method.tabs.next-days.main.seats-left-per-slot.title",
              note: "views.method.tabs.next-days.main.seats-left-per-slot.note",
              actions: [
                {
                  id: "refresh",
                  label:
                    "views.method.tabs.next-days.main.seats-left-per-slot.actions.refresh.label",
                  icon: "refresh",
                  operation: getShippingMethodAvailability,
                },
              ],
            },
          ],
        },
      ],
    },
    methodForm: {
      kind: "form",
      title: "views.methodForm.title",
      subtitle: "views.methodForm.subtitle",
      path: "/commerce/shipping/methods/new",
      back: "hub",
      editPath: "/commerce/shipping/methods/[id]/edit",
      sections: [
        {
          id: "basics",
          title: "views.methodForm.sections.basics.title",
          fields: [
            {
              id: "title",
              label: "views.methodForm.sections.basics.fields.title.label",
              kind: "text",
              required: true,
              width: "half",
            },
            {
              id: "key",
              label: "views.methodForm.sections.basics.fields.key.label",
              kind: "text",
              required: true,
              ltr: true,
              width: "half",
              help: "views.methodForm.sections.basics.fields.key.help",
            },
            {
              id: "courier",
              label: "views.methodForm.sections.basics.fields.courier.label",
              kind: "text",
              width: "half",
            },
            {
              id: "kind",
              label: "views.methodForm.sections.basics.fields.kind.label",
              kind: "radio",
              options: [
                {
                  id: "home-delivery",
                  label: "views.methodForm.sections.basics.fields.kind.options.home-delivery.label",
                },
                {
                  id: "pickup",
                  label: "views.methodForm.sections.basics.fields.kind.options.pickup.label",
                },
                {
                  id: "digital",
                  label: "views.methodForm.sections.basics.fields.kind.options.digital.label",
                },
              ],
            },
            {
              id: "desc",
              label: "views.methodForm.sections.basics.fields.desc.label",
              kind: "textarea",
              help: "views.methodForm.sections.basics.fields.desc.help",
            },
          ],
        },
        {
          id: "what-it-needs",
          title: "views.methodForm.sections.what-it-needs.title",
          fields: [
            {
              id: "addr",
              label: "views.methodForm.sections.what-it-needs.fields.addr.label",
              kind: "toggle",
              width: "half",
            },
            {
              id: "pickup",
              label: "views.methodForm.sections.what-it-needs.fields.pickup.label",
              kind: "toggle",
              width: "half",
            },
            {
              id: "slot",
              label: "views.methodForm.sections.what-it-needs.fields.slot.label",
              kind: "toggle",
              width: "half",
              help: "views.methodForm.sections.what-it-needs.fields.slot.help",
            },
            {
              id: "ship",
              label: "views.methodForm.sections.what-it-needs.fields.ship.label",
              kind: "toggle",
              width: "half",
            },
            {
              id: "charge",
              label: "views.methodForm.sections.what-it-needs.fields.charge.label",
              kind: "toggle",
              width: "half",
            },
          ],
        },
        {
          id: "pricing-and-gate-rules",
          title: "views.methodForm.sections.pricing-and-gate-rules.title",
          description: "views.methodForm.sections.pricing-and-gate-rules.description",
          fields: [
            {
              id: "rules",
              label: "views.methodForm.sections.pricing-and-gate-rules.fields.rules.label",
              kind: "repeater",
              help: "views.methodForm.sections.pricing-and-gate-rules.fields.rules.help",
            },
          ],
        },
        {
          id: "more",
          title: "views.methodForm.sections.more.title",
          fields: [
            {
              id: "tax",
              label: "views.methodForm.sections.more.fields.tax.label",
              kind: "select",
              width: "half",
              help: "views.methodForm.sections.more.fields.tax.help",
            },
            {
              id: "form",
              label: "views.methodForm.sections.more.fields.form.label",
              kind: "select",
              width: "half",
            },
            {
              id: "pic",
              label: "views.methodForm.sections.more.fields.pic.label",
              kind: "select",
            },
            {
              id: "max",
              label: "views.methodForm.sections.more.fields.max.label",
              kind: "number",
              width: "half",
              help: "views.methodForm.sections.more.fields.max.help",
              placeholder: "views.methodForm.sections.more.fields.max.placeholder",
            },
            {
              id: "order",
              label: "views.methodForm.sections.more.fields.order.label",
              kind: "number",
              width: "half",
            },
            {
              id: "on",
              label: "views.methodForm.sections.more.fields.on.label",
              kind: "toggle",
              help: "views.methodForm.sections.more.fields.on.help",
            },
          ],
        },
      ],
      side: [
        {
          id: "rule-types",
          type: "callout",
          title: "views.methodForm.side.rule-types.title",
          tone: "info",
          body: "views.methodForm.side.rule-types.body",
        },
      ],
      submit: {
        id: "submit",
        label: "views.methodForm.submit.label",
        operation: createShippingMethod,
        toast: "views.methodForm.submit.toast",
      },
    },
    zoneForm: {
      kind: "form",
      title: "views.zoneForm.title",
      subtitle: "views.zoneForm.subtitle",
      path: "/commerce/shipping/zones/[id]/edit",
      back: "hub",
      editPath: "/commerce/shipping/zones/[id]/edit",
      sections: [
        {
          id: "name-and-order",
          title: "views.zoneForm.sections.name-and-order.title",
          fields: [
            {
              id: "name",
              label: "views.zoneForm.sections.name-and-order.fields.name.label",
              kind: "text",
              required: true,
              width: "half",
            },
            {
              id: "key",
              label: "views.zoneForm.sections.name-and-order.fields.key.label",
              kind: "readonly",
              width: "half",
            },
            {
              id: "order",
              label: "views.zoneForm.sections.name-and-order.fields.order.label",
              kind: "number",
              width: "half",
              help: "views.zoneForm.sections.name-and-order.fields.order.help",
            },
          ],
        },
        {
          id: "places",
          title: "views.zoneForm.sections.places.title",
          description: "views.zoneForm.sections.places.description",
          fields: [
            {
              id: "countries",
              label: "views.zoneForm.sections.places.fields.countries.label",
              kind: "multiselect",
            },
            {
              id: "regions",
              label: "views.zoneForm.sections.places.fields.regions.label",
              kind: "tags",
            },
            {
              id: "post",
              label: "views.zoneForm.sections.places.fields.post.label",
              kind: "tags",
              help: "views.zoneForm.sections.places.fields.post.help",
            },
            {
              id: "union",
              label: "views.zoneForm.sections.places.fields.union.label",
              kind: "toggle",
            },
          ],
        },
      ],
      side: [
        {
          id: "this-zone",
          type: "fields",
          title: "views.zoneForm.side.this-zone.title",
          rows: [
            {
              id: "status",
              label: "views.zoneForm.side.this-zone.rows.status.label",
              kind: "chip",
            },
          ],
        },
        {
          id: "this-zone-s-rate-comes-first",
          type: "callout",
          title: "views.zoneForm.side.this-zone-s-rate-comes-first.title",
          tone: "info",
          body: "views.zoneForm.side.this-zone-s-rate-comes-first.body",
        },
      ],
      submit: {
        id: "submit",
        label: "views.zoneForm.submit.label",
        operation: updateShippingZone,
        toast: "views.zoneForm.submit.toast",
      },
    },
    carrier: {
      kind: "detail",
      title: "views.carrier.title",
      path: "/commerce/shipping/carriers/[id]",
      back: "hub",
      actions: [
        {
          id: "replace-secrets",
          label: "views.carrier.actions.replace-secrets.label",
          icon: "key",
          operation: updateShippingCarrier,
          to: "dialog:secrets",
        },
        {
          id: "edit",
          label: "views.carrier.actions.edit.label",
          icon: "edit",
          primary: true,
          operation: updateShippingCarrier,
          to: "view:carrierForm",
        },
      ],
      more: [
        {
          id: "delete-carrier",
          label: "views.carrier.more.delete-carrier.label",
          icon: "trash",
          tone: "danger",
          operation: deleteShippingCarrier,
          to: "dialog:deleteCarrier",
        },
      ],
      tabs: [
        {
          id: "overview",
          label: "views.carrier.tabs.overview.label",
          main: [
            {
              id: "account",
              type: "fields",
              title: "views.carrier.tabs.overview.main.account.title",
              rows: [
                {
                  id: "key",
                  label: "views.carrier.tabs.overview.main.account.rows.key.label",
                  kind: "code",
                },
                {
                  id: "connection",
                  label: "views.carrier.tabs.overview.main.account.rows.connection.label",
                  kind: "code",
                },
                {
                  id: "order",
                  label: "views.carrier.tabs.overview.main.account.rows.order.label",
                  kind: "text",
                },
                {
                  id: "on",
                  label: "views.carrier.tabs.overview.main.account.rows.on.label",
                  kind: "bool",
                },
              ],
            },
            {
              id: "settings-in-the-clear",
              type: "fields",
              title: "views.carrier.tabs.overview.main.settings-in-the-clear.title",
              note: "views.carrier.tabs.overview.main.settings-in-the-clear.note",
              rows: [],
            },
            {
              id: "secrets",
              type: "list",
              title: "views.carrier.tabs.overview.main.secrets.title",
              note: "views.carrier.tabs.overview.main.secrets.note",
              items: [],
            },
          ],
          side: [
            {
              id: "changing-the-key",
              type: "callout",
              title: "views.carrier.tabs.overview.side.changing-the-key.title",
              tone: "warning",
              body: "views.carrier.tabs.overview.side.changing-the-key.body",
            },
            {
              id: "callout",
              type: "callout",
              title: "views.carrier.tabs.overview.side.callout.title",
              tone: "info",
              body: "views.carrier.tabs.overview.side.callout.body",
            },
          ],
        },
      ],
    },
    carrierForm: {
      kind: "form",
      title: "views.carrierForm.title",
      path: "/commerce/shipping/carriers/new",
      back: "hub",
      editPath: "/commerce/shipping/carriers/[id]/edit",
      sections: [
        {
          id: "account",
          title: "views.carrierForm.sections.account.title",
          fields: [
            {
              id: "name",
              label: "views.carrierForm.sections.account.fields.name.label",
              kind: "text",
              required: true,
              width: "half",
            },
            {
              id: "key",
              label: "views.carrierForm.sections.account.fields.key.label",
              kind: "text",
              required: true,
              ltr: true,
              width: "half",
            },
            {
              id: "provider",
              label: "views.carrierForm.sections.account.fields.provider.label",
              kind: "select",
              width: "half",
              help: "views.carrierForm.sections.account.fields.provider.help",
            },
            {
              id: "order",
              label: "views.carrierForm.sections.account.fields.order.label",
              kind: "number",
              width: "half",
            },
            {
              id: "on",
              label: "views.carrierForm.sections.account.fields.on.label",
              kind: "toggle",
            },
          ],
        },
        {
          id: "plain-settings",
          title: "views.carrierForm.sections.plain-settings.title",
          description: "views.carrierForm.sections.plain-settings.description",
          fields: [
            {
              id: "settings",
              label: "views.carrierForm.sections.plain-settings.fields.settings.label",
              kind: "keyvalue",
              help: "views.carrierForm.sections.plain-settings.fields.settings.help",
            },
          ],
        },
      ],
      submit: {
        id: "submit",
        label: "views.carrierForm.submit.label",
        operation: createShippingCarrier,
        toast: "views.carrierForm.submit.toast",
      },
    },
  },
  dialogs: {
    disableMethod: {
      kind: "confirm",
      icon: "pause",
      title: "dialogs.disableMethod.title",
      body: "dialogs.disableMethod.body",
      confirm: {
        id: "confirm",
        label: "dialogs.disableMethod.confirm.label",
        operation: updateShippingMethod,
      },
      toast: "dialogs.disableMethod.toast",
    },
    deleteMethod: {
      kind: "confirm",
      icon: "alert",
      title: "dialogs.deleteMethod.title",
      confirm: {
        id: "confirm",
        label: "dialogs.deleteMethod.confirm.label",
        operation: updateShippingMethod,
      },
      toast: "dialogs.deleteMethod.toast",
    },
    deleteUnused: {
      kind: "confirm",
      tone: "danger",
      icon: "trash",
      title: "dialogs.deleteUnused.title",
      body: "dialogs.deleteUnused.body",
      callout: {
        tone: "danger",
        body: "dialogs.deleteUnused.callout.body",
      },
      typed: true,
      confirm: {
        id: "confirm",
        label: "dialogs.deleteUnused.confirm.label",
        operation: deleteShippingMethod,
      },
      toast: "dialogs.deleteUnused.toast",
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
          help: "dialogs.newZone.fields.name.help",
        },
        {
          id: "key",
          label: "dialogs.newZone.fields.key.label",
          kind: "text",
          ltr: true,
          width: "half",
          help: "dialogs.newZone.fields.key.help",
          placeholder: "dialogs.newZone.fields.key.placeholder",
        },
        {
          id: "countries",
          label: "dialogs.newZone.fields.countries.label",
          kind: "multiselect",
          help: "dialogs.newZone.fields.countries.help",
        },
        {
          id: "post",
          label: "dialogs.newZone.fields.post.label",
          kind: "tags",
          help: "dialogs.newZone.fields.post.help",
        },
        {
          id: "order",
          label: "dialogs.newZone.fields.order.label",
          kind: "number",
          width: "half",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.newZone.confirm.label",
        operation: createShippingZone,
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
        operation: deleteShippingZone,
      },
      toast: "dialogs.deleteZone.toast",
    },
    newRate: {
      kind: "form",
      icon: "coins",
      title: "dialogs.newRate.title",
      fields: [
        {
          id: "method",
          label: "dialogs.newRate.fields.method.label",
          kind: "select",
          required: true,
          width: "half",
        },
        {
          id: "zone",
          label: "dialogs.newRate.fields.zone.label",
          kind: "select",
          required: true,
          width: "half",
        },
        {
          id: "amount",
          label: "dialogs.newRate.fields.amount.label",
          kind: "money",
          required: true,
          width: "half",
          help: "dialogs.newRate.fields.amount.help",
        },
        {
          id: "cur",
          label: "dialogs.newRate.fields.cur.label",
          kind: "select",
          width: "half",
          help: "dialogs.newRate.fields.cur.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.newRate.confirm.label",
        operation: createShippingRate,
      },
      toast: "dialogs.newRate.toast",
    },
    rate: {
      kind: "form",
      icon: "coins",
      title: "dialogs.rate.title",
      body: "dialogs.rate.body",
      fields: [
        {
          id: "amount",
          label: "dialogs.rate.fields.amount.label",
          kind: "money",
          required: true,
          width: "half",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.rate.confirm.label",
        operation: updateShippingRate,
      },
      toast: "dialogs.rate.toast",
    },
    deleteRate: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.deleteRate.title",
      body: "dialogs.deleteRate.body",
      confirm: {
        id: "confirm",
        label: "dialogs.deleteRate.confirm.label",
        operation: deleteShippingRate,
      },
      toast: "dialogs.deleteRate.toast",
    },
    window: {
      kind: "form",
      icon: "calendar",
      title: "dialogs.window.title",
      callout: {
        tone: "warning",
        body: "dialogs.window.callout.body",
      },
      fields: [
        {
          id: "lead",
          label: "dialogs.window.fields.lead.label",
          kind: "number",
          width: "half",
        },
        {
          id: "adv",
          label: "dialogs.window.fields.adv.label",
          kind: "number",
          width: "half",
          help: "dialogs.window.fields.adv.help",
        },
        {
          id: "closed",
          label: "dialogs.window.fields.closed.label",
          kind: "checks",
          options: [
            {
              id: "saturday",
              label: "dialogs.window.fields.closed.options.saturday.label",
            },
            {
              id: "sunday",
              label: "dialogs.window.fields.closed.options.sunday.label",
            },
            {
              id: "monday",
              label: "dialogs.window.fields.closed.options.monday.label",
            },
            {
              id: "tuesday",
              label: "dialogs.window.fields.closed.options.tuesday.label",
            },
            {
              id: "wednesday",
              label: "dialogs.window.fields.closed.options.wednesday.label",
            },
            {
              id: "thursday",
              label: "dialogs.window.fields.closed.options.thursday.label",
            },
            {
              id: "friday",
              label: "dialogs.window.fields.closed.options.friday.label",
            },
          ],
        },
        {
          id: "hol",
          label: "dialogs.window.fields.hol.label",
          kind: "tags",
          help: "dialogs.window.fields.hol.help",
        },
        {
          id: "cut",
          label: "dialogs.window.fields.cut.label",
          kind: "text",
          ltr: true,
          width: "half",
        },
        {
          id: "tz",
          label: "dialogs.window.fields.tz.label",
          kind: "text",
          ltr: true,
          width: "half",
          help: "dialogs.window.fields.tz.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.window.confirm.label",
        operation: setShippingMethodWindow,
      },
      toast: "dialogs.window.toast",
    },
    deleteWindow: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.deleteWindow.title",
      body: "dialogs.deleteWindow.body",
      confirm: {
        id: "confirm",
        label: "dialogs.deleteWindow.confirm.label",
        operation: deleteShippingMethodWindow,
      },
      toast: "dialogs.deleteWindow.toast",
    },
    newSlot: {
      kind: "form",
      icon: "clock",
      title: "dialogs.newSlot.title",
      body: "dialogs.newSlot.body",
      fields: [
        {
          id: "label",
          label: "dialogs.newSlot.fields.label.label",
          kind: "text",
          width: "half",
        },
        {
          id: "cap",
          label: "dialogs.newSlot.fields.cap.label",
          kind: "number",
          required: true,
          width: "half",
        },
        {
          id: "from",
          label: "dialogs.newSlot.fields.from.label",
          kind: "text",
          required: true,
          ltr: true,
          width: "half",
        },
        {
          id: "to",
          label: "dialogs.newSlot.fields.to.label",
          kind: "text",
          required: true,
          ltr: true,
          width: "half",
          help: "dialogs.newSlot.fields.to.help",
        },
        {
          id: "days",
          label: "dialogs.newSlot.fields.days.label",
          kind: "checks",
          help: "dialogs.newSlot.fields.days.help",
          options: [
            {
              id: "saturday",
              label: "dialogs.newSlot.fields.days.options.saturday.label",
            },
            {
              id: "sunday",
              label: "dialogs.newSlot.fields.days.options.sunday.label",
            },
            {
              id: "monday",
              label: "dialogs.newSlot.fields.days.options.monday.label",
            },
            {
              id: "tuesday",
              label: "dialogs.newSlot.fields.days.options.tuesday.label",
            },
            {
              id: "wednesday",
              label: "dialogs.newSlot.fields.days.options.wednesday.label",
            },
            {
              id: "thursday",
              label: "dialogs.newSlot.fields.days.options.thursday.label",
            },
            {
              id: "friday",
              label: "dialogs.newSlot.fields.days.options.friday.label",
            },
          ],
        },
        {
          id: "on",
          label: "dialogs.newSlot.fields.on.label",
          kind: "toggle",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.newSlot.confirm.label",
        operation: addShippingMethodSlot,
      },
      toast: "dialogs.newSlot.toast",
    },
    slot: {
      kind: "form",
      icon: "clock",
      title: "dialogs.slot.title",
      callout: {
        tone: "warning",
        body: "dialogs.slot.callout.body",
      },
      fields: [
        {
          id: "cap",
          label: "dialogs.slot.fields.cap.label",
          kind: "number",
          required: true,
          width: "half",
        },
        {
          id: "label",
          label: "dialogs.slot.fields.label.label",
          kind: "text",
          width: "half",
        },
        {
          id: "from",
          label: "dialogs.slot.fields.from.label",
          kind: "text",
          ltr: true,
          width: "half",
        },
        {
          id: "to",
          label: "dialogs.slot.fields.to.label",
          kind: "text",
          ltr: true,
          width: "half",
          help: "dialogs.slot.fields.to.help",
        },
        {
          id: "days",
          label: "dialogs.slot.fields.days.label",
          kind: "checks",
          help: "dialogs.slot.fields.days.help",
          options: [
            {
              id: "saturday",
              label: "dialogs.slot.fields.days.options.saturday.label",
            },
            {
              id: "sunday",
              label: "dialogs.slot.fields.days.options.sunday.label",
            },
            {
              id: "monday",
              label: "dialogs.slot.fields.days.options.monday.label",
            },
            {
              id: "tuesday",
              label: "dialogs.slot.fields.days.options.tuesday.label",
            },
            {
              id: "wednesday",
              label: "dialogs.slot.fields.days.options.wednesday.label",
            },
            {
              id: "thursday",
              label: "dialogs.slot.fields.days.options.thursday.label",
            },
            {
              id: "friday",
              label: "dialogs.slot.fields.days.options.friday.label",
            },
          ],
        },
        {
          id: "on",
          label: "dialogs.slot.fields.on.label",
          kind: "toggle",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.slot.confirm.label",
        operation: updateShippingSlot,
      },
      toast: "dialogs.slot.toast",
    },
    deleteSlot: {
      kind: "confirm",
      icon: "alert",
      title: "dialogs.deleteSlot.title",
      confirm: {
        id: "confirm",
        label: "dialogs.deleteSlot.confirm.label",
        operation: updateShippingSlot,
      },
      toast: "dialogs.deleteSlot.toast",
    },
    deleteSlotFree: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.deleteSlotFree.title",
      body: "dialogs.deleteSlotFree.body",
      callout: {
        tone: "info",
        body: "dialogs.deleteSlotFree.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.deleteSlotFree.confirm.label",
        operation: deleteShippingSlot,
      },
      toast: "dialogs.deleteSlotFree.toast",
    },
    giftOff: {
      kind: "confirm",
      icon: "pause",
      title: "dialogs.giftOff.title",
      body: "dialogs.giftOff.body",
      confirm: {
        id: "confirm",
        label: "dialogs.giftOff.confirm.label",
        operation: updateGiftPackagingOption,
      },
      toast: "dialogs.giftOff.toast",
    },
    deleteGift: {
      kind: "confirm",
      tone: "danger",
      icon: "trash",
      title: "dialogs.deleteGift.title",
      body: "dialogs.deleteGift.body",
      callout: {
        tone: "warning",
        body: "dialogs.deleteGift.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.deleteGift.confirm.label",
        operation: deleteGiftPackagingOption,
      },
      toast: "dialogs.deleteGift.toast",
    },
    deleteCarrier: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.deleteCarrier.title",
      body: "dialogs.deleteCarrier.body",
      confirm: {
        id: "confirm",
        label: "dialogs.deleteCarrier.confirm.label",
        operation: deleteShippingCarrier,
      },
      toast: "dialogs.deleteCarrier.toast",
    },
    secrets: {
      kind: "confirm",
      icon: "key",
      title: "dialogs.secrets.title",
      callout: {
        tone: "info",
        body: "dialogs.secrets.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.secrets.confirm.label",
        operation: updateShippingCarrier,
      },
      toast: "dialogs.secrets.toast",
    },
  },
};
