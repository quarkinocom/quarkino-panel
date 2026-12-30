/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  abandonStocktake,
  completeStocktake,
  createProductVariant,
  createStockLocation,
  createStockReason,
  deleteStockReason,
  getInventoryItemBySerial,
  getInventoryItemWarranty,
  getStocktake,
  listMovementKinds,
  listProductOptionImages,
  listProductUnitLocations,
  listProductUnitMovements,
  listProductUnits,
  listStock,
  listStockLocations,
  listStockReasons,
  listStocktakeLines,
  listStocktakes,
  openStocktake,
  recordProductUnitMovement,
  recordStocktakeCounts,
  retireProductUnit,
  setProductOptionImages,
  setProductUnitThresholds,
  transferProductUnitStock,
  updateProductUnit,
  updateStockLocation,
  updateStockReason,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "inventory",
  nav: "commerce.inventory",
  title: "title",
  operations: [
    abandonStocktake,
    completeStocktake,
    createProductVariant,
    createStockLocation,
    createStockReason,
    deleteStockReason,
    getInventoryItemBySerial,
    getInventoryItemWarranty,
    getStocktake,
    listMovementKinds,
    listProductOptionImages,
    listProductUnitLocations,
    listProductUnitMovements,
    listProductUnits,
    listStock,
    listStockLocations,
    listStockReasons,
    listStocktakeLines,
    listStocktakes,
    openStocktake,
    recordProductUnitMovement,
    recordStocktakeCounts,
    retireProductUnit,
    setProductOptionImages,
    setProductUnitThresholds,
    transferProductUnitStock,
    updateProductUnit,
    updateStockLocation,
    updateStockReason,
  ],
  views: {
    stock: {
      kind: "list",
      title: "views.stock.title",
      path: "/commerce/inventory",
      actions: [
        {
          id: "find-by-serial",
          label: "views.stock.actions.find-by-serial.label",
          icon: "search",
          operation: getInventoryItemBySerial,
          to: "dialog:serial",
        },
        {
          id: "stocktakes",
          label: "views.stock.actions.stocktakes.label",
          icon: "clipboard",
          operation: listStocktakes,
          to: "view:stocktakes",
        },
        {
          id: "movement-reasons",
          label: "views.stock.actions.movement-reasons.label",
          icon: "tags",
          operation: listStockReasons,
          to: "view:reasons",
        },
        {
          id: "new-stocktake",
          label: "views.stock.actions.new-stocktake.label",
          icon: "plus",
          primary: true,
          operation: openStocktake,
          to: "dialog:openStocktake",
        },
      ],
      search: "views.stock.search",
      filters: [
        {
          id: "stock",
          label: "views.stock.filters.stock.label",
        },
        {
          id: "location",
          label: "views.stock.filters.location.label",
        },
        {
          id: "retired",
          label: "views.stock.filters.retired.label",
        },
      ],
      columns: [
        {
          id: "p",
          label: "views.stock.columns.p.label",
          kind: "title",
        },
        {
          id: "code",
          label: "views.stock.columns.code.label",
          kind: "code",
        },
        {
          id: "qty",
          label: "views.stock.columns.qty.label",
          kind: "num",
        },
        {
          id: "av",
          label: "views.stock.columns.av.label",
          kind: "chip",
        },
        {
          id: "th",
          label: "views.stock.columns.th.label",
          kind: "text",
        },
        {
          id: "cnt",
          label: "views.stock.columns.cnt.label",
          kind: "bool",
        },
        {
          id: "win",
          label: "views.stock.columns.win.label",
          kind: "date",
        },
      ],
      card: {
        title: "p",
        sub: "code",
        chips: ["av"],
        meta: ["th", "win"],
        end: "qty",
      },
      more: [
        {
          id: "stock-locations",
          label: "views.stock.more.stock-locations.label",
          icon: "home",
          operation: listStockLocations,
          to: "view:locations",
        },
        {
          id: "refresh-figures",
          label: "views.stock.more.refresh-figures.label",
          icon: "refresh",
          operation: listStock,
          toast: "views.stock.more.refresh-figures.toast",
        },
        {
          id: "movement-kinds",
          label: "views.stock.more.movement-kinds.label",
          icon: "list",
          operation: listMovementKinds,
          to: "dialog:kinds",
        },
      ],
      rowActions: [
        {
          id: "this-product-s-units",
          label: "views.stock.rowActions.this-product-s-units.label",
          icon: "boxes",
          operation: listProductUnits,
          to: "view:units",
        },
        {
          id: "ledger-and-locations",
          label: "views.stock.rowActions.ledger-and-locations.label",
          icon: "history",
          operation: listProductUnitMovements,
          to: "view:unit",
        },
        {
          id: "record-stock",
          label: "views.stock.rowActions.record-stock.label",
          icon: "plus",
          operation: recordProductUnitMovement,
          to: "dialog:movement",
        },
        {
          id: "move-between-locations",
          label: "views.stock.rowActions.move-between-locations.label",
          icon: "truck",
          operation: transferProductUnitStock,
          to: "dialog:transfer",
        },
        {
          id: "thresholds",
          label: "views.stock.rowActions.thresholds.label",
          icon: "sliders",
          operation: setProductUnitThresholds,
          to: "dialog:thresholds",
        },
        {
          id: "edit-unit",
          label: "views.stock.rowActions.edit-unit.label",
          icon: "edit",
          operation: updateProductUnit,
          to: "view:unitForm",
        },
        {
          id: "make-the-first-variant",
          label: "views.stock.rowActions.make-the-first-variant.label",
          icon: "layers",
          operation: createProductVariant,
          to: "dialog:variantFirst",
        },
        {
          id: "retire-variant",
          label: "views.stock.rowActions.retire-variant.label",
          icon: "archive",
          tone: "danger",
          operation: retireProductUnit,
          to: "dialog:retire",
        },
      ],
      bulk: [
        {
          id: "count-these-in-a-stocktake",
          label: "views.stock.bulk.count-these-in-a-stocktake.label",
          icon: "clipboard",
          operation: openStocktake,
        },
      ],
      open: "view:units",
      callout: {
        tone: "info",
        body: "views.stock.callout.body",
      },
      empty: {
        title: "views.stock.empty.title",
        body: "views.stock.empty.body",
        icon: "boxes",
      },
    },
    stockAt: {
      kind: "list",
      title: "views.stockAt.title",
      path: "/commerce/inventory/locations/[id]",
      back: "locations",
      search: "views.stockAt.search",
      filters: [
        {
          id: "stock",
          label: "views.stockAt.filters.stock.label",
        },
      ],
      columns: [
        {
          id: "p",
          label: "views.stockAt.columns.p.label",
          kind: "title",
        },
        {
          id: "code",
          label: "views.stockAt.columns.code.label",
          kind: "code",
        },
        {
          id: "here",
          label: "views.stockAt.columns.here.label",
          kind: "num",
        },
        {
          id: "qty",
          label: "views.stockAt.columns.qty.label",
          kind: "num",
        },
        {
          id: "av",
          label: "views.stockAt.columns.av.label",
          kind: "chip",
        },
      ],
      card: {
        title: "p",
        sub: "code",
        chips: ["av"],
        meta: ["qty"],
        end: "here",
      },
      more: [
        {
          id: "refresh-figures",
          label: "views.stockAt.more.refresh-figures.label",
          icon: "refresh",
          operation: listStock,
        },
      ],
      rowActions: [
        {
          id: "move-out-of-here",
          label: "views.stockAt.rowActions.move-out-of-here.label",
          icon: "truck",
          operation: transferProductUnitStock,
          to: "dialog:transferFrom",
        },
        {
          id: "ledger-and-locations",
          label: "views.stockAt.rowActions.ledger-and-locations.label",
          icon: "history",
          operation: listProductUnitMovements,
          to: "view:unit",
        },
      ],
      open: "view:unit",
      empty: {
        title: "views.stockAt.empty.title",
        body: "views.stockAt.empty.body",
        icon: "boxes",
        action: {
          id: "stock-locations",
          label: "views.stockAt.empty.action.label",
          icon: "home",
          to: "view:locations",
        },
      },
    },
    units: {
      kind: "detail",
      title: "views.units.title",
      path: "/commerce/inventory/products/[entryId]",
      back: "stock",
      actions: [
        {
          id: "count-this-product",
          label: "views.units.actions.count-this-product.label",
          icon: "clipboard",
          operation: openStocktake,
          to: "dialog:openStocktake",
        },
        {
          id: "new-variant",
          label: "views.units.actions.new-variant.label",
          icon: "plus",
          primary: true,
          operation: createProductVariant,
          to: "dialog:variant",
        },
        {
          id: "first-variant",
          label: "views.units.actions.first-variant.label",
          icon: "plus",
          operation: createProductVariant,
          to: "dialog:variantFirst",
        },
      ],
      more: [
        {
          id: "refresh",
          label: "views.units.more.refresh.label",
          icon: "refresh",
          operation: listProductUnits,
          toast: "views.units.more.refresh.toast",
        },
      ],
      tabs: [
        {
          id: "variants",
          label: "views.units.tabs.variants.label",
          main: [
            {
              id: "variants-in-display-order",
              type: "table",
              title: "views.units.tabs.variants.main.variants-in-display-order.title",
              columns: [
                {
                  id: "v",
                  label: "views.units.tabs.variants.main.variants-in-display-order.columns.v.label",
                  kind: "title",
                },
                {
                  id: "q",
                  label: "views.units.tabs.variants.main.variants-in-display-order.columns.q.label",
                  kind: "num",
                },
                {
                  id: "a",
                  label: "views.units.tabs.variants.main.variants-in-display-order.columns.a.label",
                  kind: "chip",
                },
                {
                  id: "th",
                  label:
                    "views.units.tabs.variants.main.variants-in-display-order.columns.th.label",
                  kind: "text",
                },
                {
                  id: "mx",
                  label:
                    "views.units.tabs.variants.main.variants-in-display-order.columns.mx.label",
                  kind: "num",
                },
                {
                  id: "c",
                  label: "views.units.tabs.variants.main.variants-in-display-order.columns.c.label",
                  kind: "bool",
                },
                {
                  id: "w",
                  label: "views.units.tabs.variants.main.variants-in-display-order.columns.w.label",
                  kind: "text",
                },
              ],
              rowActions: [
                {
                  id: "ledger-and-locations",
                  label:
                    "views.units.tabs.variants.main.variants-in-display-order.rowActions.ledger-and-locations.label",
                  icon: "history",
                  operation: listProductUnitMovements,
                  to: "view:unit",
                },
                {
                  id: "record-stock",
                  label:
                    "views.units.tabs.variants.main.variants-in-display-order.rowActions.record-stock.label",
                  icon: "plus",
                  operation: recordProductUnitMovement,
                  to: "dialog:movement",
                },
                {
                  id: "move-between-locations",
                  label:
                    "views.units.tabs.variants.main.variants-in-display-order.rowActions.move-between-locations.label",
                  icon: "truck",
                  operation: transferProductUnitStock,
                  to: "dialog:transfer",
                },
                {
                  id: "thresholds",
                  label:
                    "views.units.tabs.variants.main.variants-in-display-order.rowActions.thresholds.label",
                  icon: "sliders",
                  operation: setProductUnitThresholds,
                  to: "dialog:thresholds",
                },
                {
                  id: "edit",
                  label:
                    "views.units.tabs.variants.main.variants-in-display-order.rowActions.edit.label",
                  icon: "edit",
                  operation: updateProductUnit,
                  to: "view:unitForm",
                },
                {
                  id: "retire",
                  label:
                    "views.units.tabs.variants.main.variants-in-display-order.rowActions.retire.label",
                  icon: "archive",
                  tone: "danger",
                  operation: retireProductUnit,
                  to: "dialog:retire",
                },
              ],
            },
            {
              id: "retired",
              type: "list",
              title: "views.units.tabs.variants.main.retired.title",
              note: "views.units.tabs.variants.main.retired.note",
              items: [],
            },
          ],
          side: [
            {
              id: "what-tells-the-variants-apart",
              type: "fields",
              title: "views.units.tabs.variants.side.what-tells-the-variants-apart.title",
              note: "views.units.tabs.variants.side.what-tells-the-variants-apart.note",
              rows: [
                {
                  id: "options",
                  label:
                    "views.units.tabs.variants.side.what-tells-the-variants-apart.rows.options.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "stock-belongs-to-the-product",
              type: "callout",
              title: "views.units.tabs.variants.side.stock-belongs-to-the-product.title",
              tone: "info",
              body: "views.units.tabs.variants.side.stock-belongs-to-the-product.body",
            },
          ],
        },
        {
          id: "pictures-by-option",
          label: "views.units.tabs.pictures-by-option.label",
          main: [
            {
              id: "values-with-their-own-pictures",
              type: "list",
              title:
                "views.units.tabs.pictures-by-option.main.values-with-their-own-pictures.title",
              actions: [
                {
                  id: "refresh",
                  label:
                    "views.units.tabs.pictures-by-option.main.values-with-their-own-pictures.actions.refresh.label",
                  icon: "refresh",
                  operation: listProductOptionImages,
                },
              ],
              items: [],
            },
          ],
        },
        {
          id: "stock-ledger",
          label: "views.units.tabs.stock-ledger.label",
          main: [
            {
              id: "this-product-s-stock-ledger",
              type: "custom",
              design: "empty",
              title: "views.units.tabs.stock-ledger.main.this-product-s-stock-ledger.title",
            },
          ],
        },
      ],
    },
    unit: {
      kind: "detail",
      title: "views.unit.title",
      path: "/commerce/inventory/units/[id]",
      back: "stock",
      actions: [
        {
          id: "move-between-locations",
          label: "views.unit.actions.move-between-locations.label",
          icon: "truck",
          operation: transferProductUnitStock,
          to: "dialog:transfer",
        },
        {
          id: "record-stock",
          label: "views.unit.actions.record-stock.label",
          icon: "plus",
          primary: true,
          operation: recordProductUnitMovement,
          to: "dialog:movement",
        },
      ],
      more: [
        {
          id: "thresholds",
          label: "views.unit.more.thresholds.label",
          icon: "sliders",
          operation: setProductUnitThresholds,
          to: "dialog:thresholds",
        },
      ],
      tabs: [
        {
          id: "ledger",
          label: "views.unit.tabs.ledger.label",
          main: [
            {
              id: "lines-newest-first",
              type: "table",
              title: "views.unit.tabs.ledger.main.lines-newest-first.title",
              columns: [
                {
                  id: "r",
                  label: "views.unit.tabs.ledger.main.lines-newest-first.columns.r.label",
                  kind: "title",
                },
                {
                  id: "q",
                  label: "views.unit.tabs.ledger.main.lines-newest-first.columns.q.label",
                  kind: "text",
                },
                {
                  id: "loc",
                  label: "views.unit.tabs.ledger.main.lines-newest-first.columns.loc.label",
                  kind: "text",
                },
                {
                  id: "w",
                  label: "views.unit.tabs.ledger.main.lines-newest-first.columns.w.label",
                  kind: "text",
                },
                {
                  id: "d",
                  label: "views.unit.tabs.ledger.main.lines-newest-first.columns.d.label",
                  kind: "text",
                },
                {
                  id: "t",
                  label: "views.unit.tabs.ledger.main.lines-newest-first.columns.t.label",
                  kind: "date",
                },
              ],
              card: {
                title: "r",
                meta: ["loc", "w", "t"],
                end: "q",
              },
            },
          ],
          side: [
            {
              id: "stats",
              type: "stats",
              items: [
                {
                  id: "all-lines-add-up-to",
                  label: "views.unit.tabs.ledger.side.stats.items.all-lines-add-up-to.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "callout",
              type: "callout",
              tone: "info",
              body: "views.unit.tabs.ledger.side.callout.body",
            },
          ],
        },
        {
          id: "locations",
          label: "views.unit.tabs.locations.label",
          main: [
            {
              id: "what-each-location-holds",
              type: "table",
              title: "views.unit.tabs.locations.main.what-each-location-holds.title",
              actions: [
                {
                  id: "stock-locations",
                  label:
                    "views.unit.tabs.locations.main.what-each-location-holds.actions.stock-locations.label",
                  icon: "home",
                  operation: listStockLocations,
                  to: "view:locations",
                },
                {
                  id: "refresh",
                  label:
                    "views.unit.tabs.locations.main.what-each-location-holds.actions.refresh.label",
                  icon: "refresh",
                  operation: listProductUnitLocations,
                },
              ],
              columns: [
                {
                  id: "l",
                  label: "views.unit.tabs.locations.main.what-each-location-holds.columns.l.label",
                  kind: "title",
                },
                {
                  id: "k",
                  label: "views.unit.tabs.locations.main.what-each-location-holds.columns.k.label",
                  kind: "chip",
                },
                {
                  id: "q",
                  label: "views.unit.tabs.locations.main.what-each-location-holds.columns.q.label",
                  kind: "num",
                },
              ],
              card: {
                title: "l",
                chips: ["k"],
                end: "q",
              },
            },
          ],
          side: [
            {
              id: "callout",
              type: "callout",
              tone: "info",
              body: "views.unit.tabs.locations.side.callout.body",
            },
            {
              id: "you-have-only-one-location",
              type: "callout",
              title: "views.unit.tabs.locations.side.you-have-only-one-location.title",
              tone: "info",
              body: "views.unit.tabs.locations.side.you-have-only-one-location.body",
              action: {
                id: "add-a-location",
                label: "views.unit.tabs.locations.side.you-have-only-one-location.action.label",
                icon: "plus",
                operation: createStockLocation,
                to: "dialog:locationNew",
              },
            },
          ],
        },
      ],
    },
    locations: {
      kind: "list",
      title: "views.locations.title",
      path: "/commerce/inventory/locations",
      back: "stock",
      actions: [
        {
          id: "add-a-location",
          label: "views.locations.actions.add-a-location.label",
          icon: "plus",
          primary: true,
          operation: createStockLocation,
          to: "dialog:locationNew",
        },
      ],
      columns: [
        {
          id: "n",
          label: "views.locations.columns.n.label",
          kind: "title",
        },
        {
          id: "key",
          label: "views.locations.columns.key.label",
          kind: "code",
        },
        {
          id: "d",
          label: "views.locations.columns.d.label",
          kind: "text",
        },
        {
          id: "s",
          label: "views.locations.columns.s.label",
          kind: "chip",
        },
        {
          id: "r",
          label: "views.locations.columns.r.label",
          kind: "date",
        },
      ],
      card: {
        title: "n",
        sub: "key",
        chips: ["s"],
        meta: ["d"],
      },
      more: [
        {
          id: "refresh",
          label: "views.locations.more.refresh.label",
          icon: "refresh",
          operation: listStockLocations,
        },
      ],
      rowActions: [
        {
          id: "what-it-holds",
          label: "views.locations.rowActions.what-it-holds.label",
          icon: "boxes",
          operation: listStock,
          to: "view:stockAt",
        },
        {
          id: "rename",
          label: "views.locations.rowActions.rename.label",
          icon: "edit",
          operation: updateStockLocation,
          to: "dialog:locationEdit",
        },
        {
          id: "bring-back",
          label: "views.locations.rowActions.bring-back.label",
          icon: "undo",
          operation: updateStockLocation,
          toast: "views.locations.rowActions.bring-back.toast",
        },
        {
          id: "retire",
          label: "views.locations.rowActions.retire.label",
          icon: "archive",
          tone: "danger",
          operation: updateStockLocation,
          to: "dialog:locationRetire",
        },
      ],
      empty: {
        title: "views.locations.empty.title",
      },
    },
    unitForm: {
      kind: "form",
      title: "views.unitForm.title",
      path: "/commerce/inventory/products/[entryId]/units/[id]/edit",
      back: "units",
      editPath: "/commerce/inventory/products/[entryId]/units/[id]/edit",
      sections: [
        {
          id: "identity",
          title: "views.unitForm.sections.identity.title",
          fields: [
            {
              id: "code",
              label: "views.unitForm.sections.identity.fields.code.label",
              kind: "text",
              ltr: true,
              width: "half",
              help: "views.unitForm.sections.identity.fields.code.help",
            },
            {
              id: "position",
              label: "views.unitForm.sections.identity.fields.position.label",
              kind: "number",
              width: "half",
            },
            {
              id: "options",
              label: "views.unitForm.sections.identity.fields.options.label",
              kind: "keyvalue",
              width: "half",
              help: "views.unitForm.sections.identity.fields.options.help",
            },
          ],
        },
        {
          id: "counting",
          title: "views.unitForm.sections.counting.title",
          fields: [
            {
              id: "tracks",
              label: "views.unitForm.sections.counting.fields.tracks.label",
              kind: "toggle",
              help: "views.unitForm.sections.counting.fields.tracks.help",
            },
          ],
        },
        {
          id: "sale-window",
          title: "views.unitForm.sections.sale-window.title",
          description: "views.unitForm.sections.sale-window.description",
          fields: [
            {
              id: "from",
              label: "views.unitForm.sections.sale-window.fields.from.label",
              kind: "date",
              width: "half",
            },
            {
              id: "to",
              label: "views.unitForm.sections.sale-window.fields.to.label",
              kind: "date",
              width: "half",
            },
          ],
        },
        {
          id: "package",
          title: "views.unitForm.sections.package.title",
          description: "views.unitForm.sections.package.description",
          fields: [
            {
              id: "weight",
              label: "views.unitForm.sections.package.fields.weight.label",
              kind: "number",
              width: "half",
            },
            {
              id: "length",
              label: "views.unitForm.sections.package.fields.length.label",
              kind: "number",
              width: "half",
            },
            {
              id: "width",
              label: "views.unitForm.sections.package.fields.width.label",
              kind: "number",
              width: "half",
            },
            {
              id: "height",
              label: "views.unitForm.sections.package.fields.height.label",
              kind: "number",
              width: "half",
            },
          ],
        },
      ],
      side: [
        {
          id: "right-now",
          type: "fields",
          title: "views.unitForm.side.right-now.title",
          note: "views.unitForm.side.right-now.note",
          rows: [
            {
              id: "stock",
              label: "views.unitForm.side.right-now.rows.stock.label",
              kind: "text",
            },
            {
              id: "availability",
              label: "views.unitForm.side.right-now.rows.availability.label",
              kind: "chip",
            },
            {
              id: "warn-at",
              label: "views.unitForm.side.right-now.rows.warn-at.label",
              kind: "text",
            },
            {
              id: "stop-at",
              label: "views.unitForm.side.right-now.rows.stop-at.label",
              kind: "text",
            },
          ],
        },
        {
          id: "two-people-at-once",
          type: "callout",
          title: "views.unitForm.side.two-people-at-once.title",
          tone: "warning",
          body: "views.unitForm.side.two-people-at-once.body",
        },
      ],
      submit: {
        id: "submit",
        label: "views.unitForm.submit.label",
        operation: updateProductUnit,
        toast: "views.unitForm.submit.toast",
      },
    },
    stocktakes: {
      kind: "list",
      title: "views.stocktakes.title",
      path: "/commerce/inventory/stocktakes",
      back: "stock",
      actions: [
        {
          id: "new-stocktake",
          label: "views.stocktakes.actions.new-stocktake.label",
          icon: "plus",
          primary: true,
          operation: openStocktake,
          to: "dialog:openStocktake",
        },
      ],
      filters: [
        {
          id: "state",
          label: "views.stocktakes.filters.state.label",
        },
        {
          id: "opened",
          label: "views.stocktakes.filters.opened.label",
        },
      ],
      columns: [
        {
          id: "n",
          label: "views.stocktakes.columns.n.label",
          kind: "title",
        },
        {
          id: "loc",
          label: "views.stocktakes.columns.loc.label",
          kind: "text",
        },
        {
          id: "s",
          label: "views.stocktakes.columns.s.label",
          kind: "chip",
        },
        {
          id: "l",
          label: "views.stocktakes.columns.l.label",
          kind: "num",
        },
        {
          id: "a",
          label: "views.stocktakes.columns.a.label",
          kind: "num",
        },
        {
          id: "o",
          label: "views.stocktakes.columns.o.label",
          kind: "date",
        },
        {
          id: "c",
          label: "views.stocktakes.columns.c.label",
          kind: "date",
        },
      ],
      card: {
        title: "n",
        chips: ["s"],
        meta: ["loc", "o"],
        end: "l",
      },
      more: [
        {
          id: "refresh",
          label: "views.stocktakes.more.refresh.label",
          icon: "refresh",
          operation: listStocktakes,
        },
      ],
      rowActions: [
        {
          id: "open",
          label: "views.stocktakes.rowActions.open.label",
          icon: "eye",
          operation: getStocktake,
          to: "view:stocktake",
        },
        {
          id: "continue-counting",
          label: "views.stocktakes.rowActions.continue-counting.label",
          icon: "play",
          operation: recordStocktakeCounts,
          to: "view:count",
        },
        {
          id: "close-and-correct",
          label: "views.stocktakes.rowActions.close-and-correct.label",
          icon: "check",
          operation: completeStocktake,
          to: "dialog:complete",
        },
        {
          id: "abandon",
          label: "views.stocktakes.rowActions.abandon.label",
          icon: "x",
          tone: "danger",
          operation: abandonStocktake,
          to: "dialog:abandon",
        },
      ],
      open: "view:stocktake",
      empty: {
        title: "views.stocktakes.empty.title",
        body: "views.stocktakes.empty.body",
        icon: "clipboard",
        action: {
          id: "new-stocktake",
          label: "views.stocktakes.empty.action.label",
          icon: "plus",
          to: "dialog:openStocktake",
        },
      },
    },
    stocktake: {
      kind: "detail",
      title: "views.stocktake.title",
      path: "/commerce/inventory/stocktakes/[id]",
      back: "stocktakes",
      actions: [
        {
          id: "continue-counting",
          label: "views.stocktake.actions.continue-counting.label",
          icon: "play",
          operation: recordStocktakeCounts,
          to: "view:count",
        },
        {
          id: "close-and-correct",
          label: "views.stocktake.actions.close-and-correct.label",
          icon: "check",
          primary: true,
          operation: completeStocktake,
          to: "dialog:complete",
        },
      ],
      more: [
        {
          id: "refresh",
          label: "views.stocktake.more.refresh.label",
          icon: "refresh",
          operation: getStocktake,
        },
        {
          id: "abandon-the-count",
          label: "views.stocktake.more.abandon-the-count.label",
          icon: "x",
          tone: "danger",
          operation: abandonStocktake,
          to: "dialog:abandon",
        },
      ],
      callout: {
        id: "callout",
        type: "callout",
        title: "views.stocktake.callout.title",
        tone: "info",
        body: "views.stocktake.callout.body",
      },
      tabs: [
        {
          id: "lines",
          label: "views.stocktake.tabs.lines.label",
          main: [
            {
              id: "stats",
              type: "stats",
              items: [
                {
                  id: "lines",
                  label: "views.stocktake.tabs.lines.main.stats.items.lines.label",
                  kind: "text",
                },
                {
                  id: "counted",
                  label: "views.stocktake.tabs.lines.main.stats.items.counted.label",
                  kind: "text",
                },
                {
                  id: "differing",
                  label: "views.stocktake.tabs.lines.main.stats.items.differing.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "counted-lines",
              type: "table",
              title: "views.stocktake.tabs.lines.main.counted-lines.title",
              columns: [
                {
                  id: "p",
                  label: "views.stocktake.tabs.lines.main.counted-lines.columns.p.label",
                  kind: "title",
                },
                {
                  id: "e",
                  label: "views.stocktake.tabs.lines.main.counted-lines.columns.e.label",
                  kind: "num",
                },
                {
                  id: "m",
                  label: "views.stocktake.tabs.lines.main.counted-lines.columns.m.label",
                  kind: "num",
                },
                {
                  id: "c",
                  label: "views.stocktake.tabs.lines.main.counted-lines.columns.c.label",
                  kind: "num",
                },
                {
                  id: "d",
                  label: "views.stocktake.tabs.lines.main.counted-lines.columns.d.label",
                  kind: "chip",
                },
                {
                  id: "t",
                  label: "views.stocktake.tabs.lines.main.counted-lines.columns.t.label",
                  kind: "date",
                },
              ],
              rowActions: [
                {
                  id: "count-again",
                  label:
                    "views.stocktake.tabs.lines.main.counted-lines.rowActions.count-again.label",
                  icon: "refresh",
                  operation: recordStocktakeCounts,
                  to: "dialog:counts",
                },
              ],
            },
          ],
          side: [
            {
              id: "this-count",
              type: "fields",
              title: "views.stocktake.tabs.lines.side.this-count.title",
              rows: [
                {
                  id: "location",
                  label: "views.stocktake.tabs.lines.side.this-count.rows.location.label",
                  kind: "text",
                },
                {
                  id: "note",
                  label: "views.stocktake.tabs.lines.side.this-count.rows.note.label",
                  kind: "text",
                },
                {
                  id: "opened-by",
                  label: "views.stocktake.tabs.lines.side.this-count.rows.opened-by.label",
                  kind: "text",
                },
                {
                  id: "opened",
                  label: "views.stocktake.tabs.lines.side.this-count.rows.opened.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "manual-corrections-meanwhile",
              type: "callout",
              title: "views.stocktake.tabs.lines.side.manual-corrections-meanwhile.title",
              tone: "warning",
              body: "views.stocktake.tabs.lines.side.manual-corrections-meanwhile.body",
            },
          ],
        },
        {
          id: "not-counted",
          label: "views.stocktake.tabs.not-counted.label",
          main: [
            {
              id: "still-to-count",
              type: "table",
              title: "views.stocktake.tabs.not-counted.main.still-to-count.title",
              note: "views.stocktake.tabs.not-counted.main.still-to-count.note",
              actions: [
                {
                  id: "start-counting",
                  label:
                    "views.stocktake.tabs.not-counted.main.still-to-count.actions.start-counting.label",
                  icon: "play",
                  operation: listStocktakeLines,
                  to: "view:count",
                },
              ],
              columns: [
                {
                  id: "p",
                  label: "views.stocktake.tabs.not-counted.main.still-to-count.columns.p.label",
                  kind: "title",
                },
                {
                  id: "e",
                  label: "views.stocktake.tabs.not-counted.main.still-to-count.columns.e.label",
                  kind: "num",
                },
              ],
              rowActions: [
                {
                  id: "record-a-count",
                  label:
                    "views.stocktake.tabs.not-counted.main.still-to-count.rowActions.record-a-count.label",
                  icon: "edit",
                  operation: recordStocktakeCounts,
                  to: "dialog:counts",
                },
              ],
            },
          ],
        },
      ],
    },
    count: {
      kind: "custom",
      title: "views.count.title",
      subtitle: "views.count.subtitle",
      path: "/commerce/inventory/stocktakes/[id]/count",
      back: "stocktake",
    },
    reasons: {
      kind: "custom",
      title: "views.reasons.title",
      subtitle: "views.reasons.subtitle",
      path: "/commerce/inventory/reasons",
      back: "stock",
      actions: [
        {
          id: "kinds",
          label: "views.reasons.actions.kinds.label",
          icon: "list",
          operation: listMovementKinds,
          to: "dialog:kinds",
        },
        {
          id: "new-reason",
          label: "views.reasons.actions.new-reason.label",
          icon: "plus",
          primary: true,
          operation: createStockReason,
          to: "dialog:newReason",
        },
      ],
    },
    item: {
      kind: "detail",
      title: "views.item.title",
      path: "/commerce/inventory/items/[serial]",
      back: "stock",
      actions: [
        {
          id: "find-another-serial",
          label: "views.item.actions.find-another-serial.label",
          icon: "search",
          primary: true,
          operation: getInventoryItemBySerial,
          to: "dialog:serial",
        },
      ],
      more: [
        {
          id: "this-piece-s-unit-2",
          label: "views.item.more.this-piece-s-unit-2.label",
          icon: "boxes",
          operation: listStock,
        },
      ],
      tabs: [
        {
          id: "piece",
          label: "views.item.tabs.piece.label",
          main: [
            {
              id: "what-we-know-about-this-piece",
              type: "fields",
              title: "views.item.tabs.piece.main.what-we-know-about-this-piece.title",
              note: "views.item.tabs.piece.main.what-we-know-about-this-piece.note",
              rows: [
                {
                  id: "serial",
                  label:
                    "views.item.tabs.piece.main.what-we-know-about-this-piece.rows.serial.label",
                  kind: "code",
                },
                {
                  id: "unit",
                  label: "views.item.tabs.piece.main.what-we-know-about-this-piece.rows.unit.label",
                  kind: "text",
                },
                {
                  id: "state",
                  label:
                    "views.item.tabs.piece.main.what-we-know-about-this-piece.rows.state.label",
                  kind: "chip",
                },
                {
                  id: "condition",
                  label:
                    "views.item.tabs.piece.main.what-we-know-about-this-piece.rows.condition.label",
                  kind: "text",
                },
                {
                  id: "acquired",
                  label:
                    "views.item.tabs.piece.main.what-we-know-about-this-piece.rows.acquired.label",
                  kind: "text",
                },
                {
                  id: "cost",
                  label: "views.item.tabs.piece.main.what-we-know-about-this-piece.rows.cost.label",
                  kind: "money",
                },
                {
                  id: "note",
                  label: "views.item.tabs.piece.main.what-we-know-about-this-piece.rows.note.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "orders-that-name-this-piece",
              type: "list",
              title: "views.item.tabs.piece.main.orders-that-name-this-piece.title",
              items: [],
            },
          ],
          side: [
            {
              id: "exact-match",
              type: "callout",
              title: "views.item.tabs.piece.side.exact-match.title",
              tone: "info",
              body: "views.item.tabs.piece.side.exact-match.body",
            },
            {
              id: "callout",
              type: "callout",
              tone: "info",
              body: "views.item.tabs.piece.side.callout.body",
            },
          ],
        },
        {
          id: "warranty",
          label: "views.item.tabs.warranty.label",
          main: [
            {
              id: "warranty-registration",
              type: "fields",
              title: "views.item.tabs.warranty.main.warranty-registration.title",
              actions: [
                {
                  id: "refresh",
                  label:
                    "views.item.tabs.warranty.main.warranty-registration.actions.refresh.label",
                  icon: "refresh",
                  operation: getInventoryItemWarranty,
                },
              ],
              rows: [
                {
                  id: "registered-with",
                  label:
                    "views.item.tabs.warranty.main.warranty-registration.rows.registered-with.label",
                  kind: "code",
                },
                {
                  id: "order",
                  label: "views.item.tabs.warranty.main.warranty-registration.rows.order.label",
                  kind: "code",
                },
                {
                  id: "cover",
                  label: "views.item.tabs.warranty.main.warranty-registration.rows.cover.label",
                  kind: "text",
                },
                {
                  id: "registered-on",
                  label:
                    "views.item.tabs.warranty.main.warranty-registration.rows.registered-on.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "callout",
              type: "callout",
              tone: "info",
              body: "views.item.tabs.warranty.main.callout.body",
            },
          ],
        },
      ],
    },
  },
  dialogs: {
    movement: {
      kind: "form",
      icon: "boxes",
      title: "dialogs.movement.title",
      callout: {
        tone: "info",
        body: "dialogs.movement.callout.body",
      },
      fields: [
        {
          id: "reason",
          label: "dialogs.movement.fields.reason.label",
          kind: "select",
          required: true,
          help: "dialogs.movement.fields.reason.help",
        },
        {
          id: "qty",
          label: "dialogs.movement.fields.qty.label",
          kind: "number",
          required: true,
          help: "dialogs.movement.fields.qty.help",
        },
        {
          id: "loc",
          label: "dialogs.movement.fields.loc.label",
          kind: "select",
        },
        {
          id: "note",
          label: "dialogs.movement.fields.note.label",
          kind: "textarea",
          help: "dialogs.movement.fields.note.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.movement.confirm.label",
        operation: recordProductUnitMovement,
      },
      toast: "dialogs.movement.toast",
    },
    thresholds: {
      kind: "form",
      icon: "sliders",
      title: "dialogs.thresholds.title",
      body: "dialogs.thresholds.body",
      callout: {
        tone: "info",
        body: "dialogs.thresholds.callout.body",
      },
      fields: [
        {
          id: "low",
          label: "dialogs.thresholds.fields.low.label",
          kind: "number",
          width: "half",
          help: "dialogs.thresholds.fields.low.help",
        },
        {
          id: "stop",
          label: "dialogs.thresholds.fields.stop.label",
          kind: "number",
          width: "half",
          help: "dialogs.thresholds.fields.stop.help",
        },
        {
          id: "max",
          label: "dialogs.thresholds.fields.max.label",
          kind: "number",
          width: "half",
          help: "dialogs.thresholds.fields.max.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.thresholds.confirm.label",
        operation: setProductUnitThresholds,
      },
      toast: "dialogs.thresholds.toast",
    },
    transfer: {
      kind: "form",
      icon: "truck",
      title: "dialogs.transfer.title",
      fields: [
        {
          id: "from",
          label: "dialogs.transfer.fields.from.label",
          kind: "select",
          required: true,
          width: "half",
        },
        {
          id: "to",
          label: "dialogs.transfer.fields.to.label",
          kind: "select",
          required: true,
          width: "half",
        },
        {
          id: "qty",
          label: "dialogs.transfer.fields.qty.label",
          kind: "number",
          required: true,
          width: "half",
          help: "dialogs.transfer.fields.qty.help",
        },
        {
          id: "note",
          label: "dialogs.transfer.fields.note.label",
          kind: "text",
          width: "half",
          placeholder: "dialogs.transfer.fields.note.placeholder",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.transfer.confirm.label",
        operation: transferProductUnitStock,
      },
      toast: "dialogs.transfer.toast",
    },
    transferFrom: {
      kind: "form",
      icon: "truck",
      title: "dialogs.transferFrom.title",
      fields: [
        {
          id: "unit",
          label: "dialogs.transferFrom.fields.unit.label",
          kind: "readonly",
          help: "dialogs.transferFrom.fields.unit.help",
        },
        {
          id: "to",
          label: "dialogs.transferFrom.fields.to.label",
          kind: "select",
          required: true,
          width: "half",
        },
        {
          id: "qty",
          label: "dialogs.transferFrom.fields.qty.label",
          kind: "number",
          required: true,
          width: "half",
          help: "dialogs.transferFrom.fields.qty.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.transferFrom.confirm.label",
        operation: transferProductUnitStock,
      },
      toast: "dialogs.transferFrom.toast",
    },
    locationNew: {
      kind: "form",
      icon: "plus",
      title: "dialogs.locationNew.title",
      callout: {
        tone: "info",
        body: "dialogs.locationNew.callout.body",
      },
      fields: [
        {
          id: "name",
          label: "dialogs.locationNew.fields.name.label",
          kind: "text",
          required: true,
          help: "dialogs.locationNew.fields.name.help",
        },
        {
          id: "key",
          label: "dialogs.locationNew.fields.key.label",
          kind: "text",
          required: true,
          ltr: true,
          help: "dialogs.locationNew.fields.key.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.locationNew.confirm.label",
        operation: createStockLocation,
      },
      toast: "dialogs.locationNew.toast",
    },
    locationEdit: {
      kind: "form",
      icon: "edit",
      title: "dialogs.locationEdit.title",
      fields: [
        {
          id: "name",
          label: "dialogs.locationEdit.fields.name.label",
          kind: "text",
          required: true,
        },
        {
          id: "key",
          label: "dialogs.locationEdit.fields.key.label",
          kind: "readonly",
          help: "dialogs.locationEdit.fields.key.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.locationEdit.confirm.label",
        operation: updateStockLocation,
      },
      toast: "dialogs.locationEdit.toast",
    },
    locationRetire: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.locationRetire.title",
      body: "dialogs.locationRetire.body",
      confirm: {
        id: "confirm",
        label: "dialogs.locationRetire.confirm.label",
        operation: updateStockLocation,
        to: "dialog:locationHoldsStock",
      },
    },
    locationHoldsStock: {
      kind: "confirm",
      icon: "alert",
      title: "dialogs.locationHoldsStock.title",
      confirm: {
        id: "confirm",
        label: "dialogs.locationHoldsStock.confirm.label",
        operation: listStock,
        to: "view:stockAt",
      },
    },
    locationCounted: {
      kind: "confirm",
      icon: "alert",
      title: "dialogs.locationCounted.title",
      confirm: {
        id: "confirm",
        label: "dialogs.locationCounted.confirm.label",
        operation: listStocktakes,
        to: "view:stocktakes",
      },
    },
    retire: {
      kind: "form",
      tone: "danger",
      icon: "archive",
      title: "dialogs.retire.title",
      callout: {
        tone: "danger",
        body: "dialogs.retire.callout.body",
      },
      fields: [
        {
          id: "reason",
          label: "dialogs.retire.fields.reason.label",
          kind: "textarea",
          required: true,
          help: "dialogs.retire.fields.reason.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.retire.confirm.label",
        operation: retireProductUnit,
      },
      toast: "dialogs.retire.toast",
    },
    variant: {
      kind: "form",
      icon: "plus",
      title: "dialogs.variant.title",
      callout: {
        tone: "warning",
        body: "dialogs.variant.callout.body",
      },
      fields: [
        {
          id: "options",
          label: "dialogs.variant.fields.options.label",
          kind: "keyvalue",
          required: true,
          width: "half",
          help: "dialogs.variant.fields.options.help",
        },
        {
          id: "code",
          label: "dialogs.variant.fields.code.label",
          kind: "text",
          ltr: true,
          width: "half",
        },
        {
          id: "position",
          label: "dialogs.variant.fields.position.label",
          kind: "number",
          width: "half",
          placeholder: "dialogs.variant.fields.position.placeholder",
        },
        {
          id: "tracks",
          label: "dialogs.variant.fields.tracks.label",
          kind: "toggle",
        },
        {
          id: "weight",
          label: "dialogs.variant.fields.weight.label",
          kind: "number",
          width: "half",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.variant.confirm.label",
        operation: createProductVariant,
      },
      toast: "dialogs.variant.toast",
    },
    variantFirst: {
      kind: "form",
      icon: "plus",
      title: "dialogs.variantFirst.title",
      callout: {
        tone: "warning",
        body: "dialogs.variantFirst.callout.body",
      },
      fields: [
        {
          id: "options",
          label: "dialogs.variantFirst.fields.options.label",
          kind: "keyvalue",
          required: true,
          help: "dialogs.variantFirst.fields.options.help",
        },
        {
          id: "code",
          label: "dialogs.variantFirst.fields.code.label",
          kind: "text",
          ltr: true,
          width: "half",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.variantFirst.confirm.label",
        operation: createProductVariant,
      },
      toast: "dialogs.variantFirst.toast",
    },
    optionImages: {
      kind: "form",
      icon: "image",
      title: "dialogs.optionImages.title",
      body: "dialogs.optionImages.body",
      design: ["media"],
      confirm: {
        id: "confirm",
        label: "dialogs.optionImages.confirm.label",
        operation: setProductOptionImages,
      },
      toast: "dialogs.optionImages.toast",
    },
    openStocktake: {
      kind: "form",
      icon: "clipboard",
      title: "dialogs.openStocktake.title",
      body: "dialogs.openStocktake.body",
      callout: {
        tone: "info",
        body: "dialogs.openStocktake.callout.body",
      },
      fields: [
        {
          id: "loc",
          label: "dialogs.openStocktake.fields.loc.label",
          kind: "select",
          required: true,
          help: "dialogs.openStocktake.fields.loc.help",
        },
        {
          id: "note",
          label: "dialogs.openStocktake.fields.note.label",
          kind: "textarea",
          help: "dialogs.openStocktake.fields.note.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.openStocktake.confirm.label",
        operation: openStocktake,
      },
      toast: "dialogs.openStocktake.toast",
    },
    stocktakeOverlap: {
      kind: "confirm",
      icon: "alert",
      title: "dialogs.stocktakeOverlap.title",
      confirm: {
        id: "confirm",
        label: "dialogs.stocktakeOverlap.confirm.label",
        operation: getStocktake,
        to: "view:stocktake",
      },
    },
    counts: {
      kind: "form",
      icon: "edit",
      title: "dialogs.counts.title",
      fields: [
        {
          id: "qty",
          label: "dialogs.counts.fields.qty.label",
          kind: "number",
          required: true,
        },
        {
          id: "note",
          label: "dialogs.counts.fields.note.label",
          kind: "text",
          help: "dialogs.counts.fields.note.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.counts.confirm.label",
        operation: recordStocktakeCounts,
      },
      toast: "dialogs.counts.toast",
    },
    complete: {
      kind: "confirm",
      icon: "check",
      title: "dialogs.complete.title",
      callout: {
        tone: "warning",
        body: "dialogs.complete.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.complete.confirm.label",
        operation: completeStocktake,
      },
      toast: "dialogs.complete.toast",
    },
    abandon: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.abandon.title",
      body: "dialogs.abandon.body",
      typed: true,
      confirm: {
        id: "confirm",
        label: "dialogs.abandon.confirm.label",
        operation: abandonStocktake,
      },
      toast: "dialogs.abandon.toast",
    },
    serial: {
      kind: "form",
      icon: "search",
      title: "dialogs.serial.title",
      fields: [
        {
          id: "serial",
          label: "dialogs.serial.fields.serial.label",
          kind: "text",
          required: true,
          ltr: true,
          help: "dialogs.serial.fields.serial.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.serial.confirm.label",
        operation: getInventoryItemBySerial,
      },
      toast: "dialogs.serial.toast",
    },
    kinds: {
      kind: "confirm",
      icon: "list",
      title: "dialogs.kinds.title",
      confirm: {
        id: "confirm",
        label: "dialogs.kinds.confirm.label",
      },
    },
    newReason: {
      kind: "form",
      icon: "tags",
      title: "dialogs.newReason.title",
      fields: [
        {
          id: "kind",
          label: "dialogs.newReason.fields.kind.label",
          kind: "select",
          required: true,
          help: "dialogs.newReason.fields.kind.help",
        },
        {
          id: "name",
          label: "dialogs.newReason.fields.name.label",
          kind: "text",
          required: true,
          help: "dialogs.newReason.fields.name.help",
        },
        {
          id: "key",
          label: "dialogs.newReason.fields.key.label",
          kind: "text",
          required: true,
          ltr: true,
          help: "dialogs.newReason.fields.key.help",
        },
        {
          id: "order",
          label: "dialogs.newReason.fields.order.label",
          kind: "number",
          width: "half",
        },
        {
          id: "active",
          label: "dialogs.newReason.fields.active.label",
          kind: "toggle",
          width: "half",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.newReason.confirm.label",
        operation: createStockReason,
      },
      toast: "dialogs.newReason.toast",
    },
    reason: {
      kind: "form",
      icon: "edit",
      title: "dialogs.reason.title",
      fields: [
        {
          id: "kind",
          label: "dialogs.reason.fields.kind.label",
          kind: "readonly",
        },
        {
          id: "key",
          label: "dialogs.reason.fields.key.label",
          kind: "readonly",
        },
        {
          id: "name",
          label: "dialogs.reason.fields.name.label",
          kind: "text",
          required: true,
          help: "dialogs.reason.fields.name.help",
        },
        {
          id: "order",
          label: "dialogs.reason.fields.order.label",
          kind: "number",
          width: "half",
        },
        {
          id: "active",
          label: "dialogs.reason.fields.active.label",
          kind: "toggle",
          width: "half",
          help: "dialogs.reason.fields.active.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.reason.confirm.label",
        operation: updateStockReason,
      },
      toast: "dialogs.reason.toast",
    },
    deleteReason: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.deleteReason.title",
      body: "dialogs.deleteReason.body",
      confirm: {
        id: "confirm",
        label: "dialogs.deleteReason.confirm.label",
        operation: deleteStockReason,
      },
      toast: "dialogs.deleteReason.toast",
    },
  },
};
