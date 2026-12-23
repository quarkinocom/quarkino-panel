/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  addEntryBlock,
  addEntryRow,
  applyEntryLayoutTemplate,
  arrangeEntryLayout,
  copyEntryRow,
  createEntry,
  createEntryTranslation,
  deleteEntry,
  deleteEntryPrice,
  duplicateEntry,
  getContentType,
  getContentTypeFieldMetadata,
  getEntry,
  getEntryInheritance,
  getEntrySpecs,
  getEntryTranslationCoverage,
  getEntryTranslationGroup,
  getEntryTranslationJob,
  getEntryVersion,
  getMedia,
  getTaxonomy,
  linkEntryTranslation,
  listBulkActions,
  listContentTypes,
  listCurrencies,
  listEntries,
  listEntryFilters,
  listEntryPrices,
  listEntryRows,
  listEntryVersions,
  listIncomingEntryReferences,
  listLayoutTemplates,
  listMembershipPlanEntitlements,
  listPriceLists,
  listRoles,
  listTaxonomies,
  mintEntryPreviewToken,
  pinEntry,
  publishEntry,
  removeEntryBlock,
  removeEntryRow,
  reorderEntryRows,
  restoreEntry,
  revokeEntryPreviewTokens,
  rollbackEntryVersion,
  runBulkAction,
  scheduleEntry,
  setEntryParent,
  setEntryPrice,
  setEntrySpecs,
  translateEntry,
  unlinkEntryTranslation,
  unpinEntry,
  unpublishEntry,
  updateEntry,
  updateEntryBlock,
  updateEntryRow,
  uploadMedia,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "entries",
  nav: "content.entries",
  title: "title",
  operations: [
    addEntryBlock,
    addEntryRow,
    applyEntryLayoutTemplate,
    arrangeEntryLayout,
    copyEntryRow,
    createEntry,
    createEntryTranslation,
    deleteEntry,
    deleteEntryPrice,
    duplicateEntry,
    getContentType,
    getContentTypeFieldMetadata,
    getEntry,
    getEntryInheritance,
    getEntrySpecs,
    getEntryTranslationCoverage,
    getEntryTranslationGroup,
    getEntryTranslationJob,
    getEntryVersion,
    getMedia,
    getTaxonomy,
    linkEntryTranslation,
    listBulkActions,
    listContentTypes,
    listCurrencies,
    listEntries,
    listEntryFilters,
    listEntryPrices,
    listEntryRows,
    listEntryVersions,
    listIncomingEntryReferences,
    listLayoutTemplates,
    listMembershipPlanEntitlements,
    listPriceLists,
    listRoles,
    listTaxonomies,
    mintEntryPreviewToken,
    pinEntry,
    publishEntry,
    removeEntryBlock,
    removeEntryRow,
    reorderEntryRows,
    restoreEntry,
    revokeEntryPreviewTokens,
    rollbackEntryVersion,
    runBulkAction,
    scheduleEntry,
    setEntryParent,
    setEntryPrice,
    setEntrySpecs,
    translateEntry,
    unlinkEntryTranslation,
    unpinEntry,
    unpublishEntry,
    updateEntry,
    updateEntryBlock,
    updateEntryRow,
    uploadMedia,
  ],
  views: {
    list: {
      kind: "list",
      title: "views.list.title",
      path: "/content/entries",
      actions: [
        {
          id: "trash",
          label: "views.list.actions.trash.label",
          icon: "trash",
          operation: listEntries,
          to: "view:trash",
        },
        {
          id: "new-entry",
          label: "views.list.actions.new-entry.label",
          icon: "plus",
          primary: true,
          operation: createEntry,
          to: "view:form",
        },
      ],
      search: "views.list.search",
      filters: [
        {
          id: "content-type",
          label: "views.list.filters.content-type.label",
        },
        {
          id: "status",
          label: "views.list.filters.status.label",
        },
        {
          id: "template",
          label: "views.list.filters.template.label",
        },
        {
          id: "created",
          label: "views.list.filters.created.label",
        },
      ],
      columns: [
        {
          id: "title",
          label: "views.list.columns.title.label",
          kind: "title",
        },
        {
          id: "type",
          label: "views.list.columns.type.label",
          kind: "chip",
        },
        {
          id: "status",
          label: "views.list.columns.status.label",
          kind: "chips",
        },
        {
          id: "loc",
          label: "views.list.columns.loc.label",
          kind: "code",
        },
        {
          id: "author",
          label: "views.list.columns.author.label",
          kind: "person",
        },
        {
          id: "updated",
          label: "views.list.columns.updated.label",
          kind: "date",
        },
      ],
      card: {
        title: "title",
        sub: "loc",
        chips: ["type"],
        meta: ["author", "updated"],
      },
      rowActions: [
        {
          id: "open",
          label: "views.list.rowActions.open.label",
          icon: "eye",
          operation: getEntry,
          to: "view:detail",
        },
        {
          id: "edit",
          label: "views.list.rowActions.edit.label",
          icon: "edit",
          operation: updateEntry,
          to: "view:edit",
        },
        {
          id: "preview-link",
          label: "views.list.rowActions.preview-link.label",
          icon: "external",
          operation: mintEntryPreviewToken,
          to: "dialog:preview",
        },
        {
          id: "publish",
          label: "views.list.rowActions.publish.label",
          icon: "send",
          operation: publishEntry,
          to: "dialog:publish",
        },
        {
          id: "pin-to-the-top",
          label: "views.list.rowActions.pin-to-the-top.label",
          icon: "pin",
          operation: pinEntry,
          to: "dialog:pin",
        },
        {
          id: "duplicate",
          label: "views.list.rowActions.duplicate.label",
          icon: "copy",
          operation: duplicateEntry,
          to: "dialog:duplicate",
        },
        {
          id: "move-to-trash",
          label: "views.list.rowActions.move-to-trash.label",
          icon: "trash",
          tone: "danger",
          operation: deleteEntry,
          to: "dialog:delete",
        },
      ],
      bulk: [
        {
          id: "publish",
          label: "views.list.bulk.publish.label",
          icon: "send",
        },
        {
          id: "unpublish",
          label: "views.list.bulk.unpublish.label",
          icon: "eyeOff",
        },
        {
          id: "pin",
          label: "views.list.bulk.pin.label",
          icon: "pin",
        },
        {
          id: "unpin",
          label: "views.list.bulk.unpin.label",
          icon: "x",
        },
        {
          id: "duplicate",
          label: "views.list.bulk.duplicate.label",
          icon: "copy",
        },
        {
          id: "label",
          label: "views.list.bulk.label.label",
          icon: "tags",
        },
        {
          id: "move-to-trash",
          label: "views.list.bulk.move-to-trash.label",
          icon: "trash",
          tone: "danger",
        },
        {
          id: "remove-a-label",
          label: "views.list.bulk.remove-a-label.label",
          icon: "tags",
        },
      ],
      open: "view:detail",
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
        icon: "fileText",
        action: {
          id: "new-entry",
          label: "views.list.empty.action.label",
          icon: "plus",
          to: "view:form",
        },
      },
    },
    trash: {
      kind: "list",
      title: "views.trash.title",
      subtitle: "views.trash.subtitle",
      path: "/content/entries/trash",
      back: "list",
      search: "views.trash.search",
      filters: [
        {
          id: "content-type",
          label: "views.trash.filters.content-type.label",
        },
      ],
      columns: [
        {
          id: "title",
          label: "views.trash.columns.title.label",
          kind: "title",
        },
        {
          id: "type",
          label: "views.trash.columns.type.label",
          kind: "chip",
        },
        {
          id: "was",
          label: "views.trash.columns.was.label",
          kind: "chip",
        },
        {
          id: "when",
          label: "views.trash.columns.when.label",
          kind: "date",
        },
      ],
      card: {
        title: "title",
        sub: "when",
        chips: ["was"],
      },
      rowActions: [
        {
          id: "restore-as-a-draft",
          label: "views.trash.rowActions.restore-as-a-draft.label",
          icon: "undo",
          operation: restoreEntry,
          to: "dialog:restore",
        },
      ],
      empty: {
        title: "views.trash.empty.title",
        body: "views.trash.empty.body",
        icon: "trash",
      },
    },
    detail: {
      kind: "detail",
      title: "title",
      path: "/content/entries/[id]",
      back: "list",
      actions: [
        {
          id: "preview",
          label: "views.detail.actions.preview.label",
          icon: "external",
          operation: mintEntryPreviewToken,
          to: "dialog:preview",
        },
        {
          id: "edit",
          label: "views.detail.actions.edit.label",
          icon: "edit",
          operation: updateEntry,
          to: "view:edit",
        },
        {
          id: "unpublish",
          label: "views.detail.actions.unpublish.label",
          icon: "eyeOff",
          primary: true,
          operation: unpublishEntry,
          to: "dialog:unpublish",
        },
      ],
      more: [
        {
          id: "publish-drafts",
          label: "views.detail.more.publish-drafts.label",
          icon: "send",
          operation: publishEntry,
          to: "dialog:publish",
        },
        {
          id: "schedule",
          label: "views.detail.more.schedule.label",
          icon: "calendar",
          operation: scheduleEntry,
          to: "dialog:schedule",
        },
        {
          id: "change-pin",
          label: "views.detail.more.change-pin.label",
          icon: "pin",
          operation: pinEntry,
          to: "dialog:pin",
        },
        {
          id: "unpin",
          label: "views.detail.more.unpin.label",
          icon: "x",
          operation: unpinEntry,
          toast: "views.detail.more.unpin.toast",
        },
        {
          id: "move-in-the-page-tree",
          label: "views.detail.more.move-in-the-page-tree.label",
          icon: "workflow",
          operation: setEntryParent,
          to: "dialog:parent",
        },
        {
          id: "duplicate",
          label: "views.detail.more.duplicate.label",
          icon: "copy",
          operation: duplicateEntry,
          to: "dialog:duplicate",
        },
        {
          id: "page-layout",
          label: "views.detail.more.page-layout.label",
          icon: "layout",
          operation: listEntryRows,
          to: "view:layout",
        },
        {
          id: "version-history",
          label: "views.detail.more.version-history.label",
          icon: "history",
          operation: listEntryVersions,
          to: "view:versions",
        },
        {
          id: "revoke-preview-links",
          label: "views.detail.more.revoke-preview-links.label",
          icon: "lock",
          operation: revokeEntryPreviewTokens,
          to: "dialog:revoke",
        },
        {
          id: "move-to-trash",
          label: "views.detail.more.move-to-trash.label",
          icon: "trash",
          tone: "danger",
          operation: deleteEntry,
          to: "dialog:delete",
        },
      ],
      callout: {
        id: "callout",
        type: "callout",
        title: "views.detail.callout.title",
        tone: "warning",
        body: "views.detail.callout.body",
        action: {
          id: "duplicate",
          label: "views.detail.callout.action.label",
          icon: "copy",
          to: "dialog:duplicate",
        },
      },
      tabs: [
        {
          id: "content",
          label: "views.detail.tabs.content.label",
          main: [
            {
              id: "fields",
              type: "fields",
              title: "views.detail.tabs.content.main.fields.title",
              actions: [
                {
                  id: "edit",
                  label: "views.detail.tabs.content.main.fields.actions.edit.label",
                  icon: "edit",
                  operation: updateEntry,
                  to: "view:edit",
                },
              ],
              rows: [],
            },
            {
              id: "inherited",
              type: "list",
              title: "views.detail.tabs.content.main.inherited.title",
              actions: [
                {
                  id: "own-vs-inherited",
                  label: "views.detail.tabs.content.main.inherited.actions.own-vs-inherited.label",
                  icon: "columns",
                  operation: getEntryInheritance,
                  to: "dialog:effective",
                },
              ],
              items: [],
            },
          ],
          side: [
            {
              id: "publishing",
              type: "fields",
              title: "views.detail.tabs.content.side.publishing.title",
              actions: [
                {
                  id: "schedule",
                  label: "views.detail.tabs.content.side.publishing.actions.schedule.label",
                  icon: "calendar",
                  to: "dialog:schedule",
                },
              ],
              rows: [
                {
                  id: "status",
                  label: "views.detail.tabs.content.side.publishing.rows.status.label",
                  kind: "chip",
                },
                {
                  id: "first-published",
                  label: "views.detail.tabs.content.side.publishing.rows.first-published.label",
                  kind: "text",
                },
                {
                  id: "publishes-on",
                  label: "views.detail.tabs.content.side.publishing.rows.publishes-on.label",
                  kind: "text",
                },
                {
                  id: "unpublishes-on",
                  label: "views.detail.tabs.content.side.publishing.rows.unpublishes-on.label",
                  kind: "text",
                },
                {
                  id: "template",
                  label: "views.detail.tabs.content.side.publishing.rows.template.label",
                  kind: "bool",
                },
              ],
            },
            {
              id: "seo",
              type: "fields",
              title: "views.detail.tabs.content.side.seo.title",
              rows: [
                {
                  id: "seo-title",
                  label: "views.detail.tabs.content.side.seo.rows.seo-title.label",
                  kind: "text",
                },
                {
                  id: "description",
                  label: "views.detail.tabs.content.side.seo.rows.description.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "visibility",
              type: "list",
              title: "views.detail.tabs.content.side.visibility.title",
              items: [
                {
                  id: "everyone",
                  label: "views.detail.tabs.content.side.visibility.items.everyone.label",
                  description:
                    "views.detail.tabs.content.side.visibility.items.everyone.description",
                  icon: "users",
                },
                {
                  id: "some-roles-only",
                  label: "views.detail.tabs.content.side.visibility.items.some-roles-only.label",
                  description:
                    "views.detail.tabs.content.side.visibility.items.some-roles-only.description",
                  icon: "lock",
                },
              ],
            },
          ],
        },
        {
          id: "terms-and-specs",
          label: "views.detail.tabs.terms-and-specs.label",
          main: [
            {
              id: "spec-sheet",
              type: "fields",
              title: "views.detail.tabs.terms-and-specs.main.spec-sheet.title",
              note: "views.detail.tabs.terms-and-specs.main.spec-sheet.note",
              actions: [
                {
                  id: "fill-values",
                  label:
                    "views.detail.tabs.terms-and-specs.main.spec-sheet.actions.fill-values.label",
                  icon: "edit",
                  operation: getEntrySpecs,
                  to: "dialog:specs",
                },
              ],
              rows: [],
            },
          ],
        },
        {
          id: "prices",
          label: "views.detail.tabs.prices.label",
          main: [
            {
              id: "base-price",
              type: "callout",
              title: "views.detail.tabs.prices.main.base-price.title",
              tone: "info",
              body: "views.detail.tabs.prices.main.base-price.body",
            },
            {
              id: "authored-prices",
              type: "table",
              title: "views.detail.tabs.prices.main.authored-prices.title",
              actions: [
                {
                  id: "add-a-price",
                  label: "views.detail.tabs.prices.main.authored-prices.actions.add-a-price.label",
                  icon: "plus",
                  operation: setEntryPrice,
                  to: "dialog:price",
                },
                {
                  id: "reload",
                  label: "views.detail.tabs.prices.main.authored-prices.actions.reload.label",
                  icon: "refresh",
                  operation: listEntryPrices,
                },
              ],
              columns: [
                {
                  id: "cur",
                  label: "views.detail.tabs.prices.main.authored-prices.columns.cur.label",
                  kind: "code",
                },
                {
                  id: "list",
                  label: "views.detail.tabs.prices.main.authored-prices.columns.list.label",
                  kind: "text",
                },
                {
                  id: "amount",
                  label: "views.detail.tabs.prices.main.authored-prices.columns.amount.label",
                  kind: "money",
                },
                {
                  id: "compare",
                  label: "views.detail.tabs.prices.main.authored-prices.columns.compare.label",
                  kind: "money",
                },
                {
                  id: "valid",
                  label: "views.detail.tabs.prices.main.authored-prices.columns.valid.label",
                  kind: "text",
                },
                {
                  id: "s",
                  label: "views.detail.tabs.prices.main.authored-prices.columns.s.label",
                  kind: "chip",
                },
              ],
              rowActions: [
                {
                  id: "edit",
                  label: "views.detail.tabs.prices.main.authored-prices.rowActions.edit.label",
                  icon: "edit",
                  operation: setEntryPrice,
                  to: "dialog:price",
                },
                {
                  id: "remove-price",
                  label:
                    "views.detail.tabs.prices.main.authored-prices.rowActions.remove-price.label",
                  icon: "trash",
                  tone: "danger",
                  operation: deleteEntryPrice,
                  to: "dialog:deletePrice",
                },
              ],
              foot: "add-a-price",
            },
          ],
        },
        {
          id: "translations",
          label: "views.detail.tabs.translations.label",
          main: [
            {
              id: "translation-group",
              type: "table",
              title: "views.detail.tabs.translations.main.translation-group.title",
              actions: [
                {
                  id: "add-a-translation",
                  label:
                    "views.detail.tabs.translations.main.translation-group.actions.add-a-translation.label",
                  icon: "plus",
                  operation: createEntryTranslation,
                  to: "dialog:addTranslation",
                },
                {
                  id: "reload",
                  label:
                    "views.detail.tabs.translations.main.translation-group.actions.reload.label",
                  icon: "refresh",
                  operation: getEntryTranslationGroup,
                },
                {
                  id: "link-another-entry",
                  label:
                    "views.detail.tabs.translations.main.translation-group.actions.link-another-entry.label",
                  icon: "link",
                  operation: linkEntryTranslation,
                  to: "dialog:link",
                },
              ],
              columns: [
                {
                  id: "loc",
                  label: "views.detail.tabs.translations.main.translation-group.columns.loc.label",
                  kind: "code",
                },
                {
                  id: "t",
                  label: "views.detail.tabs.translations.main.translation-group.columns.t.label",
                  kind: "title",
                },
                {
                  id: "s",
                  label: "views.detail.tabs.translations.main.translation-group.columns.s.label",
                  kind: "chip",
                },
              ],
              rowActions: [
                {
                  id: "open",
                  label:
                    "views.detail.tabs.translations.main.translation-group.rowActions.open.label",
                  icon: "eye",
                  to: "view:detail",
                },
                {
                  id: "detach-from-the-group",
                  label:
                    "views.detail.tabs.translations.main.translation-group.rowActions.detach-from-the-group.label",
                  icon: "x",
                  operation: unlinkEntryTranslation,
                  to: "dialog:unlink",
                },
              ],
              foot: "add-a-translation",
            },
            {
              id: "stats",
              type: "stats",
              items: [
                {
                  id: "covered",
                  label: "views.detail.tabs.translations.main.stats.items.covered.label",
                  kind: "text",
                },
                {
                  id: "stale",
                  label: "views.detail.tabs.translations.main.stats.items.stale.label",
                  kind: "text",
                },
                {
                  id: "missing",
                  label: "views.detail.tabs.translations.main.stats.items.missing.label",
                  kind: "text",
                },
                {
                  id: "awaiting-review",
                  label: "views.detail.tabs.translations.main.stats.items.awaiting-review.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "translation-coverage",
              type: "list",
              title: "views.detail.tabs.translations.main.translation-coverage.title",
              actions: [
                {
                  id: "recount",
                  label:
                    "views.detail.tabs.translations.main.translation-coverage.actions.recount.label",
                  icon: "refresh",
                  operation: getEntryTranslationCoverage,
                },
                {
                  id: "machine-translate",
                  label:
                    "views.detail.tabs.translations.main.translation-coverage.actions.machine-translate.label",
                  icon: "sparkles",
                  operation: translateEntry,
                  to: "dialog:translate",
                },
              ],
              items: [],
            },
            {
              id: "last-translation-job",
              type: "list",
              title: "views.detail.tabs.translations.main.last-translation-job.title",
              items: [],
            },
          ],
        },
        {
          id: "references",
          label: "views.detail.tabs.references.label",
          main: [
            {
              id: "entries-that-point-to-this-one",
              type: "table",
              title: "views.detail.tabs.references.main.entries-that-point-to-this-one.title",
              note: "views.detail.tabs.references.main.entries-that-point-to-this-one.note",
              actions: [
                {
                  id: "reload",
                  label:
                    "views.detail.tabs.references.main.entries-that-point-to-this-one.actions.reload.label",
                  icon: "refresh",
                  operation: listIncomingEntryReferences,
                },
              ],
              columns: [
                {
                  id: "t",
                  label:
                    "views.detail.tabs.references.main.entries-that-point-to-this-one.columns.t.label",
                  kind: "title",
                },
                {
                  id: "f",
                  label:
                    "views.detail.tabs.references.main.entries-that-point-to-this-one.columns.f.label",
                  kind: "code",
                },
                {
                  id: "s",
                  label:
                    "views.detail.tabs.references.main.entries-that-point-to-this-one.columns.s.label",
                  kind: "chip",
                },
              ],
              rowActions: [
                {
                  id: "open",
                  label:
                    "views.detail.tabs.references.main.entries-that-point-to-this-one.rowActions.open.label",
                  icon: "eye",
                  to: "view:detail",
                },
              ],
            },
          ],
        },
      ],
    },
    form: {
      kind: "custom",
      title: "views.form.title",
      subtitle: "views.form.subtitle",
      path: "/content/entries/new",
      back: "list",
      submit: {
        id: "submit",
        label: "views.form.submit.label",
        operation: createEntry,
        toast: "views.form.submit.toast",
      },
    },
    edit: {
      kind: "custom",
      title: "views.edit.title",
      subtitle: "views.edit.subtitle",
      path: "/content/entries/[id]/edit",
      back: "detail",
      submit: {
        id: "submit",
        label: "views.edit.submit.label",
        operation: updateEntry,
        toast: "views.edit.submit.toast",
      },
    },
    layout: {
      kind: "blocks",
      title: "views.layout.title",
      subtitle: "views.layout.subtitle",
      path: "/content/entries/[id]/layout",
      back: "detail",
      actions: [
        {
          id: "apply-a-template",
          label: "views.layout.actions.apply-a-template.label",
          icon: "grid",
          operation: applyEntryLayoutTemplate,
          to: "dialog:applyTemplate",
        },
        {
          id: "copy-a-row-from-another-page",
          label: "views.layout.actions.copy-a-row-from-another-page.label",
          icon: "copy",
          operation: copyEntryRow,
          to: "dialog:copyRow",
        },
        {
          id: "add-a-block",
          label: "views.layout.actions.add-a-block.label",
          icon: "plus",
          operation: addEntryBlock,
          to: "dialog:addBlock",
        },
        {
          id: "add-a-row",
          label: "views.layout.actions.add-a-row.label",
          icon: "layout",
          primary: true,
          operation: addEntryRow,
          to: "dialog:addRow",
        },
      ],
      more: [
        {
          id: "reload",
          label: "views.layout.more.reload.label",
          icon: "refresh",
          operation: listEntryRows,
        },
      ],
      tabs: [
        {
          id: "all",
          label: "views.layout.tabs.all.label",
          main: [
            {
              id: "rows",
              type: "table",
              title: "views.layout.tabs.all.main.rows.title",
              width: "half",
              columns: [
                {
                  id: "r",
                  label: "views.layout.tabs.all.main.rows.columns.r.label",
                  kind: "title",
                },
                {
                  id: "n",
                  label: "views.layout.tabs.all.main.rows.columns.n.label",
                  kind: "num",
                },
              ],
              rowActions: [
                {
                  id: "change-shape",
                  label: "views.layout.tabs.all.main.rows.rowActions.change-shape.label",
                  icon: "columns",
                  operation: updateEntryRow,
                  to: "dialog:reshape",
                },
                {
                  id: "move-up",
                  label: "views.layout.tabs.all.main.rows.rowActions.move-up.label",
                  icon: "chevUp",
                  operation: reorderEntryRows,
                  toast: "views.layout.tabs.all.main.rows.rowActions.move-up.toast",
                },
                {
                  id: "remove-row",
                  label: "views.layout.tabs.all.main.rows.rowActions.remove-row.label",
                  icon: "trash",
                  tone: "danger",
                  operation: removeEntryRow,
                  to: "dialog:removeRow",
                },
              ],
            },
            {
              id: "blocks",
              type: "table",
              title: "views.layout.tabs.all.main.blocks.title",
              columns: [],
              rowActions: [
                {
                  id: "edit-data-and-timing",
                  label: "views.layout.tabs.all.main.blocks.rowActions.edit-data-and-timing.label",
                  icon: "edit",
                  operation: updateEntryBlock,
                  to: "dialog:editBlock",
                },
                {
                  id: "move-to-another-column",
                  label:
                    "views.layout.tabs.all.main.blocks.rowActions.move-to-another-column.label",
                  icon: "columns",
                  operation: arrangeEntryLayout,
                  to: "dialog:moveBlock",
                },
                {
                  id: "move-block-up",
                  label: "views.layout.tabs.all.main.blocks.rowActions.move-block-up.label",
                  icon: "chevUp",
                  operation: arrangeEntryLayout,
                  toast: "views.layout.tabs.all.main.blocks.rowActions.move-block-up.toast",
                },
                {
                  id: "remove-block",
                  label: "views.layout.tabs.all.main.blocks.rowActions.remove-block.label",
                  icon: "trash",
                  tone: "danger",
                  operation: removeEntryBlock,
                  to: "dialog:removeBlock",
                },
              ],
            },
          ],
        },
      ],
    },
    versions: {
      kind: "blocks",
      title: "views.versions.title",
      subtitle: "views.versions.subtitle",
      path: "/content/entries/[id]/versions",
      back: "detail",
      tabs: [
        {
          id: "all",
          label: "views.versions.tabs.all.label",
          main: [
            {
              id: "table",
              type: "table",
              columns: [
                {
                  id: "e",
                  label: "views.versions.tabs.all.main.table.columns.e.label",
                  kind: "chip",
                },
                {
                  id: "t",
                  label: "views.versions.tabs.all.main.table.columns.t.label",
                  kind: "title",
                },
                {
                  id: "s",
                  label: "views.versions.tabs.all.main.table.columns.s.label",
                  kind: "chip",
                },
                {
                  id: "who",
                  label: "views.versions.tabs.all.main.table.columns.who.label",
                  kind: "person",
                },
                {
                  id: "when",
                  label: "views.versions.tabs.all.main.table.columns.when.label",
                  kind: "date",
                },
              ],
              rowActions: [
                {
                  id: "view-and-compare",
                  label: "views.versions.tabs.all.main.table.rowActions.view-and-compare.label",
                  icon: "columns",
                  operation: getEntryVersion,
                  to: "dialog:version",
                },
                {
                  id: "roll-back-to-this",
                  label: "views.versions.tabs.all.main.table.rowActions.roll-back-to-this.label",
                  icon: "undo",
                  operation: rollbackEntryVersion,
                  to: "dialog:rollback",
                },
              ],
            },
          ],
        },
      ],
    },
  },
  dialogs: {
    publish: {
      kind: "confirm",
      icon: "send",
      title: "dialogs.publish.title",
      body: "dialogs.publish.body",
      confirm: {
        id: "confirm",
        label: "dialogs.publish.confirm.label",
        operation: publishEntry,
      },
      toast: "dialogs.publish.toast",
    },
    unpublish: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.unpublish.title",
      body: "dialogs.unpublish.body",
      confirm: {
        id: "confirm",
        label: "dialogs.unpublish.confirm.label",
        operation: unpublishEntry,
      },
      toast: "dialogs.unpublish.toast",
    },
    schedule: {
      kind: "form",
      icon: "calendar",
      title: "dialogs.schedule.title",
      callout: {
        tone: "info",
        body: "dialogs.schedule.callout.body",
      },
      fields: [
        {
          id: "pub",
          label: "dialogs.schedule.fields.pub.label",
          kind: "datetime",
          help: "dialogs.schedule.fields.pub.help",
        },
        {
          id: "unpub",
          label: "dialogs.schedule.fields.unpub.label",
          kind: "datetime",
          help: "dialogs.schedule.fields.unpub.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.schedule.confirm.label",
        operation: scheduleEntry,
      },
      toast: "dialogs.schedule.toast",
    },
    pin: {
      kind: "form",
      icon: "pin",
      title: "dialogs.pin.title",
      body: "dialogs.pin.body",
      fields: [
        {
          id: "order",
          label: "dialogs.pin.fields.order.label",
          kind: "number",
          help: "dialogs.pin.fields.order.help",
        },
        {
          id: "until",
          label: "dialogs.pin.fields.until.label",
          kind: "datetime",
          help: "dialogs.pin.fields.until.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.pin.confirm.label",
        operation: pinEntry,
      },
      toast: "dialogs.pin.toast",
    },
    parent: {
      kind: "form",
      icon: "workflow",
      title: "dialogs.parent.title",
      fields: [
        {
          id: "parent",
          label: "dialogs.parent.fields.parent.label",
          kind: "select",
          help: "dialogs.parent.fields.parent.help",
        },
        {
          id: "top",
          label: "dialogs.parent.fields.top.label",
          kind: "toggle",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.parent.confirm.label",
        operation: setEntryParent,
      },
      toast: "dialogs.parent.toast",
    },
    duplicate: {
      kind: "form",
      icon: "copy",
      title: "dialogs.duplicate.title",
      body: "dialogs.duplicate.body",
      fields: [
        {
          id: "title",
          label: "dialogs.duplicate.fields.title.label",
          kind: "text",
        },
        {
          id: "slug",
          label: "dialogs.duplicate.fields.slug.label",
          kind: "slug",
          width: "half",
          prefix: "/blog/",
          help: "dialogs.duplicate.fields.slug.help",
        },
        {
          id: "count",
          label: "dialogs.duplicate.fields.count.label",
          kind: "number",
          width: "half",
          help: "dialogs.duplicate.fields.count.help",
        },
        {
          id: "scope",
          label: "dialogs.duplicate.fields.scope.label",
          kind: "checks",
          options: [
            {
              id: "fields",
              label: "dialogs.duplicate.fields.scope.options.fields.label",
            },
            {
              id: "blocks-and-layout",
              label: "dialogs.duplicate.fields.scope.options.blocks-and-layout.label",
            },
            {
              id: "terms",
              label: "dialogs.duplicate.fields.scope.options.terms.label",
            },
            {
              id: "specs",
              label: "dialogs.duplicate.fields.scope.options.specs.label",
            },
            {
              id: "attachments",
              label: "dialogs.duplicate.fields.scope.options.attachments.label",
            },
            {
              id: "references",
              label: "dialogs.duplicate.fields.scope.options.references.label",
            },
            {
              id: "prices",
              label: "dialogs.duplicate.fields.scope.options.prices.label",
            },
            {
              id: "child-pages-up-to-5-levels",
              label: "dialogs.duplicate.fields.scope.options.child-pages-up-to-5-levels.label",
            },
          ],
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.duplicate.confirm.label",
        operation: duplicateEntry,
      },
      toast: "dialogs.duplicate.toast",
    },
    delete: {
      kind: "form",
      tone: "danger",
      title: "dialogs.delete.title",
      body: "dialogs.delete.body",
      callout: {
        tone: "danger",
        body: "dialogs.delete.callout.body",
      },
      design: ["list"],
      confirm: {
        id: "confirm",
        label: "dialogs.delete.confirm.label",
        operation: deleteEntry,
      },
      toast: "dialogs.delete.toast",
    },
    restore: {
      kind: "confirm",
      icon: "undo",
      title: "dialogs.restore.title",
      body: "dialogs.restore.body",
      confirm: {
        id: "confirm",
        label: "dialogs.restore.confirm.label",
        operation: restoreEntry,
      },
      toast: "dialogs.restore.toast",
    },
    preview: {
      kind: "form",
      icon: "external",
      title: "dialogs.preview.title",
      body: "dialogs.preview.body",
      design: ["code", "fields", "callout"],
      confirm: {
        id: "confirm",
        label: "dialogs.preview.confirm.label",
        operation: mintEntryPreviewToken,
      },
      toast: "dialogs.preview.toast",
    },
    revoke: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.revoke.title",
      body: "dialogs.revoke.body",
      confirm: {
        id: "confirm",
        label: "dialogs.revoke.confirm.label",
        operation: revokeEntryPreviewTokens,
      },
      toast: "dialogs.revoke.toast",
    },
    effective: {
      kind: "form",
      icon: "columns",
      title: "dialogs.effective.title",
      body: "dialogs.effective.body",
      design: ["table"],
      confirm: {
        id: "confirm",
        label: "dialogs.effective.confirm.label",
      },
    },
    specs: {
      kind: "confirm",
      icon: "table",
      title: "dialogs.specs.title",
      body: "dialogs.specs.body",
      callout: {
        tone: "warning",
        body: "dialogs.specs.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.specs.confirm.label",
        operation: setEntrySpecs,
      },
      toast: "dialogs.specs.toast",
    },
    price: {
      kind: "form",
      icon: "coins",
      title: "dialogs.price.title",
      callout: {
        tone: "warning",
        body: "dialogs.price.callout.body",
      },
      fields: [
        {
          id: "cur",
          label: "dialogs.price.fields.cur.label",
          kind: "select",
          required: true,
          width: "half",
        },
        {
          id: "list",
          label: "dialogs.price.fields.list.label",
          kind: "select",
          width: "half",
        },
        {
          id: "amt",
          label: "dialogs.price.fields.amt.label",
          kind: "money",
          required: true,
          ltr: true,
          width: "half",
          help: "dialogs.price.fields.amt.help",
        },
        {
          id: "cmp",
          label: "dialogs.price.fields.cmp.label",
          kind: "money",
          ltr: true,
          width: "half",
        },
        {
          id: "from",
          label: "dialogs.price.fields.from.label",
          kind: "datetime",
          width: "half",
        },
        {
          id: "until",
          label: "dialogs.price.fields.until.label",
          kind: "datetime",
          width: "half",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.price.confirm.label",
        operation: setEntryPrice,
      },
      toast: "dialogs.price.toast",
    },
    deletePrice: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.deletePrice.title",
      body: "dialogs.deletePrice.body",
      confirm: {
        id: "confirm",
        label: "dialogs.deletePrice.confirm.label",
        operation: deleteEntryPrice,
      },
      toast: "dialogs.deletePrice.toast",
    },
    addTranslation: {
      kind: "form",
      icon: "languages",
      title: "dialogs.addTranslation.title",
      fields: [
        {
          id: "loc",
          label: "dialogs.addTranslation.fields.loc.label",
          kind: "select",
          required: true,
        },
        {
          id: "mode",
          label: "dialogs.addTranslation.fields.mode.label",
          kind: "radio",
          options: [
            {
              id: "a-copy-of-this-entry",
              label: "dialogs.addTranslation.fields.mode.options.a-copy-of-this-entry.label",
              description:
                "dialogs.addTranslation.fields.mode.options.a-copy-of-this-entry.description",
            },
            {
              id: "blank",
              label: "dialogs.addTranslation.fields.mode.options.blank.label",
              description: "dialogs.addTranslation.fields.mode.options.blank.description",
            },
          ],
        },
        {
          id: "slug",
          label: "dialogs.addTranslation.fields.slug.label",
          kind: "slug",
          prefix: "/blog/",
          help: "dialogs.addTranslation.fields.slug.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.addTranslation.confirm.label",
        operation: createEntryTranslation,
      },
      toast: "dialogs.addTranslation.toast",
    },
    link: {
      kind: "form",
      icon: "link",
      title: "dialogs.link.title",
      body: "dialogs.link.body",
      fields: [
        {
          id: "target",
          label: "dialogs.link.fields.target.label",
          kind: "select",
          required: true,
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.link.confirm.label",
        operation: linkEntryTranslation,
      },
      toast: "dialogs.link.toast",
    },
    unlink: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.unlink.title",
      body: "dialogs.unlink.body",
      confirm: {
        id: "confirm",
        label: "dialogs.unlink.confirm.label",
        operation: unlinkEntryTranslation,
      },
      toast: "dialogs.unlink.toast",
    },
    translate: {
      kind: "form",
      icon: "sparkles",
      title: "dialogs.translate.title",
      callout: {
        tone: "info",
        body: "dialogs.translate.callout.body",
      },
      fields: [
        {
          id: "to",
          label: "dialogs.translate.fields.to.label",
          kind: "checks",
        },
        {
          id: "mode",
          label: "dialogs.translate.fields.mode.label",
          kind: "radio",
          options: [
            {
              id: "only-missing-languages",
              label: "dialogs.translate.fields.mode.options.only-missing-languages.label",
              description:
                "dialogs.translate.fields.mode.options.only-missing-languages.description",
            },
            {
              id: "only-stale-fields",
              label: "dialogs.translate.fields.mode.options.only-stale-fields.label",
              description: "dialogs.translate.fields.mode.options.only-stale-fields.description",
            },
            {
              id: "overwrite",
              label: "dialogs.translate.fields.mode.options.overwrite.label",
              description: "dialogs.translate.fields.mode.options.overwrite.description",
            },
          ],
        },
        {
          id: "only",
          label: "dialogs.translate.fields.only.label",
          kind: "tags",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.translate.confirm.label",
        operation: translateEntry,
      },
      toast: "dialogs.translate.toast",
    },
    job: {
      kind: "form",
      icon: "sparkles",
      title: "dialogs.job.title",
      design: ["steps", "table", "fields"],
      confirm: {
        id: "confirm",
        label: "dialogs.job.confirm.label",
      },
    },
    addRow: {
      kind: "form",
      icon: "layout",
      title: "dialogs.addRow.title",
      fields: [
        {
          id: "shape",
          label: "dialogs.addRow.fields.shape.label",
          kind: "radio",
        },
        {
          id: "in",
          label: "dialogs.addRow.fields.in.label",
          kind: "select",
          help: "dialogs.addRow.fields.in.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.addRow.confirm.label",
        operation: addEntryRow,
      },
      toast: "dialogs.addRow.toast",
    },
    reshape: {
      kind: "form",
      icon: "columns",
      title: "dialogs.reshape.title",
      callout: {
        tone: "danger",
        body: "dialogs.reshape.callout.body",
      },
      fields: [
        {
          id: "shape",
          label: "dialogs.reshape.fields.shape.label",
          kind: "select",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.reshape.confirm.label",
        operation: updateEntryRow,
      },
      toast: "dialogs.reshape.toast",
    },
    removeRow: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.removeRow.title",
      body: "dialogs.removeRow.body",
      confirm: {
        id: "confirm",
        label: "dialogs.removeRow.confirm.label",
        operation: removeEntryRow,
      },
      toast: "dialogs.removeRow.toast",
    },
    copyRow: {
      kind: "form",
      icon: "copy",
      title: "dialogs.copyRow.title",
      body: "dialogs.copyRow.body",
      fields: [
        {
          id: "page",
          label: "dialogs.copyRow.fields.page.label",
          kind: "select",
          required: true,
        },
        {
          id: "row",
          label: "dialogs.copyRow.fields.row.label",
          kind: "select",
          required: true,
        },
        {
          id: "pos",
          label: "dialogs.copyRow.fields.pos.label",
          kind: "select",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.copyRow.confirm.label",
        operation: copyEntryRow,
      },
      toast: "dialogs.copyRow.toast",
    },
    addBlock: {
      kind: "form",
      icon: "plus",
      title: "dialogs.addBlock.title",
      fields: [
        {
          id: "type",
          label: "dialogs.addBlock.fields.type.label",
          kind: "select",
          required: true,
        },
        {
          id: "col",
          label: "dialogs.addBlock.fields.col.label",
          kind: "select",
          help: "dialogs.addBlock.fields.col.help",
        },
        {
          id: "from",
          label: "dialogs.addBlock.fields.from.label",
          kind: "datetime",
          width: "half",
        },
        {
          id: "until",
          label: "dialogs.addBlock.fields.until.label",
          kind: "datetime",
          width: "half",
        },
        {
          id: "ent",
          label: "dialogs.addBlock.fields.ent.label",
          kind: "select",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.addBlock.confirm.label",
        operation: addEntryBlock,
      },
      toast: "dialogs.addBlock.toast",
    },
    editBlock: {
      kind: "form",
      icon: "edit",
      title: "dialogs.editBlock.title",
      fields: [
        {
          id: "from",
          label: "dialogs.editBlock.fields.from.label",
          kind: "datetime",
          width: "half",
        },
        {
          id: "until",
          label: "dialogs.editBlock.fields.until.label",
          kind: "datetime",
          width: "half",
        },
        {
          id: "ent",
          label: "dialogs.editBlock.fields.ent.label",
          kind: "select",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.editBlock.confirm.label",
        operation: updateEntryBlock,
      },
      toast: "dialogs.editBlock.toast",
    },
    removeBlock: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.removeBlock.title",
      body: "dialogs.removeBlock.body",
      confirm: {
        id: "confirm",
        label: "dialogs.removeBlock.confirm.label",
        operation: removeEntryBlock,
      },
      toast: "dialogs.removeBlock.toast",
    },
    applyTemplate: {
      kind: "form",
      icon: "grid",
      title: "dialogs.applyTemplate.title",
      callout: {
        tone: "warning",
        body: "dialogs.applyTemplate.callout.body",
      },
      fields: [
        {
          id: "tpl",
          label: "dialogs.applyTemplate.fields.tpl.label",
          kind: "select",
          required: true,
        },
        {
          id: "mode",
          label: "dialogs.applyTemplate.fields.mode.label",
          kind: "radio",
          options: [
            {
              id: "add-below-the-current-layout",
              label: "dialogs.applyTemplate.fields.mode.options.add-below-the-current-layout.label",
              description:
                "dialogs.applyTemplate.fields.mode.options.add-below-the-current-layout.description",
            },
            {
              id: "replace-it",
              label: "dialogs.applyTemplate.fields.mode.options.replace-it.label",
              description: "dialogs.applyTemplate.fields.mode.options.replace-it.description",
            },
          ],
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.applyTemplate.confirm.label",
        operation: applyEntryLayoutTemplate,
      },
      toast: "dialogs.applyTemplate.toast",
    },
    version: {
      kind: "form",
      icon: "history",
      title: "dialogs.version.title",
      design: ["table"],
      confirm: {
        id: "confirm",
        label: "dialogs.version.confirm.label",
      },
    },
    rollback: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.rollback.title",
      body: "dialogs.rollback.body",
      callout: {
        tone: "warning",
        body: "dialogs.rollback.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.rollback.confirm.label",
        operation: rollbackEntryVersion,
      },
      toast: "dialogs.rollback.toast",
    },
    moveBlock: {
      kind: "form",
      icon: "columns",
      title: "dialogs.moveBlock.title",
      fields: [
        {
          id: "column",
          label: "dialogs.moveBlock.fields.column.label",
          kind: "select",
          required: true,
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.moveBlock.confirm.label",
        operation: arrangeEntryLayout,
      },
      toast: "dialogs.moveBlock.toast",
    },
  },
};
