/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  cancelExportJob,
  createExportPreset,
  createExportSchedule,
  deleteExportPreset,
  deleteExportSchedule,
  downloadExport,
  downloadExportJob,
  getExportJob,
  getExportPreset,
  getExportQuota,
  getExportSchedule,
  listExportDestinations,
  listExportJobs,
  listExportPresets,
  listExportScheduleRuns,
  listExportSchedules,
  listExporters,
  listSavedViews,
  requestExport,
  updateExportPreset,
  updateExportSchedule,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "exports",
  nav: "data.exports",
  title: "title",
  operations: [
    cancelExportJob,
    createExportPreset,
    createExportSchedule,
    deleteExportPreset,
    deleteExportSchedule,
    downloadExport,
    downloadExportJob,
    getExportJob,
    getExportPreset,
    getExportQuota,
    getExportSchedule,
    listExportDestinations,
    listExportJobs,
    listExportPresets,
    listExportScheduleRuns,
    listExportSchedules,
    listExporters,
    listSavedViews,
    requestExport,
    updateExportPreset,
    updateExportSchedule,
  ],
  views: {
    jobs: {
      kind: "list",
      title: "views.jobs.title",
      subtitle: "views.jobs.subtitle",
      path: "/data/exports",
      actions: [
        {
          id: "column-sets",
          label: "views.jobs.actions.column-sets.label",
          icon: "columns",
          operation: listExportPresets,
          to: "view:presets",
        },
        {
          id: "scheduled-exports",
          label: "views.jobs.actions.scheduled-exports.label",
          icon: "clock",
          operation: listExportSchedules,
          to: "view:schedules",
        },
        {
          id: "new-export",
          label: "views.jobs.actions.new-export.label",
          icon: "plus",
          primary: true,
          operation: listExporters,
          to: "view:new",
        },
      ],
      filters: [
        {
          id: "status",
          label: "views.jobs.filters.status.label",
        },
      ],
      columns: [
        {
          id: "file",
          label: "views.jobs.columns.file.label",
          kind: "title",
        },
        {
          id: "dir",
          label: "views.jobs.columns.dir.label",
          kind: "chip",
        },
        {
          id: "status",
          label: "views.jobs.columns.status.label",
          kind: "chip",
        },
        {
          id: "rows",
          label: "views.jobs.columns.rows.label",
          kind: "num",
        },
        {
          id: "size",
          label: "views.jobs.columns.size.label",
          kind: "num",
        },
        {
          id: "when",
          label: "views.jobs.columns.when.label",
          kind: "date",
        },
        {
          id: "keep",
          label: "views.jobs.columns.keep.label",
          kind: "date",
        },
      ],
      card: {
        title: "file",
        chips: ["status"],
        meta: ["dir", "when"],
        end: "rows",
      },
      rowActions: [
        {
          id: "open",
          label: "views.jobs.rowActions.open.label",
          icon: "eye",
          operation: getExportJob,
          to: "view:job",
        },
        {
          id: "download",
          label: "views.jobs.rowActions.download.label",
          icon: "download",
          operation: downloadExportJob,
          toast: "views.jobs.rowActions.download.toast",
        },
        {
          id: "cancel",
          label: "views.jobs.rowActions.cancel.label",
          icon: "x",
          tone: "danger",
          operation: cancelExportJob,
          to: "dialog:cancel",
        },
      ],
      open: "view:job",
      empty: {
        title: "views.jobs.empty.title",
        body: "views.jobs.empty.body",
        icon: "download",
        action: {
          id: "new-export",
          label: "views.jobs.empty.action.label",
          icon: "plus",
          to: "view:new",
        },
      },
    },
    new: {
      kind: "form",
      title: "views.new.title",
      subtitle: "views.new.subtitle",
      path: "/data/exports/new",
      back: "jobs",
      sections: [
        {
          id: "which-list",
          title: "views.new.sections.which-list.title",
          fields: [
            {
              id: "definitionKey",
              label: "views.new.sections.which-list.fields.definitionKey.label",
              kind: "select",
              required: true,
              help: "views.new.sections.which-list.fields.definitionKey.help",
            },
            {
              id: "format",
              label: "views.new.sections.which-list.fields.format.label",
              kind: "radio",
              options: [
                {
                  id: "csv",
                  label: "views.new.sections.which-list.fields.format.options.csv.label",
                  description:
                    "views.new.sections.which-list.fields.format.options.csv.description",
                },
                {
                  id: "xlsx",
                  label: "views.new.sections.which-list.fields.format.options.xlsx.label",
                  description:
                    "views.new.sections.which-list.fields.format.options.xlsx.description",
                },
                {
                  id: "jsonl",
                  label: "views.new.sections.which-list.fields.format.options.jsonl.label",
                  description:
                    "views.new.sections.which-list.fields.format.options.jsonl.description",
                },
                {
                  id: "json",
                  label: "views.new.sections.which-list.fields.format.options.json.label",
                  description:
                    "views.new.sections.which-list.fields.format.options.json.description",
                },
              ],
            },
          ],
        },
        {
          id: "columns",
          title: "views.new.sections.columns.title",
          description: "views.new.sections.columns.description",
          fields: [
            {
              id: "presetId",
              label: "views.new.sections.columns.fields.presetId.label",
              kind: "select",
              help: "views.new.sections.columns.fields.presetId.help",
            },
            {
              id: "columns",
              label: "views.new.sections.columns.fields.columns.label",
              kind: "checks",
              help: "views.new.sections.columns.fields.columns.help",
            },
          ],
        },
        {
          id: "which-rows",
          title: "views.new.sections.which-rows.title",
          description: "views.new.sections.which-rows.description",
          fields: [
            {
              id: "filters",
              label: "views.new.sections.which-rows.fields.filters.label",
              kind: "keyvalue",
            },
            {
              id: "savedViewId",
              label: "views.new.sections.which-rows.fields.savedViewId.label",
              kind: "select",
              width: "half",
            },
          ],
        },
        {
          id: "reason",
          title: "views.new.sections.reason.title",
          fields: [
            {
              id: "reason",
              label: "views.new.sections.reason.fields.reason.label",
              kind: "textarea",
              required: true,
              help: "views.new.sections.reason.fields.reason.help",
              placeholder: "views.new.sections.reason.fields.reason.placeholder",
            },
          ],
        },
      ],
      side: [
        {
          id: "your-quota",
          type: "stats",
          title: "views.new.side.your-quota.title",
          items: [
            {
              id: "rows-in-30-days",
              label: "views.new.side.your-quota.items.rows-in-30-days.label",
              kind: "text",
            },
            {
              id: "requests-allowed-an-hour",
              label: "views.new.side.your-quota.items.requests-allowed-an-hour.label",
              kind: "text",
            },
          ],
        },
        {
          id: "before-you-open-it",
          type: "callout",
          tone: "info",
          body: "views.new.side.before-you-open-it.body",
        },
        {
          id: "callout",
          type: "callout",
          tone: "warning",
          body: "views.new.side.callout.body",
        },
      ],
      submit: {
        id: "submit",
        label: "views.new.submit.label",
        operation: requestExport,
        toast: "views.new.submit.toast",
      },
    },
    job: {
      kind: "custom",
      title: "views.job.title",
      path: "/data/exports/jobs/[id]",
      back: "jobs",
    },
    presets: {
      kind: "list",
      title: "views.presets.title",
      subtitle: "views.presets.subtitle",
      path: "/data/exports/presets",
      back: "jobs",
      filters: [
        {
          id: "list",
          label: "views.presets.filters.list.label",
        },
      ],
      columns: [
        {
          id: "name",
          label: "views.presets.columns.name.label",
          kind: "title",
        },
        {
          id: "exp",
          label: "views.presets.columns.exp.label",
          kind: "code",
        },
        {
          id: "n",
          label: "views.presets.columns.n.label",
          kind: "num",
        },
        {
          id: "upd",
          label: "views.presets.columns.upd.label",
          kind: "date",
        },
      ],
      card: {
        title: "name",
        sub: "exp",
        meta: ["upd"],
        end: "n",
      },
      rowActions: [
        {
          id: "use-in-an-export",
          label: "views.presets.rowActions.use-in-an-export.label",
          icon: "download",
          operation: getExportPreset,
          to: "view:new",
        },
        {
          id: "edit",
          label: "views.presets.rowActions.edit.label",
          icon: "edit",
          operation: updateExportPreset,
          to: "dialog:presetEdit",
        },
        {
          id: "delete",
          label: "views.presets.rowActions.delete.label",
          icon: "trash",
          tone: "danger",
          operation: deleteExportPreset,
          to: "dialog:presetDelete",
        },
      ],
      open: "dialog:presetEdit",
      empty: {
        title: "views.presets.empty.title",
        body: "views.presets.empty.body",
        icon: "columns",
        action: {
          id: "new-export",
          label: "views.presets.empty.action.label",
          icon: "plus",
          to: "view:new",
        },
      },
    },
    schedules: {
      kind: "list",
      title: "views.schedules.title",
      subtitle: "views.schedules.subtitle",
      path: "/data/exports/schedules",
      back: "jobs",
      actions: [
        {
          id: "new-scheduled-export",
          label: "views.schedules.actions.new-scheduled-export.label",
          icon: "plus",
          primary: true,
          operation: createExportSchedule,
          to: "view:schedForm",
        },
      ],
      columns: [
        {
          id: "name",
          label: "views.schedules.columns.name.label",
          kind: "title",
        },
        {
          id: "cad",
          label: "views.schedules.columns.cad.label",
          kind: "text",
        },
        {
          id: "dest",
          label: "views.schedules.columns.dest.label",
          kind: "text",
        },
        {
          id: "next",
          label: "views.schedules.columns.next.label",
          kind: "date",
        },
        {
          id: "on",
          label: "views.schedules.columns.on.label",
          kind: "toggle",
        },
      ],
      card: {
        title: "name",
        sub: "cad",
        meta: ["dest", "next"],
      },
      rowActions: [
        {
          id: "open",
          label: "views.schedules.rowActions.open.label",
          icon: "eye",
          operation: getExportSchedule,
          to: "view:schedule",
        },
        {
          id: "switch-off",
          label: "views.schedules.rowActions.switch-off.label",
          icon: "pause",
          operation: updateExportSchedule,
          to: "dialog:schedToggle",
        },
        {
          id: "switch-on",
          label: "views.schedules.rowActions.switch-on.label",
          icon: "play",
          operation: updateExportSchedule,
          to: "dialog:schedToggle",
        },
        {
          id: "move-to-another-destination",
          label: "views.schedules.rowActions.move-to-another-destination.label",
          icon: "cloud",
          operation: updateExportSchedule,
          to: "dialog:schedMove",
        },
        {
          id: "delete",
          label: "views.schedules.rowActions.delete.label",
          icon: "trash",
          tone: "danger",
          operation: deleteExportSchedule,
          to: "dialog:schedDelete",
        },
      ],
      open: "view:schedule",
      empty: {
        title: "views.schedules.empty.title",
        body: "views.schedules.empty.body",
        icon: "clock",
        action: {
          id: "new-scheduled-export",
          label: "views.schedules.empty.action.label",
          icon: "plus",
          to: "view:schedForm",
        },
      },
    },
    schedule: {
      kind: "detail",
      title: "title",
      path: "/data/exports/schedules/[id]",
      back: "schedules",
      actions: [
        {
          id: "move-to-another-destination",
          label: "views.schedule.actions.move-to-another-destination.label",
          icon: "cloud",
          operation: updateExportSchedule,
          to: "dialog:schedMove",
        },
        {
          id: "switch-off",
          label: "views.schedule.actions.switch-off.label",
          icon: "pause",
          operation: updateExportSchedule,
          to: "dialog:schedToggle",
        },
        {
          id: "switch-on",
          label: "views.schedule.actions.switch-on.label",
          icon: "play",
          operation: updateExportSchedule,
          to: "dialog:schedToggle",
        },
      ],
      more: [
        {
          id: "delete",
          label: "views.schedule.more.delete.label",
          icon: "trash",
          tone: "danger",
          operation: deleteExportSchedule,
          to: "dialog:schedDelete",
        },
      ],
      callout: {
        id: "callout",
        type: "callout",
        tone: "info",
        body: "views.schedule.callout.body",
      },
      tabs: [
        {
          id: "overview",
          label: "views.schedule.tabs.overview.label",
          main: [
            {
              id: "this-export-is-switched-off",
              type: "callout",
              title: "views.schedule.tabs.overview.main.this-export-is-switched-off.title",
              tone: "warning",
              body: "views.schedule.tabs.overview.main.this-export-is-switched-off.body",
            },
            {
              id: "what-is-sent",
              type: "fields",
              title: "views.schedule.tabs.overview.main.what-is-sent.title",
              rows: [
                {
                  id: "list",
                  label: "views.schedule.tabs.overview.main.what-is-sent.rows.list.label",
                  kind: "code",
                },
                {
                  id: "format",
                  label: "views.schedule.tabs.overview.main.what-is-sent.rows.format.label",
                  kind: "code",
                },
                {
                  id: "columns-fixed-when-made",
                  label:
                    "views.schedule.tabs.overview.main.what-is-sent.rows.columns-fixed-when-made.label",
                  kind: "code",
                },
                {
                  id: "filters-fixed-values",
                  label:
                    "views.schedule.tabs.overview.main.what-is-sent.rows.filters-fixed-values.label",
                  kind: "code",
                },
                {
                  id: "reason",
                  label: "views.schedule.tabs.overview.main.what-is-sent.rows.reason.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "when-and-where",
              type: "fields",
              title: "views.schedule.tabs.overview.main.when-and-where.title",
              rows: [
                {
                  id: "repeats",
                  label: "views.schedule.tabs.overview.main.when-and-where.rows.repeats.label",
                  kind: "text",
                },
                {
                  id: "at",
                  label: "views.schedule.tabs.overview.main.when-and-where.rows.at.label",
                  kind: "text",
                },
                {
                  id: "next-run",
                  label: "views.schedule.tabs.overview.main.when-and-where.rows.next-run.label",
                  kind: "text",
                },
                {
                  id: "destination",
                  label: "views.schedule.tabs.overview.main.when-and-where.rows.destination.label",
                  kind: "text",
                },
              ],
            },
          ],
          side: [
            {
              id: "callout",
              type: "callout",
              tone: "warning",
              body: "views.schedule.tabs.overview.side.callout.body",
            },
          ],
        },
        {
          id: "runs",
          label: "views.schedule.tabs.runs.label",
          main: [
            {
              id: "what-was-actually-delivered",
              type: "table",
              title: "views.schedule.tabs.runs.main.what-was-actually-delivered.title",
              note: "views.schedule.tabs.runs.main.what-was-actually-delivered.note",
              columns: [
                {
                  id: "due",
                  label:
                    "views.schedule.tabs.runs.main.what-was-actually-delivered.columns.due.label",
                  kind: "date",
                },
                {
                  id: "s",
                  label:
                    "views.schedule.tabs.runs.main.what-was-actually-delivered.columns.s.label",
                  kind: "chip",
                },
                {
                  id: "b",
                  label:
                    "views.schedule.tabs.runs.main.what-was-actually-delivered.columns.b.label",
                  kind: "num",
                },
                {
                  id: "key",
                  label:
                    "views.schedule.tabs.runs.main.what-was-actually-delivered.columns.key.label",
                  kind: "code",
                },
                {
                  id: "why",
                  label:
                    "views.schedule.tabs.runs.main.what-was-actually-delivered.columns.why.label",
                  kind: "text",
                },
              ],
            },
          ],
        },
      ],
    },
    dlPreparing: {
      kind: "custom",
      title: "views.dlPreparing.title",
      path: "/data/exports/download/[token]",
      back: "jobs",
    },
    schedForm: {
      kind: "form",
      title: "views.schedForm.title",
      subtitle: "views.schedForm.subtitle",
      path: "/data/exports/schedules/new",
      back: "schedules",
      sections: [
        {
          id: "which-list",
          title: "views.schedForm.sections.which-list.title",
          fields: [
            {
              id: "name",
              label: "views.schedForm.sections.which-list.fields.name.label",
              kind: "text",
              required: true,
            },
            {
              id: "exporterKey",
              label: "views.schedForm.sections.which-list.fields.exporterKey.label",
              kind: "select",
              required: true,
              width: "half",
            },
            {
              id: "format",
              label: "views.schedForm.sections.which-list.fields.format.label",
              kind: "radio",
              width: "half",
              help: "views.schedForm.sections.which-list.fields.format.help",
              options: [
                {
                  id: "csv",
                  label: "views.schedForm.sections.which-list.fields.format.options.csv.label",
                },
                {
                  id: "xlsx",
                  label: "views.schedForm.sections.which-list.fields.format.options.xlsx.label",
                },
                {
                  id: "json",
                  label: "views.schedForm.sections.which-list.fields.format.options.json.label",
                },
              ],
            },
            {
              id: "presetId",
              label: "views.schedForm.sections.which-list.fields.presetId.label",
              kind: "select",
              help: "views.schedForm.sections.which-list.fields.presetId.help",
            },
            {
              id: "filters",
              label: "views.schedForm.sections.which-list.fields.filters.label",
              kind: "keyvalue",
              help: "views.schedForm.sections.which-list.fields.filters.help",
            },
          ],
        },
        {
          id: "when",
          title: "views.schedForm.sections.when.title",
          fields: [
            {
              id: "cadence",
              label: "views.schedForm.sections.when.fields.cadence.label",
              kind: "radio",
              options: [
                {
                  id: "daily",
                  label: "views.schedForm.sections.when.fields.cadence.options.daily.label",
                },
                {
                  id: "weekly",
                  label: "views.schedForm.sections.when.fields.cadence.options.weekly.label",
                },
                {
                  id: "monthly",
                  label: "views.schedForm.sections.when.fields.cadence.options.monthly.label",
                },
              ],
            },
            {
              id: "dayOfWeek",
              label: "views.schedForm.sections.when.fields.dayOfWeek.label",
              kind: "select",
              width: "half",
              help: "views.schedForm.sections.when.fields.dayOfWeek.help",
            },
            {
              id: "dayOfMonth",
              label: "views.schedForm.sections.when.fields.dayOfMonth.label",
              kind: "number",
              width: "half",
              help: "views.schedForm.sections.when.fields.dayOfMonth.help",
              placeholder: "views.schedForm.sections.when.fields.dayOfMonth.placeholder",
            },
            {
              id: "sendAt",
              label: "views.schedForm.sections.when.fields.sendAt.label",
              kind: "text",
              ltr: true,
              width: "half",
              help: "views.schedForm.sections.when.fields.sendAt.help",
            },
          ],
        },
        {
          id: "where",
          title: "views.schedForm.sections.where.title",
          fields: [
            {
              id: "destinationId",
              label: "views.schedForm.sections.where.fields.destinationId.label",
              kind: "select",
              required: true,
              help: "views.schedForm.sections.where.fields.destinationId.help",
            },
            {
              id: "reason",
              label: "views.schedForm.sections.where.fields.reason.label",
              kind: "textarea",
              help: "views.schedForm.sections.where.fields.reason.help",
            },
          ],
        },
      ],
      side: [
        {
          id: "the-scheduled-exports-feature",
          type: "callout",
          title: "views.schedForm.side.the-scheduled-exports-feature.title",
          tone: "warning",
          body: "views.schedForm.side.the-scheduled-exports-feature.body",
        },
        {
          id: "callout",
          type: "callout",
          tone: "info",
          body: "views.schedForm.side.callout.body",
        },
      ],
      submit: {
        id: "submit",
        label: "views.schedForm.submit.label",
        operation: createExportSchedule,
        toast: "views.schedForm.submit.toast",
      },
    },
  },
  dialogs: {
    cancel: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.cancel.title",
      body: "dialogs.cancel.body",
      confirm: {
        id: "confirm",
        label: "dialogs.cancel.confirm.label",
        operation: cancelExportJob,
      },
      toast: "dialogs.cancel.toast",
    },
    quota: {
      kind: "form",
      title: "dialogs.quota.title",
      fields: [
        {
          id: "ownerId",
          label: "dialogs.quota.fields.ownerId.label",
          kind: "select",
          help: "dialogs.quota.fields.ownerId.help",
        },
      ],
      design: ["stats", "bars", "fields", "callout"],
      confirm: {
        id: "confirm",
        label: "dialogs.quota.confirm.label",
      },
    },
    presetSave: {
      kind: "form",
      icon: "columns",
      title: "dialogs.presetSave.title",
      body: "dialogs.presetSave.body",
      fields: [
        {
          id: "name",
          label: "dialogs.presetSave.fields.name.label",
          kind: "text",
          required: true,
          help: "dialogs.presetSave.fields.name.help",
        },
        {
          id: "cols",
          label: "dialogs.presetSave.fields.cols.label",
          kind: "readonly",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.presetSave.confirm.label",
        operation: createExportPreset,
      },
      toast: "dialogs.presetSave.toast",
    },
    presetEdit: {
      kind: "form",
      icon: "edit",
      title: "dialogs.presetEdit.title",
      body: "dialogs.presetEdit.body",
      fields: [
        {
          id: "name",
          label: "dialogs.presetEdit.fields.name.label",
          kind: "text",
          required: true,
        },
        {
          id: "exp",
          label: "dialogs.presetEdit.fields.exp.label",
          kind: "readonly",
          help: "dialogs.presetEdit.fields.exp.help",
        },
        {
          id: "columns",
          label: "dialogs.presetEdit.fields.columns.label",
          kind: "checks",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.presetEdit.confirm.label",
        operation: updateExportPreset,
      },
      toast: "dialogs.presetEdit.toast",
    },
    presetDelete: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.presetDelete.title",
      body: "dialogs.presetDelete.body",
      confirm: {
        id: "confirm",
        label: "dialogs.presetDelete.confirm.label",
        operation: deleteExportPreset,
      },
      toast: "dialogs.presetDelete.toast",
    },
    schedToggle: {
      kind: "confirm",
      title: "dialogs.schedToggle.title",
      body: "dialogs.schedToggle.body",
      confirm: {
        id: "confirm",
        label: "dialogs.schedToggle.confirm.label",
        operation: updateExportSchedule,
      },
      toast: "dialogs.schedToggle.toast",
    },
    schedMove: {
      kind: "form",
      icon: "cloud",
      title: "dialogs.schedMove.title",
      body: "dialogs.schedMove.body",
      fields: [
        {
          id: "now",
          label: "dialogs.schedMove.fields.now.label",
          kind: "readonly",
        },
        {
          id: "destinationId",
          label: "dialogs.schedMove.fields.destinationId.label",
          kind: "select",
          required: true,
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.schedMove.confirm.label",
        operation: updateExportSchedule,
      },
      toast: "dialogs.schedMove.toast",
    },
    creatorLacksRight: {
      kind: "confirm",
      icon: "lock",
      title: "dialogs.creatorLacksRight.title",
      body: "dialogs.creatorLacksRight.body",
      confirm: {
        id: "confirm",
        label: "dialogs.creatorLacksRight.confirm.label",
        operation: createExportSchedule,
        to: "view:schedForm",
      },
    },
    schedDelete: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.schedDelete.title",
      body: "dialogs.schedDelete.body",
      confirm: {
        id: "confirm",
        label: "dialogs.schedDelete.confirm.label",
        operation: deleteExportSchedule,
      },
      toast: "dialogs.schedDelete.toast",
    },
  },
};
