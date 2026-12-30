/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  getAuditLog,
  getSupportVisit,
  listAuditActions,
  listAuditLogs,
  listSupportVisits,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "audit",
  nav: "system.audit",
  title: "title",
  operations: [getAuditLog, getSupportVisit, listAuditActions, listAuditLogs, listSupportVisits],
  views: {
    list: {
      kind: "list",
      title: "views.list.title",
      subtitle: "views.list.subtitle",
      path: "/system/audit",
      actions: [
        {
          id: "support-visits",
          label: "views.list.actions.support-visits.label",
          icon: "eye",
          operation: listSupportVisits,
          to: "view:visits",
        },
        {
          id: "export-file",
          label: "views.list.actions.export-file.label",
          icon: "download",
          to: "dialog:export",
        },
      ],
      filters: [
        {
          id: "actor",
          label: "views.list.filters.actor.label",
        },
        {
          id: "action",
          label: "views.list.filters.action.label",
        },
        {
          id: "target-type",
          label: "views.list.filters.target-type.label",
        },
        {
          id: "when",
          label: "views.list.filters.when.label",
        },
      ],
      columns: [
        {
          id: "when",
          label: "views.list.columns.when.label",
          kind: "date",
        },
        {
          id: "actor",
          label: "views.list.columns.actor.label",
          kind: "person",
        },
        {
          id: "action",
          label: "views.list.columns.action.label",
          kind: "title",
        },
        {
          id: "type",
          label: "views.list.columns.type.label",
          kind: "code",
        },
        {
          id: "target",
          label: "views.list.columns.target.label",
          kind: "code",
        },
        {
          id: "tag",
          label: "views.list.columns.tag.label",
          kind: "chips",
        },
      ],
      card: {
        title: "action",
        sub: "actor",
        chips: ["tag"],
        meta: ["when", "type"],
      },
      rowActions: [
        {
          id: "entry-details",
          label: "views.list.rowActions.entry-details.label",
          icon: "eye",
          operation: listAuditLogs,
          to: "dialog:entry",
        },
        {
          id: "every-act-on-this-record",
          label: "views.list.rowActions.every-act-on-this-record.label",
          icon: "search",
          operation: listAuditLogs,
          to: "view:list",
        },
        {
          id: "everything-this-actor-did",
          label: "views.list.rowActions.everything-this-actor-did.label",
          icon: "user",
          operation: listAuditLogs,
          to: "view:list",
        },
        {
          id: "target-s-change-history",
          label: "views.list.rowActions.target-s-change-history.label",
          icon: "history",
        },
      ],
      open: "dialog:entry",
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
        icon: "history",
      },
    },
    visits: {
      kind: "list",
      title: "views.visits.title",
      subtitle: "views.visits.subtitle",
      path: "/system/audit/visits",
      back: "list",
      filters: [
        {
          id: "operator",
          label: "views.visits.filters.operator.label",
        },
        {
          id: "started",
          label: "views.visits.filters.started.label",
        },
      ],
      columns: [
        {
          id: "op",
          label: "views.visits.columns.op.label",
          kind: "person",
        },
        {
          id: "who",
          label: "views.visits.columns.who.label",
          kind: "person",
        },
        {
          id: "kind",
          label: "views.visits.columns.kind.label",
          kind: "chip",
        },
        {
          id: "at",
          label: "views.visits.columns.at.label",
          kind: "date",
        },
        {
          id: "state",
          label: "views.visits.columns.state.label",
          kind: "chip",
        },
        {
          id: "acts",
          label: "views.visits.columns.acts.label",
          kind: "num",
        },
        {
          id: "read",
          label: "views.visits.columns.read.label",
          kind: "text",
        },
      ],
      card: {
        title: "who",
        sub: "op",
        chips: ["state"],
        meta: ["at", "read"],
        end: "acts",
      },
      rowActions: [
        {
          id: "acts-of-this-visit",
          label: "views.visits.rowActions.acts-of-this-visit.label",
          icon: "list",
          operation: getSupportVisit,
          to: "view:visit",
        },
        {
          id: "this-operator-s-visits",
          label: "views.visits.rowActions.this-operator-s-visits.label",
          icon: "user",
          operation: listSupportVisits,
          to: "view:visits",
        },
        {
          id: "this-person-s-visits",
          label: "views.visits.rowActions.this-person-s-visits.label",
          icon: "users",
          operation: listSupportVisits,
          to: "view:visits",
        },
      ],
      open: "view:visit",
      empty: {
        title: "views.visits.empty.title",
        body: "views.visits.empty.body",
        icon: "eye",
      },
    },
    visit: {
      kind: "detail",
      title: "title",
      path: "/system/audit/visits/[visitId]",
      back: "visits",
      actions: [
        {
          id: "all-visits-to-this-person",
          label: "views.visit.actions.all-visits-to-this-person.label",
          icon: "users",
          operation: listSupportVisits,
          to: "view:visits",
        },
      ],
      callout: {
        id: "callout",
        type: "callout",
        title: "views.visit.callout.title",
        tone: "warning",
        body: "views.visit.callout.body",
      },
      tabs: [
        {
          id: "acts",
          label: "views.visit.tabs.acts.label",
          main: [
            {
              id: "recorded-acts-oldest-first",
              type: "table",
              title: "views.visit.tabs.acts.main.recorded-acts-oldest-first.title",
              note: "views.visit.tabs.acts.main.recorded-acts-oldest-first.note",
              columns: [
                {
                  id: "at",
                  label: "views.visit.tabs.acts.main.recorded-acts-oldest-first.columns.at.label",
                  kind: "date",
                },
                {
                  id: "a",
                  label: "views.visit.tabs.acts.main.recorded-acts-oldest-first.columns.a.label",
                  kind: "title",
                },
                {
                  id: "ty",
                  label: "views.visit.tabs.acts.main.recorded-acts-oldest-first.columns.ty.label",
                  kind: "code",
                },
                {
                  id: "id",
                  label: "views.visit.tabs.acts.main.recorded-acts-oldest-first.columns.id.label",
                  kind: "code",
                },
                {
                  id: "m",
                  label: "views.visit.tabs.acts.main.recorded-acts-oldest-first.columns.m.label",
                  kind: "code",
                },
              ],
              rowActions: [
                {
                  id: "entry-details",
                  label:
                    "views.visit.tabs.acts.main.recorded-acts-oldest-first.rowActions.entry-details.label",
                  icon: "eye",
                  operation: getAuditLog,
                  to: "dialog:entry",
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
                  id: "requests",
                  label: "views.visit.tabs.acts.side.stats.items.requests.label",
                  kind: "text",
                },
                {
                  id: "records-read",
                  label: "views.visit.tabs.acts.side.stats.items.records-read.label",
                  kind: "text",
                },
                {
                  id: "personal-records",
                  label: "views.visit.tabs.acts.side.stats.items.personal-records.label",
                  kind: "text",
                },
                {
                  id: "distinct-models",
                  label: "views.visit.tabs.acts.side.stats.items.distinct-models.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "visit",
              type: "fields",
              title: "views.visit.tabs.acts.side.visit.title",
              rows: [
                {
                  id: "operator",
                  label: "views.visit.tabs.acts.side.visit.rows.operator.label",
                  kind: "text",
                },
                {
                  id: "person",
                  label: "views.visit.tabs.acts.side.visit.rows.person.label",
                  kind: "text",
                },
                {
                  id: "kind",
                  label: "views.visit.tabs.acts.side.visit.rows.kind.label",
                  kind: "chip",
                },
                {
                  id: "duration",
                  label: "views.visit.tabs.acts.side.visit.rows.duration.label",
                  kind: "text",
                },
                {
                  id: "visit-id",
                  label: "views.visit.tabs.acts.side.visit.rows.visit-id.label",
                  kind: "code",
                },
              ],
            },
            {
              id: "callout",
              type: "callout",
              tone: "info",
              body: "views.visit.tabs.acts.side.callout.body",
              action: {
                id: "audit-log",
                label: "views.visit.tabs.acts.side.callout.action.label",
                icon: "history",
                to: "view:list",
              },
            },
          ],
        },
        {
          id: "what-is-recorded",
          label: "views.visit.tabs.what-is-recorded.label",
          main: [
            {
              id: "recording-in-this-visit",
              type: "list",
              title: "views.visit.tabs.what-is-recorded.main.recording-in-this-visit.title",
              items: [
                {
                  id: "acts",
                  label:
                    "views.visit.tabs.what-is-recorded.main.recording-in-this-visit.items.acts.label",
                  description:
                    "views.visit.tabs.what-is-recorded.main.recording-in-this-visit.items.acts.description",
                  icon: "check",
                },
                {
                  id: "reads",
                  label:
                    "views.visit.tabs.what-is-recorded.main.recording-in-this-visit.items.reads.label",
                  description:
                    "views.visit.tabs.what-is-recorded.main.recording-in-this-visit.items.reads.description",
                  icon: "eye",
                },
                {
                  id: "start-and-end",
                  label:
                    "views.visit.tabs.what-is-recorded.main.recording-in-this-visit.items.start-and-end.label",
                  description:
                    "views.visit.tabs.what-is-recorded.main.recording-in-this-visit.items.start-and-end.description",
                  icon: "clock",
                },
              ],
            },
            {
              id: "note-from-the-system",
              type: "callout",
              title: "views.visit.tabs.what-is-recorded.main.note-from-the-system.title",
              tone: "info",
              body: "views.visit.tabs.what-is-recorded.main.note-from-the-system.body",
            },
          ],
        },
      ],
    },
  },
  dialogs: {
    entry: {
      kind: "form",
      title: "dialogs.entry.title",
      design: ["callout", "fields", "code", "callout"],
      confirm: {
        id: "confirm",
        label: "dialogs.entry.confirm.label",
      },
    },
    export: {
      kind: "form",
      icon: "download",
      title: "dialogs.export.title",
      body: "dialogs.export.body",
      fields: [
        {
          id: "fmt",
          label: "dialogs.export.fields.fmt.label",
          kind: "radio",
          options: [
            {
              id: "csv",
              label: "dialogs.export.fields.fmt.options.csv.label",
            },
            {
              id: "xlsx",
              label: "dialogs.export.fields.fmt.options.xlsx.label",
            },
          ],
        },
        {
          id: "personal",
          label: "dialogs.export.fields.personal.label",
          kind: "checks",
          help: "dialogs.export.fields.personal.help",
          options: [
            {
              id: "actor",
              label: "dialogs.export.fields.personal.options.actor.label",
            },
            {
              id: "acting-operator",
              label: "dialogs.export.fields.personal.options.acting-operator.label",
            },
            {
              id: "metadata",
              label: "dialogs.export.fields.personal.options.metadata.label",
            },
          ],
        },
        {
          id: "reason",
          label: "dialogs.export.fields.reason.label",
          kind: "textarea",
          help: "dialogs.export.fields.reason.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.export.confirm.label",
      },
      toast: "dialogs.export.toast",
    },
    exportPlain: {
      kind: "form",
      icon: "download",
      title: "dialogs.exportPlain.title",
      body: "dialogs.exportPlain.body",
      callout: {
        tone: "warning",
        body: "dialogs.exportPlain.callout.body",
      },
      fields: [
        {
          id: "fmt",
          label: "dialogs.exportPlain.fields.fmt.label",
          kind: "radio",
          options: [
            {
              id: "csv",
              label: "dialogs.exportPlain.fields.fmt.options.csv.label",
            },
            {
              id: "xlsx",
              label: "dialogs.exportPlain.fields.fmt.options.xlsx.label",
            },
          ],
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.exportPlain.confirm.label",
      },
      toast: "dialogs.exportPlain.toast",
    },
  },
};
