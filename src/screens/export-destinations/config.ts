/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  createExportDestination,
  deleteExportDestination,
  deleteExportSchedule,
  getExportDestination,
  listExportDestinations,
  updateExportDestination,
  updateExportSchedule,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "export-destinations",
  nav: "data.export_destinations",
  title: "title",
  operations: [
    createExportDestination,
    deleteExportDestination,
    deleteExportSchedule,
    getExportDestination,
    listExportDestinations,
    updateExportDestination,
    updateExportSchedule,
  ],
  views: {
    list: {
      kind: "list",
      title: "title",
      subtitle: "views.list.subtitle",
      path: "/data/export-destinations",
      actions: [
        {
          id: "new-destination",
          label: "views.list.actions.new-destination.label",
          icon: "plus",
          primary: true,
          operation: createExportDestination,
          to: "view:form",
        },
      ],
      columns: [
        {
          id: "label",
          label: "views.list.columns.label.label",
          kind: "title",
        },
        {
          id: "kind",
          label: "views.list.columns.kind.label",
          kind: "chip",
        },
        {
          id: "bucket",
          label: "views.list.columns.bucket.label",
          kind: "code",
        },
        {
          id: "fp",
          label: "views.list.columns.fp.label",
          kind: "code",
        },
        {
          id: "used",
          label: "views.list.columns.used.label",
          kind: "num",
        },
        {
          id: "upd",
          label: "views.list.columns.upd.label",
          kind: "date",
        },
      ],
      card: {
        title: "label",
        sub: "bucket",
        chips: ["kind"],
        meta: ["upd"],
        end: "used",
      },
      rowActions: [
        {
          id: "open",
          label: "views.list.rowActions.open.label",
          icon: "eye",
          operation: getExportDestination,
          to: "view:detail",
        },
        {
          id: "change-address-or-key",
          label: "views.list.rowActions.change-address-or-key.label",
          icon: "key",
          operation: updateExportDestination,
          to: "view:edit",
        },
        {
          id: "delete",
          label: "views.list.rowActions.delete.label",
          icon: "trash",
          tone: "danger",
          operation: deleteExportDestination,
          to: "dialog:delete",
        },
      ],
      open: "view:detail",
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
        icon: "cloud",
        action: {
          id: "new-destination",
          label: "views.list.empty.action.label",
          icon: "plus",
          to: "view:form",
        },
      },
    },
    detail: {
      kind: "detail",
      title: "title",
      path: "/data/export-destinations/[id]",
      back: "list",
      actions: [
        {
          id: "change-address-or-key",
          label: "views.detail.actions.change-address-or-key.label",
          icon: "key",
          primary: true,
          operation: updateExportDestination,
          to: "view:edit",
        },
      ],
      more: [
        {
          id: "delete",
          label: "views.detail.more.delete.label",
          icon: "trash",
          tone: "danger",
          operation: deleteExportDestination,
          to: "dialog:deleteInUse",
        },
      ],
      tabs: [
        {
          id: "overview",
          label: "views.detail.tabs.overview.label",
          main: [
            {
              id: "address",
              type: "fields",
              title: "views.detail.tabs.overview.main.address.title",
              rows: [
                {
                  id: "label",
                  label: "views.detail.tabs.overview.main.address.rows.label.label",
                  kind: "text",
                },
                {
                  id: "kind",
                  label: "views.detail.tabs.overview.main.address.rows.kind.label",
                  kind: "code",
                },
                {
                  id: "endpoint",
                  label: "views.detail.tabs.overview.main.address.rows.endpoint.label",
                  kind: "code",
                },
                {
                  id: "bucket",
                  label: "views.detail.tabs.overview.main.address.rows.bucket.label",
                  kind: "code",
                },
                {
                  id: "region",
                  label: "views.detail.tabs.overview.main.address.rows.region.label",
                  kind: "code",
                },
                {
                  id: "path-prefix",
                  label: "views.detail.tabs.overview.main.address.rows.path-prefix.label",
                  kind: "code",
                },
              ],
            },
            {
              id: "key",
              type: "fields",
              title: "views.detail.tabs.overview.main.key.title",
              rows: [
                {
                  id: "key-fingerprint",
                  label: "views.detail.tabs.overview.main.key.rows.key-fingerprint.label",
                  kind: "code",
                },
                {
                  id: "secret-key",
                  label: "views.detail.tabs.overview.main.key.rows.secret-key.label",
                  kind: "text",
                },
                {
                  id: "created",
                  label: "views.detail.tabs.overview.main.key.rows.created.label",
                  kind: "text",
                },
                {
                  id: "updated",
                  label: "views.detail.tabs.overview.main.key.rows.updated.label",
                  kind: "text",
                },
              ],
            },
          ],
          side: [
            {
              id: "scheduled-exports-you-can-see",
              type: "list",
              title: "views.detail.tabs.overview.side.scheduled-exports-you-can-see.title",
              items: [
                {
                  id: "orders-for-the-warehouse",
                  label:
                    "views.detail.tabs.overview.side.scheduled-exports-you-can-see.items.orders-for-the-warehouse.label",
                  description:
                    "views.detail.tabs.overview.side.scheduled-exports-you-can-see.items.orders-for-the-warehouse.description",
                  icon: "clock",
                },
                {
                  id: "weekly-customers",
                  label:
                    "views.detail.tabs.overview.side.scheduled-exports-you-can-see.items.weekly-customers.label",
                  description:
                    "views.detail.tabs.overview.side.scheduled-exports-you-can-see.items.weekly-customers.description",
                  icon: "clock",
                },
              ],
            },
            {
              id: "callout",
              type: "callout",
              tone: "warning",
              body: "views.detail.tabs.overview.side.callout.body",
            },
          ],
        },
        {
          id: "history",
          label: "views.detail.tabs.history.label",
          main: [
            {
              id: "changes",
              type: "timeline",
              title: "views.detail.tabs.history.main.changes.title",
            },
          ],
        },
      ],
    },
    form: {
      kind: "form",
      title: "views.form.title",
      subtitle: "views.form.subtitle",
      path: "/data/export-destinations/new",
      back: "list",
      sections: [
        {
          id: "address",
          title: "views.form.sections.address.title",
          fields: [
            {
              id: "label",
              label: "views.form.sections.address.fields.label.label",
              kind: "text",
              required: true,
              help: "views.form.sections.address.fields.label.help",
            },
            {
              id: "endpoint",
              label: "views.form.sections.address.fields.endpoint.label",
              kind: "text",
              required: true,
              ltr: true,
            },
            {
              id: "bucket",
              label: "views.form.sections.address.fields.bucket.label",
              kind: "text",
              required: true,
              ltr: true,
              width: "half",
            },
            {
              id: "region",
              label: "views.form.sections.address.fields.region.label",
              kind: "text",
              ltr: true,
              width: "half",
              placeholder: "views.form.sections.address.fields.region.placeholder",
            },
            {
              id: "pathPrefix",
              label: "views.form.sections.address.fields.pathPrefix.label",
              kind: "text",
              ltr: true,
              help: "views.form.sections.address.fields.pathPrefix.help",
            },
          ],
        },
        {
          id: "access-key",
          title: "views.form.sections.access-key.title",
          description: "views.form.sections.access-key.description",
          fields: [
            {
              id: "accessKeyId",
              label: "views.form.sections.access-key.fields.accessKeyId.label",
              kind: "text",
              required: true,
              ltr: true,
            },
            {
              id: "secretAccessKey",
              label: "views.form.sections.access-key.fields.secretAccessKey.label",
              kind: "password",
              required: true,
              ltr: true,
            },
          ],
        },
      ],
      side: [
        {
          id: "addresses-refused",
          type: "callout",
          title: "views.form.side.addresses-refused.title",
          tone: "info",
          body: "views.form.side.addresses-refused.body",
        },
      ],
      submit: {
        id: "submit",
        label: "views.form.submit.label",
        operation: createExportDestination,
        toast: "views.form.submit.toast",
      },
    },
    edit: {
      kind: "form",
      title: "views.edit.title",
      path: "/data/export-destinations/[id]/edit",
      back: "detail",
      editPath: "/data/export-destinations/[id]/edit",
      sections: [
        {
          id: "address",
          title: "views.edit.sections.address.title",
          fields: [
            {
              id: "label",
              label: "views.edit.sections.address.fields.label.label",
              kind: "text",
            },
            {
              id: "endpoint",
              label: "views.edit.sections.address.fields.endpoint.label",
              kind: "text",
              ltr: true,
            },
            {
              id: "bucket",
              label: "views.edit.sections.address.fields.bucket.label",
              kind: "text",
              ltr: true,
              width: "half",
            },
            {
              id: "pathPrefix",
              label: "views.edit.sections.address.fields.pathPrefix.label",
              kind: "text",
              ltr: true,
              width: "half",
            },
          ],
        },
        {
          id: "new-key",
          title: "views.edit.sections.new-key.title",
          description: "views.edit.sections.new-key.description",
          fields: [
            {
              id: "fp",
              label: "views.edit.sections.new-key.fields.fp.label",
              kind: "readonly",
            },
            {
              id: "accessKeyId",
              label: "views.edit.sections.new-key.fields.accessKeyId.label",
              kind: "text",
              ltr: true,
              width: "half",
            },
            {
              id: "secretAccessKey",
              label: "views.edit.sections.new-key.fields.secretAccessKey.label",
              kind: "password",
              ltr: true,
              width: "half",
            },
          ],
        },
      ],
      side: [
        {
          id: "callout",
          type: "callout",
          tone: "warning",
          body: "views.edit.side.callout.body",
        },
      ],
      submit: {
        id: "submit",
        label: "views.edit.submit.label",
        operation: updateExportDestination,
        toast: "views.edit.submit.toast",
      },
    },
  },
  dialogs: {
    delete: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.delete.title",
      body: "dialogs.delete.body",
      confirm: {
        id: "confirm",
        label: "dialogs.delete.confirm.label",
        operation: deleteExportDestination,
      },
      toast: "dialogs.delete.toast",
    },
    deleteInUse: {
      kind: "confirm",
      icon: "alert",
      title: "dialogs.deleteInUse.title",
      body: "dialogs.deleteInUse.body",
      confirm: {
        id: "confirm",
        label: "dialogs.deleteInUse.confirm.label",
      },
    },
    moveSchedule: {
      kind: "form",
      icon: "cloud",
      title: "dialogs.moveSchedule.title",
      body: "dialogs.moveSchedule.body",
      fields: [
        {
          id: "destinationId",
          label: "dialogs.moveSchedule.fields.destinationId.label",
          kind: "select",
          required: true,
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.moveSchedule.confirm.label",
        operation: updateExportSchedule,
        to: "dialog:deleteInUse",
      },
      toast: "dialogs.moveSchedule.toast",
    },
    deleteSchedule: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.deleteSchedule.title",
      body: "dialogs.deleteSchedule.body",
      confirm: {
        id: "confirm",
        label: "dialogs.deleteSchedule.confirm.label",
        operation: deleteExportSchedule,
        to: "dialog:deleteInUse",
      },
      toast: "dialogs.deleteSchedule.toast",
    },
  },
};
