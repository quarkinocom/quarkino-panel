/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  createReportAnnotation,
  createReportSchedule,
  deleteReportAnnotation,
  deleteReportSchedule,
  drillThroughReport,
  exportReport,
  getReportRun,
  getReportSchedule,
  listReportScheduleRuns,
  listReportSchedules,
  listReports,
  replaceReportSchedule,
  runReport,
  setReportScheduleEnabled,
  updateReportAnnotation,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "reports",
  nav: "data.reports",
  title: "title",
  operations: [
    createReportAnnotation,
    createReportSchedule,
    deleteReportAnnotation,
    deleteReportSchedule,
    drillThroughReport,
    exportReport,
    getReportRun,
    getReportSchedule,
    listReportScheduleRuns,
    listReportSchedules,
    listReports,
    replaceReportSchedule,
    runReport,
    setReportScheduleEnabled,
    updateReportAnnotation,
  ],
  views: {
    list: {
      kind: "list",
      title: "title",
      subtitle: "views.list.subtitle",
      path: "/data/reports",
      actions: [
        {
          id: "scheduled-reports",
          label: "views.list.actions.scheduled-reports.label",
          icon: "clock",
          operation: listReportSchedules,
          to: "view:schedules",
        },
      ],
      search: "views.list.search",
      filters: [
        {
          id: "category",
          label: "views.list.filters.category.label",
        },
        {
          id: "opens-records",
          label: "views.list.filters.opens-records.label",
        },
      ],
      columns: [
        {
          id: "name",
          label: "views.list.columns.name.label",
          kind: "title",
        },
        {
          id: "cat",
          label: "views.list.columns.cat.label",
          kind: "chip",
        },
        {
          id: "key",
          label: "views.list.columns.key.label",
          kind: "code",
        },
        {
          id: "perm",
          label: "views.list.columns.perm.label",
          kind: "code",
        },
        {
          id: "can",
          label: "views.list.columns.can.label",
          kind: "chips",
        },
      ],
      card: {
        title: "name",
        chips: ["cat"],
        meta: ["key"],
      },
      rowActions: [
        {
          id: "run",
          label: "views.list.rowActions.run.label",
          icon: "play",
          operation: runReport,
          to: "view:report",
        },
        {
          id: "send-regularly",
          label: "views.list.rowActions.send-regularly.label",
          icon: "clock",
          operation: createReportSchedule,
          to: "view:schedForm",
        },
        {
          id: "export",
          label: "views.list.rowActions.export.label",
          icon: "download",
          operation: exportReport,
          to: "dialog:export",
        },
      ],
      open: "view:report",
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
        icon: "barChart",
      },
    },
    report: {
      kind: "custom",
      title: "views.report.title",
      path: "/data/reports/[key]",
      back: "list",
    },
    schedules: {
      kind: "list",
      title: "views.schedules.title",
      subtitle: "views.schedules.subtitle",
      path: "/data/reports/schedules",
      back: "list",
      actions: [
        {
          id: "new-schedule",
          label: "views.schedules.actions.new-schedule.label",
          icon: "plus",
          primary: true,
          operation: createReportSchedule,
          to: "view:schedForm",
        },
      ],
      filters: [
        {
          id: "on-or-off",
          label: "views.schedules.filters.on-or-off.label",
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
          id: "rcpt",
          label: "views.schedules.columns.rcpt.label",
          kind: "num",
        },
        {
          id: "next",
          label: "views.schedules.columns.next.label",
          kind: "date",
        },
        {
          id: "last",
          label: "views.schedules.columns.last.label",
          kind: "chip",
        },
        {
          id: "by",
          label: "views.schedules.columns.by.label",
          kind: "person",
        },
        {
          id: "org",
          label: "views.schedules.columns.org.label",
          kind: "text",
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
        chips: ["last"],
        meta: ["next", "by", "org"],
        end: "rcpt",
      },
      rowActions: [
        {
          id: "open",
          label: "views.schedules.rowActions.open.label",
          icon: "eye",
          operation: getReportSchedule,
          to: "view:schedule",
        },
        {
          id: "edit",
          label: "views.schedules.rowActions.edit.label",
          icon: "edit",
          operation: replaceReportSchedule,
          to: "view:schedEdit",
        },
        {
          id: "switch-off",
          label: "views.schedules.rowActions.switch-off.label",
          icon: "pause",
          operation: setReportScheduleEnabled,
          to: "dialog:schedOff",
        },
        {
          id: "switch-on",
          label: "views.schedules.rowActions.switch-on.label",
          icon: "play",
          operation: setReportScheduleEnabled,
          toast: "views.schedules.rowActions.switch-on.toast",
        },
        {
          id: "delete",
          label: "views.schedules.rowActions.delete.label",
          icon: "trash",
          tone: "danger",
          operation: deleteReportSchedule,
          to: "dialog:schedDelete",
        },
      ],
      open: "view:schedule",
      empty: {
        title: "views.schedules.empty.title",
        body: "views.schedules.empty.body",
        icon: "clock",
        action: {
          id: "new-schedule",
          label: "views.schedules.empty.action.label",
          icon: "plus",
          to: "view:schedForm",
        },
      },
    },
    schedule: {
      kind: "detail",
      title: "title",
      path: "/data/reports/schedules/[id]",
      back: "schedules",
      actions: [
        {
          id: "edit",
          label: "views.schedule.actions.edit.label",
          icon: "edit",
          primary: true,
          operation: replaceReportSchedule,
          to: "view:schedEdit",
        },
      ],
      more: [
        {
          id: "switch-off",
          label: "views.schedule.more.switch-off.label",
          icon: "pause",
          operation: setReportScheduleEnabled,
          to: "dialog:schedOff",
        },
        {
          id: "switch-on",
          label: "views.schedule.more.switch-on.label",
          icon: "play",
          operation: setReportScheduleEnabled,
          toast: "views.schedule.more.switch-on.toast",
        },
        {
          id: "open-the-report",
          label: "views.schedule.more.open-the-report.label",
          icon: "barChart",
          operation: runReport,
          to: "view:report",
        },
        {
          id: "delete",
          label: "views.schedule.more.delete.label",
          icon: "trash",
          tone: "danger",
          operation: deleteReportSchedule,
          to: "dialog:schedDelete",
        },
      ],
      callout: {
        id: "callout",
        type: "callout",
        title: "views.schedule.callout.title",
        tone: "warning",
        body: "views.schedule.callout.body",
      },
      tabs: [
        {
          id: "overview",
          label: "views.schedule.tabs.overview.label",
          main: [
            {
              id: "code",
              type: "custom",
              design: "code",
            },
            {
              id: "what-is-sent",
              type: "fields",
              title: "views.schedule.tabs.overview.main.what-is-sent.title",
              rows: [
                {
                  id: "report",
                  label: "views.schedule.tabs.overview.main.what-is-sent.rows.report.label",
                  kind: "code",
                },
                {
                  id: "window",
                  label: "views.schedule.tabs.overview.main.what-is-sent.rows.window.label",
                  kind: "text",
                },
                {
                  id: "group-by",
                  label: "views.schedule.tabs.overview.main.what-is-sent.rows.group-by.label",
                  kind: "text",
                },
                {
                  id: "calendar",
                  label: "views.schedule.tabs.overview.main.what-is-sent.rows.calendar.label",
                  kind: "text",
                },
                {
                  id: "file-format",
                  label: "views.schedule.tabs.overview.main.what-is-sent.rows.file-format.label",
                  kind: "code",
                },
                {
                  id: "filters",
                  label: "views.schedule.tabs.overview.main.what-is-sent.rows.filters.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "alert",
              type: "fields",
              title: "views.schedule.tabs.overview.main.alert.title",
              rows: [
                {
                  id: "figure-watched",
                  label: "views.schedule.tabs.overview.main.alert.rows.figure-watched.label",
                  kind: "text",
                },
                {
                  id: "compared-with",
                  label: "views.schedule.tabs.overview.main.alert.rows.compared-with.label",
                  kind: "text",
                },
                {
                  id: "tells-you-when",
                  label: "views.schedule.tabs.overview.main.alert.rows.tells-you-when.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "when",
              type: "fields",
              title: "views.schedule.tabs.overview.main.when.title",
              rows: [
                {
                  id: "repeats",
                  label: "views.schedule.tabs.overview.main.when.rows.repeats.label",
                  kind: "text",
                },
                {
                  id: "at",
                  label: "views.schedule.tabs.overview.main.when.rows.at.label",
                  kind: "text",
                },
                {
                  id: "next-run",
                  label: "views.schedule.tabs.overview.main.when.rows.next-run.label",
                  kind: "text",
                },
                {
                  id: "last-run",
                  label: "views.schedule.tabs.overview.main.when.rows.last-run.label",
                  kind: "text",
                },
              ],
            },
          ],
          side: [
            {
              id: "recipients",
              type: "list",
              title: "views.schedule.tabs.overview.side.recipients.title",
              note: "views.schedule.tabs.overview.side.recipients.note",
              actions: [
                {
                  id: "change",
                  label: "views.schedule.tabs.overview.side.recipients.actions.change.label",
                  icon: "edit",
                  to: "view:schedEdit",
                },
              ],
              items: [],
            },
            {
              id: "callout",
              type: "callout",
              tone: "info",
              body: "views.schedule.tabs.overview.side.callout.body",
            },
          ],
        },
        {
          id: "runs",
          label: "views.schedule.tabs.runs.label",
          main: [
            {
              id: "what-this-schedule-actually-did",
              type: "table",
              title: "views.schedule.tabs.runs.main.what-this-schedule-actually-did.title",
              note: "views.schedule.tabs.runs.main.what-this-schedule-actually-did.note",
              columns: [
                {
                  id: "due",
                  label:
                    "views.schedule.tabs.runs.main.what-this-schedule-actually-did.columns.due.label",
                  kind: "date",
                },
                {
                  id: "s",
                  label:
                    "views.schedule.tabs.runs.main.what-this-schedule-actually-did.columns.s.label",
                  kind: "chip",
                },
                {
                  id: "ok",
                  label:
                    "views.schedule.tabs.runs.main.what-this-schedule-actually-did.columns.ok.label",
                  kind: "num",
                },
                {
                  id: "no",
                  label:
                    "views.schedule.tabs.runs.main.what-this-schedule-actually-did.columns.no.label",
                  kind: "num",
                },
                {
                  id: "why",
                  label:
                    "views.schedule.tabs.runs.main.what-this-schedule-actually-did.columns.why.label",
                  kind: "text",
                },
              ],
            },
          ],
        },
      ],
    },
    schedForm: {
      kind: "form",
      title: "views.schedForm.title",
      subtitle: "views.schedForm.subtitle",
      path: "/data/reports/schedules/new",
      back: "schedules",
      sections: [
        {
          id: "report",
          title: "views.schedForm.sections.report.title",
          fields: [
            {
              id: "name",
              label: "views.schedForm.sections.report.fields.name.label",
              kind: "text",
              required: true,
              help: "views.schedForm.sections.report.fields.name.help",
            },
            {
              id: "reportKey",
              label: "views.schedForm.sections.report.fields.reportKey.label",
              kind: "select",
              required: true,
              width: "half",
            },
            {
              id: "format",
              label: "views.schedForm.sections.report.fields.format.label",
              kind: "radio",
              width: "half",
              options: [
                {
                  id: "csv",
                  label: "views.schedForm.sections.report.fields.format.options.csv.label",
                },
                {
                  id: "xlsx",
                  label: "views.schedForm.sections.report.fields.format.options.xlsx.label",
                },
              ],
            },
            {
              id: "rangeDays",
              label: "views.schedForm.sections.report.fields.rangeDays.label",
              kind: "number",
              width: "half",
              help: "views.schedForm.sections.report.fields.rangeDays.help",
            },
            {
              id: "granularity",
              label: "views.schedForm.sections.report.fields.granularity.label",
              kind: "select",
              width: "half",
            },
            {
              id: "calendar",
              label: "views.schedForm.sections.report.fields.calendar.label",
              kind: "select",
              width: "half",
            },
            {
              id: "filters",
              label: "views.schedForm.sections.report.fields.filters.label",
              kind: "keyvalue",
              help: "views.schedForm.sections.report.fields.filters.help",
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
          id: "recipients",
          title: "views.schedForm.sections.recipients.title",
          description: "views.schedForm.sections.recipients.description",
          fields: [
            {
              id: "recipientIds",
              label: "views.schedForm.sections.recipients.fields.recipientIds.label",
              kind: "multiselect",
              required: true,
            },
          ],
        },
        {
          id: "alert-optional",
          title: "views.schedForm.sections.alert-optional.title",
          description: "views.schedForm.sections.alert-optional.description",
          fields: [
            {
              id: "anomaly",
              label: "views.schedForm.sections.alert-optional.fields.anomaly.label",
              kind: "toggle",
            },
            {
              id: "metric",
              label: "views.schedForm.sections.alert-optional.fields.metric.label",
              kind: "select",
              width: "half",
              options: [
                {
                  id: "gross-revenue",
                  label:
                    "views.schedForm.sections.alert-optional.fields.metric.options.gross-revenue.label",
                },
                {
                  id: "net-revenue",
                  label:
                    "views.schedForm.sections.alert-optional.fields.metric.options.net-revenue.label",
                },
                {
                  id: "orders",
                  label:
                    "views.schedForm.sections.alert-optional.fields.metric.options.orders.label",
                },
              ],
            },
            {
              id: "comparison",
              label: "views.schedForm.sections.alert-optional.fields.comparison.label",
              kind: "select",
              width: "half",
              options: [
                {
                  id: "previous-period",
                  label:
                    "views.schedForm.sections.alert-optional.fields.comparison.options.previous-period.label",
                },
                {
                  id: "previous-year",
                  label:
                    "views.schedForm.sections.alert-optional.fields.comparison.options.previous-year.label",
                },
              ],
            },
            {
              id: "below",
              label: "views.schedForm.sections.alert-optional.fields.below.label",
              kind: "number",
              width: "half",
              help: "views.schedForm.sections.alert-optional.fields.below.help",
            },
            {
              id: "above",
              label: "views.schedForm.sections.alert-optional.fields.above.label",
              kind: "number",
              width: "half",
              help: "views.schedForm.sections.alert-optional.fields.above.help",
            },
          ],
        },
      ],
      side: [
        {
          id: "callout",
          type: "callout",
          tone: "warning",
          body: "views.schedForm.side.callout.body",
        },
      ],
      submit: {
        id: "submit",
        label: "views.schedForm.submit.label",
        operation: createReportSchedule,
        toast: "views.schedForm.submit.toast",
      },
    },
    schedEdit: {
      kind: "custom",
      title: "views.schedEdit.title",
      path: "/data/reports/schedules/[id]/edit",
      back: "schedule",
      submit: {
        id: "submit",
        label: "views.schedEdit.submit.label",
        operation: replaceReportSchedule,
        toast: "views.schedEdit.submit.toast",
      },
    },
  },
  dialogs: {
    export: {
      kind: "form",
      icon: "download",
      title: "dialogs.export.title",
      body: "dialogs.export.body",
      callout: {
        tone: "info",
        body: "dialogs.export.callout.body",
      },
      fields: [
        {
          id: "format",
          label: "dialogs.export.fields.format.label",
          kind: "radio",
          options: [
            {
              id: "csv",
              label: "dialogs.export.fields.format.options.csv.label",
            },
            {
              id: "xlsx",
              label: "dialogs.export.fields.format.options.xlsx.label",
            },
          ],
        },
        {
          id: "columns",
          label: "dialogs.export.fields.columns.label",
          kind: "checks",
        },
        {
          id: "reason",
          label: "dialogs.export.fields.reason.label",
          kind: "textarea",
          help: "dialogs.export.fields.reason.help",
          placeholder: "dialogs.export.fields.reason.placeholder",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.export.confirm.label",
        operation: exportReport,
      },
      toast: "dialogs.export.toast",
    },
    note: {
      kind: "form",
      icon: "message",
      title: "dialogs.note.title",
      callout: {
        tone: "info",
        body: "dialogs.note.callout.body",
      },
      fields: [
        {
          id: "period",
          label: "dialogs.note.fields.period.label",
          kind: "select",
          help: "dialogs.note.fields.period.help",
        },
        {
          id: "body",
          label: "dialogs.note.fields.body.label",
          kind: "textarea",
          required: true,
          help: "dialogs.note.fields.body.help",
        },
        {
          id: "isPinned",
          label: "dialogs.note.fields.isPinned.label",
          kind: "toggle",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.note.confirm.label",
        operation: createReportAnnotation,
      },
      toast: "dialogs.note.toast",
    },
    noteEdit: {
      kind: "form",
      icon: "edit",
      title: "dialogs.noteEdit.title",
      body: "dialogs.noteEdit.body",
      fields: [
        {
          id: "body",
          label: "dialogs.noteEdit.fields.body.label",
          kind: "textarea",
          required: true,
        },
        {
          id: "isPinned",
          label: "dialogs.noteEdit.fields.isPinned.label",
          kind: "toggle",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.noteEdit.confirm.label",
        operation: updateReportAnnotation,
      },
      toast: "dialogs.noteEdit.toast",
    },
    noteDelete: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.noteDelete.title",
      body: "dialogs.noteDelete.body",
      confirm: {
        id: "confirm",
        label: "dialogs.noteDelete.confirm.label",
        operation: deleteReportAnnotation,
      },
      toast: "dialogs.noteDelete.toast",
    },
    creatorLacksRight: {
      kind: "confirm",
      icon: "lock",
      title: "dialogs.creatorLacksRight.title",
      body: "dialogs.creatorLacksRight.body",
      confirm: {
        id: "confirm",
        label: "dialogs.creatorLacksRight.confirm.label",
        operation: createReportSchedule,
        to: "view:schedForm",
      },
    },
    schedOff: {
      kind: "confirm",
      title: "dialogs.schedOff.title",
      body: "dialogs.schedOff.body",
      confirm: {
        id: "confirm",
        label: "dialogs.schedOff.confirm.label",
        operation: setReportScheduleEnabled,
      },
      toast: "dialogs.schedOff.toast",
    },
    schedDelete: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.schedDelete.title",
      body: "dialogs.schedDelete.body",
      confirm: {
        id: "confirm",
        label: "dialogs.schedDelete.confirm.label",
        operation: deleteReportSchedule,
      },
      toast: "dialogs.schedDelete.toast",
    },
  },
};
