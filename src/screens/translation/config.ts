/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  approveTranslationReview,
  createGlossaryTerm,
  deleteGlossaryTerm,
  estimateBulkTranslation,
  getBulkTranslation,
  getLocaleDefaultImpact,
  getTranslatableFields,
  getTranslationCoverage,
  getTranslationMemorySavings,
  getTranslationReview,
  importGlossaryTerms,
  listGlossaryTerms,
  listTranslatableTypes,
  listTranslationMemory,
  listTranslationReviews,
  rejectTranslationReview,
  saveTranslations,
  startBulkTranslation,
  updateGlossaryTerm,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "translation",
  nav: "content.translation",
  title: "title",
  operations: [
    approveTranslationReview,
    createGlossaryTerm,
    deleteGlossaryTerm,
    estimateBulkTranslation,
    getBulkTranslation,
    getLocaleDefaultImpact,
    getTranslatableFields,
    getTranslationCoverage,
    getTranslationMemorySavings,
    getTranslationReview,
    importGlossaryTerms,
    listGlossaryTerms,
    listTranslatableTypes,
    listTranslationMemory,
    listTranslationReviews,
    rejectTranslationReview,
    saveTranslations,
    startBulkTranslation,
    updateGlossaryTerm,
  ],
  views: {
    coverage: {
      kind: "custom",
      title: "views.coverage.title",
      subtitle: "views.coverage.subtitle",
      path: "/content/translation",
      actions: [
        {
          id: "review-queue",
          label: "views.coverage.actions.review-queue.label",
          icon: "inbox",
          operation: listTranslationReviews,
          to: "view:review",
        },
        {
          id: "glossary",
          label: "views.coverage.actions.glossary.label",
          icon: "languages",
          operation: listGlossaryTerms,
          to: "view:glossary",
        },
        {
          id: "memory",
          label: "views.coverage.actions.memory.label",
          icon: "database",
          operation: listTranslationMemory,
          to: "view:memory",
        },
        {
          id: "bulk-translate-entries",
          label: "views.coverage.actions.bulk-translate-entries.label",
          icon: "sparkles",
          primary: true,
          operation: estimateBulkTranslation,
          to: "dialog:bulk",
        },
      ],
    },
    record: {
      kind: "custom",
      title: "views.record.title",
      subtitle: "views.record.subtitle",
      path: "/content/translation/records/[entityType]/[id]",
      back: "coverage",
      submit: {
        id: "submit",
        label: "views.record.submit.label",
        operation: saveTranslations,
        toast: "views.record.submit.toast",
      },
    },
    review: {
      kind: "list",
      title: "views.review.title",
      path: "/content/translation/review",
      back: "coverage",
      columns: [
        {
          id: "t",
          label: "views.review.columns.t.label",
          kind: "title",
        },
        {
          id: "l",
          label: "views.review.columns.l.label",
          kind: "code",
        },
        {
          id: "s",
          label: "views.review.columns.s.label",
          kind: "chip",
        },
        {
          id: "n",
          label: "views.review.columns.n.label",
          kind: "num",
        },
        {
          id: "p",
          label: "views.review.columns.p.label",
          kind: "chips",
        },
        {
          id: "u",
          label: "views.review.columns.u.label",
          kind: "date",
        },
      ],
      card: {
        title: "t",
        sub: "l",
        chips: ["s"],
        meta: ["u"],
        end: "n",
      },
      rowActions: [
        {
          id: "review",
          label: "views.review.rowActions.review.label",
          icon: "eye",
          operation: getTranslationReview,
          to: "view:sheet",
        },
        {
          id: "approve",
          label: "views.review.rowActions.approve.label",
          icon: "check",
          operation: approveTranslationReview,
          to: "dialog:approve",
        },
        {
          id: "reject",
          label: "views.review.rowActions.reject.label",
          icon: "x",
          tone: "danger",
          operation: rejectTranslationReview,
          to: "dialog:reject",
        },
      ],
      open: "view:sheet",
      callout: {
        tone: "info",
        body: "views.review.callout.body",
      },
      empty: {
        title: "views.review.empty.title",
        body: "views.review.empty.body",
        icon: "check",
      },
    },
    sheet: {
      kind: "detail",
      title: "title",
      path: "/content/translation/review/[id]",
      back: "review",
      actions: [
        {
          id: "reject",
          label: "views.sheet.actions.reject.label",
          icon: "x",
          operation: rejectTranslationReview,
          to: "dialog:reject",
        },
        {
          id: "approve",
          label: "views.sheet.actions.approve.label",
          icon: "check",
          primary: true,
          operation: approveTranslationReview,
          to: "dialog:approve",
        },
      ],
      more: [
        {
          id: "correct-in-the-entry-editor",
          label: "views.sheet.more.correct-in-the-entry-editor.label",
          icon: "edit",
        },
      ],
      callout: {
        id: "callout",
        type: "callout",
        tone: "info",
        body: "views.sheet.callout.body",
      },
      tabs: [
        {
          id: "fields",
          label: "views.sheet.tabs.fields.label",
          main: [
            {
              id: "source-next-to-machine-text",
              type: "table",
              title: "views.sheet.tabs.fields.main.source-next-to-machine-text.title",
              columns: [
                {
                  id: "f",
                  label: "views.sheet.tabs.fields.main.source-next-to-machine-text.columns.f.label",
                  kind: "code",
                },
                {
                  id: "s",
                  label: "views.sheet.tabs.fields.main.source-next-to-machine-text.columns.s.label",
                  kind: "text",
                },
                {
                  id: "m",
                  label: "views.sheet.tabs.fields.main.source-next-to-machine-text.columns.m.label",
                  kind: "text",
                },
                {
                  id: "c",
                  label: "views.sheet.tabs.fields.main.source-next-to-machine-text.columns.c.label",
                  kind: "chip",
                },
              ],
            },
          ],
        },
      ],
    },
    glossary: {
      kind: "list",
      title: "views.glossary.title",
      path: "/content/translation/glossary",
      back: "coverage",
      actions: [
        {
          id: "import",
          label: "views.glossary.actions.import.label",
          icon: "upload",
          operation: importGlossaryTerms,
          to: "dialog:import",
        },
        {
          id: "new-term",
          label: "views.glossary.actions.new-term.label",
          icon: "plus",
          primary: true,
          operation: createGlossaryTerm,
          to: "dialog:term",
        },
      ],
      columns: [
        {
          id: "t",
          label: "views.glossary.columns.t.label",
          kind: "code",
        },
        {
          id: "g",
          label: "views.glossary.columns.g.label",
          kind: "chips",
        },
        {
          id: "u",
          label: "views.glossary.columns.u.label",
          kind: "date",
        },
      ],
      card: {
        title: "t",
        meta: ["u"],
      },
      rowActions: [
        {
          id: "edit",
          label: "views.glossary.rowActions.edit.label",
          icon: "edit",
          operation: updateGlossaryTerm,
          to: "dialog:termEdit",
        },
        {
          id: "delete",
          label: "views.glossary.rowActions.delete.label",
          icon: "trash",
          tone: "danger",
          operation: deleteGlossaryTerm,
          to: "dialog:deleteTerm",
        },
      ],
      open: "dialog:termEdit",
      empty: {
        title: "views.glossary.empty.title",
        body: "views.glossary.empty.body",
        icon: "languages",
        action: {
          id: "new-term",
          label: "views.glossary.empty.action.label",
          icon: "plus",
          to: "dialog:term",
        },
      },
    },
    memory: {
      kind: "blocks",
      title: "views.memory.title",
      subtitle: "views.memory.subtitle",
      path: "/content/translation/memory",
      back: "coverage",
      tabs: [
        {
          id: "all",
          label: "views.memory.tabs.all.label",
          main: [
            {
              id: "stats",
              type: "stats",
              items: [
                {
                  id: "versions-served-from-memory",
                  label: "views.memory.tabs.all.main.stats.items.versions-served-from-memory.label",
                  kind: "text",
                },
                {
                  id: "characters-served",
                  label: "views.memory.tabs.all.main.stats.items.characters-served.label",
                  kind: "text",
                },
                {
                  id: "saved",
                  label: "views.memory.tabs.all.main.stats.items.saved.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "callout",
              type: "callout",
              tone: "warning",
              body: "views.memory.tabs.all.main.callout.body",
            },
            {
              id: "callout-2",
              type: "callout",
              tone: "info",
              body: "views.memory.tabs.all.main.callout-2.body",
            },
            {
              id: "units-newest-first",
              type: "table",
              title: "views.memory.tabs.all.main.units-newest-first.title",
              columns: [
                {
                  id: "l",
                  label: "views.memory.tabs.all.main.units-newest-first.columns.l.label",
                  kind: "code",
                },
                {
                  id: "c",
                  label: "views.memory.tabs.all.main.units-newest-first.columns.c.label",
                  kind: "code",
                },
                {
                  id: "s",
                  label: "views.memory.tabs.all.main.units-newest-first.columns.s.label",
                  kind: "text",
                },
                {
                  id: "t",
                  label: "views.memory.tabs.all.main.units-newest-first.columns.t.label",
                  kind: "text",
                },
                {
                  id: "v",
                  label: "views.memory.tabs.all.main.units-newest-first.columns.v.label",
                  kind: "chip",
                },
              ],
            },
          ],
        },
      ],
    },
    run: {
      kind: "blocks",
      title: "views.run.title",
      path: "/content/translation/runs/[id]",
      back: "coverage",
      actions: [
        {
          id: "refresh",
          label: "views.run.actions.refresh.label",
          icon: "refresh",
          operation: getBulkTranslation,
        },
        {
          id: "try-again",
          label: "views.run.actions.try-again.label",
          icon: "sparkles",
          operation: estimateBulkTranslation,
          to: "dialog:bulk",
        },
        {
          id: "go-to-review",
          label: "views.run.actions.go-to-review.label",
          icon: "inbox",
          primary: true,
          to: "view:review",
        },
      ],
      tabs: [
        {
          id: "all",
          label: "views.run.tabs.all.label",
          main: [
            {
              id: "bars",
              type: "custom",
              design: "bars",
            },
            {
              id: "stats",
              type: "stats",
              items: [
                {
                  id: "done",
                  label: "views.run.tabs.all.main.stats.items.done.label",
                  kind: "text",
                },
                {
                  id: "partly",
                  label: "views.run.tabs.all.main.stats.items.partly.label",
                  kind: "text",
                },
                {
                  id: "failed",
                  label: "views.run.tabs.all.main.stats.items.failed.label",
                  kind: "text",
                },
                {
                  id: "pending",
                  label: "views.run.tabs.all.main.stats.items.pending.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "cost",
              type: "fields",
              title: "views.run.tabs.all.main.cost.title",
              width: "half",
              rows: [
                {
                  id: "estimate",
                  label: "views.run.tabs.all.main.cost.rows.estimate.label",
                  kind: "money",
                },
                {
                  id: "characters-estimated",
                  label: "views.run.tabs.all.main.cost.rows.characters-estimated.label",
                  kind: "code",
                },
                {
                  id: "quoted-at-start",
                  label: "views.run.tabs.all.main.cost.rows.quoted-at-start.label",
                  kind: "money",
                },
                {
                  id: "actually-bought",
                  label: "views.run.tabs.all.main.cost.rows.actually-bought.label",
                  kind: "code",
                },
                {
                  id: "from-memory",
                  label: "views.run.tabs.all.main.cost.rows.from-memory.label",
                  kind: "code",
                },
              ],
            },
            {
              id: "jobs",
              type: "table",
              title: "views.run.tabs.all.main.jobs.title",
              width: "half",
              columns: [
                {
                  id: "e",
                  label: "views.run.tabs.all.main.jobs.columns.e.label",
                  kind: "code",
                },
                {
                  id: "s",
                  label: "views.run.tabs.all.main.jobs.columns.s.label",
                  kind: "chip",
                },
              ],
            },
            {
              id: "left-out",
              type: "list",
              title: "views.run.tabs.all.main.left-out.title",
              items: [
                {
                  id: "ent-5k1t",
                  label: "views.run.tabs.all.main.left-out.items.ent-5k1t.label",
                  description: "views.run.tabs.all.main.left-out.items.ent-5k1t.description",
                  icon: "lock",
                },
                {
                  id: "ent-8w3b",
                  label: "views.run.tabs.all.main.left-out.items.ent-8w3b.label",
                  description: "views.run.tabs.all.main.left-out.items.ent-8w3b.description",
                  icon: "check",
                },
                {
                  id: "ent-1c6r",
                  label: "views.run.tabs.all.main.left-out.items.ent-1c6r.label",
                  description: "views.run.tabs.all.main.left-out.items.ent-1c6r.description",
                  icon: "clock",
                },
              ],
            },
            {
              id: "callout",
              type: "callout",
              tone: "warning",
              body: "views.run.tabs.all.main.callout.body",
            },
          ],
        },
      ],
    },
  },
  dialogs: {
    kinds: {
      kind: "confirm",
      icon: "languages",
      title: "dialogs.kinds.title",
      confirm: {
        id: "confirm",
        label: "dialogs.kinds.confirm.label",
      },
    },
    bulk: {
      kind: "form",
      icon: "sparkles",
      title: "dialogs.bulk.title",
      body: "dialogs.bulk.body",
      callout: {
        tone: "info",
        body: "dialogs.bulk.callout.body",
      },
      fields: [
        {
          id: "entryIds",
          label: "dialogs.bulk.fields.entryIds.label",
          kind: "multiselect",
          required: true,
          help: "dialogs.bulk.fields.entryIds.help",
        },
        {
          id: "targetLocales",
          label: "dialogs.bulk.fields.targetLocales.label",
          kind: "checks",
          help: "dialogs.bulk.fields.targetLocales.help",
          options: [
            {
              id: "english-en",
              label: "dialogs.bulk.fields.targetLocales.options.english-en.label",
            },
          ],
        },
        {
          id: "force",
          label: "dialogs.bulk.fields.force.label",
          kind: "toggle",
          help: "dialogs.bulk.fields.force.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.bulk.confirm.label",
        operation: estimateBulkTranslation,
      },
      toast: "dialogs.bulk.toast",
    },
    quote: {
      kind: "confirm",
      icon: "coins",
      title: "dialogs.quote.title",
      body: "dialogs.quote.body",
      callout: {
        tone: "warning",
        body: "dialogs.quote.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.quote.confirm.label",
        operation: startBulkTranslation,
      },
      toast: "dialogs.quote.toast",
    },
    quoteNone: {
      kind: "confirm",
      icon: "coins",
      title: "dialogs.quoteNone.title",
      callout: {
        tone: "warning",
        body: "dialogs.quoteNone.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.quoteNone.confirm.label",
      },
    },
    runEmpty: {
      kind: "confirm",
      icon: "check",
      title: "dialogs.runEmpty.title",
      confirm: {
        id: "confirm",
        label: "dialogs.runEmpty.confirm.label",
      },
    },
    runBusy: {
      kind: "confirm",
      icon: "clock",
      title: "dialogs.runBusy.title",
      confirm: {
        id: "confirm",
        label: "dialogs.runBusy.confirm.label",
      },
    },
    runNoPublish: {
      kind: "confirm",
      icon: "lock",
      title: "dialogs.runNoPublish.title",
      confirm: {
        id: "confirm",
        label: "dialogs.runNoPublish.confirm.label",
      },
    },
    approve: {
      kind: "confirm",
      icon: "check",
      title: "dialogs.approve.title",
      body: "dialogs.approve.body",
      confirm: {
        id: "confirm",
        label: "dialogs.approve.confirm.label",
        operation: approveTranslationReview,
      },
      toast: "dialogs.approve.toast",
    },
    reject: {
      kind: "form",
      tone: "danger",
      title: "dialogs.reject.title",
      body: "dialogs.reject.body",
      fields: [
        {
          id: "reason",
          label: "dialogs.reject.fields.reason.label",
          kind: "textarea",
          help: "dialogs.reject.fields.reason.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.reject.confirm.label",
        operation: rejectTranslationReview,
      },
      toast: "dialogs.reject.toast",
    },
    term: {
      kind: "form",
      icon: "plus",
      title: "dialogs.term.title",
      callout: {
        tone: "warning",
        body: "dialogs.term.callout.body",
      },
      fields: [
        {
          id: "term",
          label: "dialogs.term.fields.term.label",
          kind: "text",
          required: true,
          ltr: true,
          help: "dialogs.term.fields.term.help",
        },
        {
          id: "targets",
          label: "dialogs.term.fields.targets.label",
          kind: "translations",
          help: "dialogs.term.fields.targets.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.term.confirm.label",
        operation: createGlossaryTerm,
      },
      toast: "dialogs.term.toast",
    },
    termEdit: {
      kind: "form",
      icon: "edit",
      title: "dialogs.termEdit.title",
      callout: {
        tone: "warning",
        body: "dialogs.termEdit.callout.body",
      },
      fields: [
        {
          id: "term",
          label: "dialogs.termEdit.fields.term.label",
          kind: "text",
          ltr: true,
        },
        {
          id: "targets",
          label: "dialogs.termEdit.fields.targets.label",
          kind: "translations",
          help: "dialogs.termEdit.fields.targets.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.termEdit.confirm.label",
        operation: updateGlossaryTerm,
      },
      toast: "dialogs.termEdit.toast",
    },
    deleteTerm: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.deleteTerm.title",
      body: "dialogs.deleteTerm.body",
      confirm: {
        id: "confirm",
        label: "dialogs.deleteTerm.confirm.label",
        operation: deleteGlossaryTerm,
      },
      toast: "dialogs.deleteTerm.toast",
    },
    import: {
      kind: "confirm",
      icon: "upload",
      title: "dialogs.import.title",
      callout: {
        tone: "warning",
        body: "dialogs.import.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.import.confirm.label",
        operation: importGlossaryTerms,
      },
      toast: "dialogs.import.toast",
    },
  },
};
