/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  captureLayoutTemplate,
  createLayoutTemplate,
  deleteLayoutTemplate,
  getLayoutTemplate,
  listAuditLogs,
  listLayoutTemplates,
  updateLayoutTemplate,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "layout-templates",
  nav: "content.layout_templates",
  title: "title",
  operations: [
    captureLayoutTemplate,
    createLayoutTemplate,
    deleteLayoutTemplate,
    getLayoutTemplate,
    listAuditLogs,
    listLayoutTemplates,
    updateLayoutTemplate,
  ],
  views: {
    list: {
      kind: "list",
      title: "title",
      subtitle: "views.list.subtitle",
      path: "/content/layout-templates",
      actions: [
        {
          id: "capture-from-a-page",
          label: "views.list.actions.capture-from-a-page.label",
          icon: "copy",
          operation: captureLayoutTemplate,
          to: "dialog:capture",
        },
        {
          id: "new-template",
          label: "views.list.actions.new-template.label",
          icon: "plus",
          primary: true,
          operation: createLayoutTemplate,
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
          id: "origin",
          label: "views.list.filters.origin.label",
        },
        {
          id: "created",
          label: "views.list.filters.created.label",
        },
      ],
      columns: [
        {
          id: "name",
          label: "views.list.columns.name.label",
          kind: "title",
        },
        {
          id: "key",
          label: "views.list.columns.key.label",
          kind: "code",
        },
        {
          id: "type",
          label: "views.list.columns.type.label",
          kind: "chip",
        },
        {
          id: "rows",
          label: "views.list.columns.rows.label",
          kind: "num",
        },
        {
          id: "blocks",
          label: "views.list.columns.blocks.label",
          kind: "num",
        },
        {
          id: "origin",
          label: "views.list.columns.origin.label",
          kind: "chip",
        },
        {
          id: "created",
          label: "views.list.columns.created.label",
          kind: "date",
        },
      ],
      card: {
        title: "name",
        sub: "key",
        chips: ["type"],
        meta: ["origin"],
        end: "blocks",
      },
      rowActions: [
        {
          id: "open",
          label: "views.list.rowActions.open.label",
          icon: "eye",
          operation: getLayoutTemplate,
          to: "view:detail",
        },
        {
          id: "rename-or-change-type",
          label: "views.list.rowActions.rename-or-change-type.label",
          icon: "edit",
          operation: updateLayoutTemplate,
          to: "dialog:edit",
        },
        {
          id: "delete",
          label: "views.list.rowActions.delete.label",
          icon: "trash",
          tone: "danger",
          operation: deleteLayoutTemplate,
          to: "dialog:delete",
        },
      ],
      open: "view:detail",
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
        icon: "layout",
        action: {
          id: "new-template",
          label: "views.list.empty.action.label",
          icon: "plus",
          to: "view:form",
        },
      },
    },
    detail: {
      kind: "detail",
      title: "title",
      path: "/content/layout-templates/[id]",
      back: "list",
      actions: [
        {
          id: "rename-or-change-type",
          label: "views.detail.actions.rename-or-change-type.label",
          icon: "edit",
          primary: true,
          operation: updateLayoutTemplate,
          to: "dialog:edit",
        },
      ],
      more: [
        {
          id: "delete-template",
          label: "views.detail.more.delete-template.label",
          icon: "trash",
          tone: "danger",
          operation: deleteLayoutTemplate,
          to: "dialog:delete",
        },
      ],
      tabs: [
        {
          id: "structure",
          label: "views.detail.tabs.structure.label",
          main: [
            {
              id: "rows-cannot-change-after-saving",
              type: "callout",
              title: "views.detail.tabs.structure.main.rows-cannot-change-after-saving.title",
              tone: "info",
              body: "views.detail.tabs.structure.main.rows-cannot-change-after-saving.body",
            },
            {
              id: "rows-and-blocks",
              type: "custom",
              design: "tree",
              title: "views.detail.tabs.structure.main.rows-and-blocks.title",
            },
          ],
          side: [
            {
              id: "details",
              type: "fields",
              title: "views.detail.tabs.structure.side.details.title",
              rows: [
                {
                  id: "key",
                  label: "views.detail.tabs.structure.side.details.rows.key.label",
                  kind: "code",
                },
                {
                  id: "content-type",
                  label: "views.detail.tabs.structure.side.details.rows.content-type.label",
                  kind: "text",
                },
                {
                  id: "rows",
                  label: "views.detail.tabs.structure.side.details.rows.rows.label",
                  kind: "text",
                },
                {
                  id: "blocks",
                  label: "views.detail.tabs.structure.side.details.rows.blocks.label",
                  kind: "text",
                },
                {
                  id: "created",
                  label: "views.detail.tabs.structure.side.details.rows.created.label",
                  kind: "text",
                },
                {
                  id: "preset",
                  label: "views.detail.tabs.structure.side.details.rows.preset.label",
                  kind: "bool",
                },
              ],
            },
          ],
        },
        {
          id: "description",
          label: "views.detail.tabs.description.label",
          main: [
            {
              id: "fields",
              type: "fields",
              rows: [
                {
                  id: "description",
                  label: "views.detail.tabs.description.main.fields.rows.description.label",
                  kind: "text",
                },
              ],
            },
          ],
        },
        {
          id: "history",
          label: "views.detail.tabs.history.label",
          main: [
            {
              id: "from-the-audit-log",
              type: "timeline",
              title: "views.detail.tabs.history.main.from-the-audit-log.title",
              actions: [
                {
                  id: "reload",
                  label: "views.detail.tabs.history.main.from-the-audit-log.actions.reload.label",
                  icon: "refresh",
                  operation: listAuditLogs,
                },
              ],
            },
          ],
        },
      ],
    },
    form: {
      kind: "form",
      title: "views.form.title",
      subtitle: "views.form.subtitle",
      path: "/content/layout-templates/new",
      back: "list",
      sections: [
        {
          id: "identity",
          title: "views.form.sections.identity.title",
          fields: [
            {
              id: "name",
              label: "views.form.sections.identity.fields.name.label",
              kind: "text",
              required: true,
              width: "half",
              help: "views.form.sections.identity.fields.name.help",
            },
            {
              id: "key",
              label: "views.form.sections.identity.fields.key.label",
              kind: "text",
              required: true,
              ltr: true,
              width: "half",
              help: "views.form.sections.identity.fields.key.help",
            },
            {
              id: "type",
              label: "views.form.sections.identity.fields.type.label",
              kind: "select",
              help: "views.form.sections.identity.fields.type.help",
            },
            {
              id: "desc",
              label: "views.form.sections.identity.fields.desc.label",
              kind: "textarea",
              help: "views.form.sections.identity.fields.desc.help",
            },
          ],
        },
        {
          id: "rows",
          title: "views.form.sections.rows.title",
          description: "views.form.sections.rows.description",
          fields: [
            {
              id: "rows",
              label: "views.form.sections.rows.fields.rows.label",
              kind: "repeater",
              columns: [
                {
                  id: "shape",
                  label: "views.form.sections.rows.fields.rows.columns.shape.label",
                },
              ],
              add: "views.form.sections.rows.fields.rows.add",
            },
          ],
        },
      ],
      side: [
        {
          id: "row-shapes",
          type: "list",
          title: "views.form.side.row-shapes.title",
          items: [
            {
              id: "12",
              label: "views.form.side.row-shapes.items.12.label",
              description: "views.form.side.row-shapes.items.12.description",
              icon: "layout",
            },
            {
              id: "6-6",
              label: "views.form.side.row-shapes.items.6-6.label",
              description: "views.form.side.row-shapes.items.6-6.description",
              icon: "columns",
            },
            {
              id: "4-4-4",
              label: "views.form.side.row-shapes.items.4-4-4.label",
              description: "views.form.side.row-shapes.items.4-4-4.description",
              icon: "columns",
            },
            {
              id: "3-3-3-3",
              label: "views.form.side.row-shapes.items.3-3-3-3.label",
              description: "views.form.side.row-shapes.items.3-3-3-3.description",
              icon: "columns",
            },
            {
              id: "8-4-4-8",
              label: "views.form.side.row-shapes.items.8-4-4-8.label",
              description: "views.form.side.row-shapes.items.8-4-4-8.description",
              icon: "columns",
            },
            {
              id: "9-3-3-9",
              label: "views.form.side.row-shapes.items.9-3-3-9.label",
              description: "views.form.side.row-shapes.items.9-3-3-9.description",
              icon: "columns",
            },
          ],
        },
      ],
      submit: {
        id: "submit",
        label: "views.form.submit.label",
        operation: createLayoutTemplate,
        toast: "views.form.submit.toast",
      },
    },
  },
  dialogs: {
    capture: {
      kind: "form",
      icon: "copy",
      title: "dialogs.capture.title",
      body: "dialogs.capture.body",
      callout: {
        tone: "info",
        body: "dialogs.capture.callout.body",
      },
      fields: [
        {
          id: "entry",
          label: "dialogs.capture.fields.entry.label",
          kind: "select",
          required: true,
        },
        {
          id: "name",
          label: "dialogs.capture.fields.name.label",
          kind: "text",
          required: true,
          width: "half",
        },
        {
          id: "key",
          label: "dialogs.capture.fields.key.label",
          kind: "text",
          required: true,
          ltr: true,
          width: "half",
          help: "dialogs.capture.fields.key.help",
        },
        {
          id: "desc",
          label: "dialogs.capture.fields.desc.label",
          kind: "textarea",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.capture.confirm.label",
        operation: captureLayoutTemplate,
      },
      toast: "dialogs.capture.toast",
    },
    edit: {
      kind: "form",
      icon: "edit",
      title: "dialogs.edit.title",
      fields: [
        {
          id: "name",
          label: "dialogs.edit.fields.name.label",
          kind: "text",
          required: true,
        },
        {
          id: "type",
          label: "dialogs.edit.fields.type.label",
          kind: "select",
        },
        {
          id: "desc",
          label: "dialogs.edit.fields.desc.label",
          kind: "textarea",
        },
        {
          id: "key",
          label: "dialogs.edit.fields.key.label",
          kind: "readonly",
          help: "dialogs.edit.fields.key.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.edit.confirm.label",
        operation: updateLayoutTemplate,
      },
      toast: "dialogs.edit.toast",
    },
    delete: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.delete.title",
      body: "dialogs.delete.body",
      confirm: {
        id: "confirm",
        label: "dialogs.delete.confirm.label",
        operation: deleteLayoutTemplate,
      },
      toast: "dialogs.delete.toast",
    },
  },
};
