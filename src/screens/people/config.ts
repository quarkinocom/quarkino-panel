/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  createSavedView,
  getPerson,
  listExporters,
  listPeople,
  listRemarks,
  listSavedViews,
  requestExport,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "people",
  nav: "people.people",
  title: "title",
  operations: [
    createSavedView,
    getPerson,
    listExporters,
    listPeople,
    listRemarks,
    listSavedViews,
    requestExport,
  ],
  views: {
    list: {
      kind: "list",
      title: "title",
      subtitle: "views.list.subtitle",
      path: "/people/people",
      actions: [
        {
          id: "export",
          label: "views.list.actions.export.label",
          icon: "download",
          operation: listExporters,
          to: "dialog:export",
        },
      ],
      search: "views.list.search",
      columns: [
        {
          id: "name",
          label: "views.list.columns.name.label",
          kind: "person",
        },
        {
          id: "email",
          label: "views.list.columns.email.label",
          kind: "code",
        },
        {
          id: "phone",
          label: "views.list.columns.phone.label",
          kind: "code",
        },
        {
          id: "rel",
          label: "views.list.columns.rel.label",
          kind: "chips",
        },
        {
          id: "orders",
          label: "views.list.columns.orders.label",
          kind: "num",
        },
        {
          id: "first",
          label: "views.list.columns.first.label",
          kind: "date",
        },
        {
          id: "last",
          label: "views.list.columns.last.label",
          kind: "date",
        },
      ],
      card: {
        title: "name",
        sub: "email",
        chips: ["rel"],
        meta: ["last"],
        end: "orders",
      },
      rowActions: [
        {
          id: "open",
          label: "views.list.rowActions.open.label",
          icon: "eye",
          operation: getPerson,
          to: "view:detail",
        },
      ],
      open: "view:detail",
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
        icon: "user",
      },
    },
    detail: {
      kind: "detail",
      title: "views.detail.title",
      path: "/people/people/[id]",
      back: "list",
      tabs: [
        {
          id: "overview",
          label: "views.detail.tabs.overview.label",
          main: [
            {
              id: "stats",
              type: "stats",
              items: [
                {
                  id: "orders-here",
                  label: "views.detail.tabs.overview.main.stats.items.orders-here.label",
                  kind: "text",
                },
                {
                  id: "spent-here",
                  label: "views.detail.tabs.overview.main.stats.items.spent-here.label",
                  kind: "text",
                },
                {
                  id: "last-paid",
                  label: "views.detail.tabs.overview.main.stats.items.last-paid.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "how-to-reach-them-as-held-here",
              type: "fields",
              title: "views.detail.tabs.overview.main.how-to-reach-them-as-held-here.title",
              rows: [
                {
                  id: "first-name",
                  label:
                    "views.detail.tabs.overview.main.how-to-reach-them-as-held-here.rows.first-name.label",
                  kind: "text",
                },
                {
                  id: "last-name",
                  label:
                    "views.detail.tabs.overview.main.how-to-reach-them-as-held-here.rows.last-name.label",
                  kind: "text",
                },
                {
                  id: "email",
                  label:
                    "views.detail.tabs.overview.main.how-to-reach-them-as-held-here.rows.email.label",
                  kind: "code",
                },
                {
                  id: "phone",
                  label:
                    "views.detail.tabs.overview.main.how-to-reach-them-as-held-here.rows.phone.label",
                  kind: "code",
                },
              ],
            },
            {
              id: "how-they-are-related",
              type: "table",
              title: "views.detail.tabs.overview.main.how-they-are-related.title",
              columns: [
                {
                  id: "k",
                  label: "views.detail.tabs.overview.main.how-they-are-related.columns.k.label",
                  kind: "title",
                },
                {
                  id: "f",
                  label: "views.detail.tabs.overview.main.how-they-are-related.columns.f.label",
                  kind: "date",
                },
                {
                  id: "l",
                  label: "views.detail.tabs.overview.main.how-they-are-related.columns.l.label",
                  kind: "date",
                },
              ],
              card: {
                title: "k",
                end: "l",
              },
            },
          ],
          side: [
            {
              id: "in-this-organisation",
              type: "list",
              title: "views.detail.tabs.overview.side.in-this-organisation.title",
              items: [],
            },
            {
              id: "this-organisation-s-notes",
              type: "timeline",
              title: "views.detail.tabs.overview.side.this-organisation-s-notes.title",
            },
            {
              id: "nothing-to-edit-here",
              type: "callout",
              title: "views.detail.tabs.overview.side.nothing-to-edit-here.title",
              tone: "info",
              body: "views.detail.tabs.overview.side.nothing-to-edit-here.body",
            },
            {
              id: "no-address-in-this-organisation-s-records",
              type: "callout",
              title:
                "views.detail.tabs.overview.side.no-address-in-this-organisation-s-records.title",
              tone: "info",
              body: "views.detail.tabs.overview.side.no-address-in-this-organisation-s-records.body",
            },
          ],
        },
      ],
    },
  },
  dialogs: {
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
          id: "cols",
          label: "dialogs.export.fields.cols.label",
          kind: "checks",
          options: [
            {
              id: "customer-since",
              label: "dialogs.export.fields.cols.options.customer-since.label",
            },
            {
              id: "last-seen-here",
              label: "dialogs.export.fields.cols.options.last-seen-here.label",
            },
            {
              id: "relations",
              label: "dialogs.export.fields.cols.options.relations.label",
            },
            {
              id: "orders",
              label: "dialogs.export.fields.cols.options.orders.label",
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
              id: "first-name",
              label: "dialogs.export.fields.personal.options.first-name.label",
            },
            {
              id: "last-name",
              label: "dialogs.export.fields.personal.options.last-name.label",
            },
            {
              id: "email",
              label: "dialogs.export.fields.personal.options.email.label",
            },
            {
              id: "phone",
              label: "dialogs.export.fields.personal.options.phone.label",
            },
          ],
        },
        {
          id: "reason",
          label: "dialogs.export.fields.reason.label",
          kind: "textarea",
          required: true,
          help: "dialogs.export.fields.reason.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.export.confirm.label",
        operation: requestExport,
      },
      toast: "dialogs.export.toast",
    },
  },
};
