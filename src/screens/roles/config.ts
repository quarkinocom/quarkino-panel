/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  createRole,
  deleteRole,
  explainPermission,
  getRole,
  listGrantableCapabilities,
  listPermissions,
  listRoles,
  setRoleCapabilities,
  updateRole,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "roles",
  nav: "people.roles",
  title: "title",
  operations: [
    createRole,
    deleteRole,
    explainPermission,
    getRole,
    listGrantableCapabilities,
    listPermissions,
    listRoles,
    setRoleCapabilities,
    updateRole,
  ],
  views: {
    list: {
      kind: "list",
      title: "title",
      subtitle: "views.list.subtitle",
      path: "/people/roles",
      actions: [
        {
          id: "why-can-t-they",
          label: "views.list.actions.why-can-t-they.label",
          icon: "search",
          operation: explainPermission,
          to: "dialog:explain",
        },
        {
          id: "compare-roles",
          label: "views.list.actions.compare-roles.label",
          icon: "columns",
          operation: listGrantableCapabilities,
          to: "view:matrix",
        },
        {
          id: "permission-catalogue",
          label: "views.list.actions.permission-catalogue.label",
          icon: "list",
          operation: listPermissions,
          to: "view:catalog",
        },
        {
          id: "new-role",
          label: "views.list.actions.new-role.label",
          icon: "plus",
          primary: true,
          operation: createRole,
          to: "view:form",
        },
      ],
      search: "views.list.search",
      columns: [
        {
          id: "name",
          label: "views.list.columns.name.label",
          kind: "title",
        },
        {
          id: "level",
          label: "views.list.columns.level.label",
          kind: "num",
        },
        {
          id: "kind",
          label: "views.list.columns.kind.label",
          kind: "chips",
        },
        {
          id: "caps",
          label: "views.list.columns.caps.label",
          kind: "num",
        },
        {
          id: "holders",
          label: "views.list.columns.holders.label",
          kind: "num",
        },
        {
          id: "desc",
          label: "views.list.columns.desc.label",
          kind: "text",
        },
      ],
      card: {
        title: "name",
        chips: ["kind"],
        meta: ["desc"],
        end: "level",
      },
      rowActions: [
        {
          id: "open",
          label: "views.list.rowActions.open.label",
          icon: "eye",
          operation: getRole,
          to: "view:detail",
        },
        {
          id: "make-a-new-role-from-this-one",
          label: "views.list.rowActions.make-a-new-role-from-this-one.label",
          icon: "copy",
          operation: createRole,
          to: "view:form",
        },
        {
          id: "change-capabilities",
          label: "views.list.rowActions.change-capabilities.label",
          icon: "shieldCheck",
          operation: setRoleCapabilities,
          to: "view:grants",
        },
        {
          id: "name-and-level",
          label: "views.list.rowActions.name-and-level.label",
          icon: "edit",
          operation: updateRole,
          to: "view:edit",
        },
        {
          id: "delete",
          label: "views.list.rowActions.delete.label",
          icon: "trash",
          tone: "danger",
          operation: deleteRole,
          to: "dialog:delete",
        },
        {
          id: "name-and-description-2",
          label: "views.list.rowActions.name-and-description-2.label",
          icon: "edit",
          operation: updateRole,
          to: "view:edit",
        },
      ],
      open: "view:detail",
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
        icon: "shieldCheck",
        action: {
          id: "new-role",
          label: "views.list.empty.action.label",
          icon: "plus",
          to: "view:form",
        },
      },
    },
    detail: {
      kind: "detail",
      title: "title",
      path: "/people/roles/[id]",
      back: "list",
      actions: [
        {
          id: "name-and-description",
          label: "views.detail.actions.name-and-description.label",
          icon: "edit",
          operation: updateRole,
          to: "view:edit",
        },
        {
          id: "name-and-level",
          label: "views.detail.actions.name-and-level.label",
          icon: "edit",
          operation: updateRole,
          to: "view:edit",
        },
        {
          id: "change-capabilities",
          label: "views.detail.actions.change-capabilities.label",
          icon: "shieldCheck",
          primary: true,
          operation: setRoleCapabilities,
          to: "view:grants",
        },
      ],
      more: [
        {
          id: "why-can-t-they",
          label: "views.detail.more.why-can-t-they.label",
          icon: "search",
          operation: explainPermission,
          to: "dialog:explain",
        },
        {
          id: "make-a-new-role-from-this-one",
          label: "views.detail.more.make-a-new-role-from-this-one.label",
          icon: "copy",
          operation: createRole,
          to: "view:form",
        },
        {
          id: "delete-role",
          label: "views.detail.more.delete-role.label",
          icon: "trash",
          tone: "danger",
          operation: deleteRole,
          to: "dialog:reassign",
        },
      ],
      tabs: [
        {
          id: "capabilities",
          label: "views.detail.tabs.capabilities.label",
          main: [
            {
              id: "what-and-how-far",
              type: "custom",
              design: "matrix",
              title: "views.detail.tabs.capabilities.main.what-and-how-far.title",
              note: "views.detail.tabs.capabilities.main.what-and-how-far.note",
              actions: [
                {
                  id: "change",
                  label:
                    "views.detail.tabs.capabilities.main.what-and-how-far.actions.change.label",
                  icon: "edit",
                  operation: setRoleCapabilities,
                  to: "view:grants",
                },
              ],
            },
            {
              id: "holders-feel-a-change-on-their-next-request",
              type: "callout",
              title:
                "views.detail.tabs.capabilities.main.holders-feel-a-change-on-their-next-request.title",
              tone: "info",
              body: "views.detail.tabs.capabilities.main.holders-feel-a-change-on-their-next-request.body",
            },
          ],
          side: [
            {
              id: "stats",
              type: "stats",
              items: [
                {
                  id: "direct-holders",
                  label: "views.detail.tabs.capabilities.side.stats.items.direct-holders.label",
                  kind: "text",
                },
                {
                  id: "level",
                  label: "views.detail.tabs.capabilities.side.stats.items.level.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "this-number-is-not-everyone",
              type: "callout",
              title: "views.detail.tabs.capabilities.side.this-number-is-not-everyone.title",
              tone: "warning",
              body: "views.detail.tabs.capabilities.side.this-number-is-not-everyone.body",
            },
          ],
        },
        {
          id: "details",
          label: "views.detail.tabs.details.label",
          main: [
            {
              id: "details",
              type: "fields",
              title: "views.detail.tabs.details.main.details.title",
              actions: [
                {
                  id: "edit",
                  label: "views.detail.tabs.details.main.details.actions.edit.label",
                  icon: "edit",
                  operation: updateRole,
                  to: "view:edit",
                },
              ],
              rows: [
                {
                  id: "key",
                  label: "views.detail.tabs.details.main.details.rows.key.label",
                  kind: "code",
                },
                {
                  id: "name",
                  label: "views.detail.tabs.details.main.details.rows.name.label",
                  kind: "text",
                },
                {
                  id: "description",
                  label: "views.detail.tabs.details.main.details.rows.description.label",
                  kind: "text",
                },
                {
                  id: "level",
                  label: "views.detail.tabs.details.main.details.rows.level.label",
                  kind: "text",
                },
                {
                  id: "display-order",
                  label: "views.detail.tabs.details.main.details.rows.display-order.label",
                  kind: "text",
                },
                {
                  id: "system-role",
                  label: "views.detail.tabs.details.main.details.rows.system-role.label",
                  kind: "bool",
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
              id: "capability-changes",
              type: "timeline",
              title: "views.detail.tabs.history.main.capability-changes.title",
              note: "views.detail.tabs.history.main.capability-changes.note",
            },
          ],
        },
      ],
    },
    grants: {
      kind: "custom",
      title: "views.grants.title",
      subtitle: "views.grants.subtitle",
      path: "/people/roles/[id]/capabilities",
      back: "detail",
      submit: {
        id: "submit",
        label: "views.grants.submit.label",
        operation: setRoleCapabilities,
        toast: "views.grants.submit.toast",
      },
    },
    form: {
      kind: "form",
      title: "views.form.title",
      subtitle: "views.form.subtitle",
      path: "/people/roles/new",
      back: "list",
      sections: [
        {
          id: "name-and-rank",
          title: "views.form.sections.name-and-rank.title",
          fields: [
            {
              id: "name",
              label: "views.form.sections.name-and-rank.fields.name.label",
              kind: "text",
              required: true,
              width: "half",
              help: "views.form.sections.name-and-rank.fields.name.help",
            },
            {
              id: "key",
              label: "views.form.sections.name-and-rank.fields.key.label",
              kind: "text",
              required: true,
              ltr: true,
              width: "half",
              help: "views.form.sections.name-and-rank.fields.key.help",
            },
            {
              id: "desc",
              label: "views.form.sections.name-and-rank.fields.desc.label",
              kind: "textarea",
            },
            {
              id: "level",
              label: "views.form.sections.name-and-rank.fields.level.label",
              kind: "number",
              width: "half",
              help: "views.form.sections.name-and-rank.fields.level.help",
            },
            {
              id: "order",
              label: "views.form.sections.name-and-rank.fields.order.label",
              kind: "number",
              width: "half",
            },
          ],
        },
      ],
      side: [
        {
          id: "after-creating-it",
          type: "callout",
          title: "views.form.side.after-creating-it.title",
          tone: "info",
          body: "views.form.side.after-creating-it.body",
        },
      ],
      submit: {
        id: "submit",
        label: "views.form.submit.label",
        operation: createRole,
        toast: "views.form.submit.toast",
      },
    },
    edit: {
      kind: "form",
      title: "views.edit.title",
      path: "/people/roles/[id]/edit",
      back: "detail",
      sections: [
        {
          id: "details",
          title: "views.edit.sections.details.title",
          fields: [
            {
              id: "key",
              label: "views.edit.sections.details.fields.key.label",
              kind: "readonly",
              help: "views.edit.sections.details.fields.key.help",
            },
            {
              id: "name",
              label: "views.edit.sections.details.fields.name.label",
              kind: "text",
              required: true,
            },
            {
              id: "desc",
              label: "views.edit.sections.details.fields.desc.label",
              kind: "textarea",
              help: "views.edit.sections.details.fields.desc.help",
            },
            {
              id: "level",
              label: "views.edit.sections.details.fields.level.label",
              kind: "number",
              width: "half",
              help: "views.edit.sections.details.fields.level.help",
            },
            {
              id: "order",
              label: "views.edit.sections.details.fields.order.label",
              kind: "number",
              width: "half",
            },
          ],
        },
      ],
      submit: {
        id: "submit",
        label: "views.edit.submit.label",
        operation: updateRole,
        toast: "views.edit.submit.toast",
      },
    },
    matrix: {
      kind: "custom",
      title: "views.matrix.title",
      subtitle: "views.matrix.subtitle",
      path: "/people/roles/compare",
      back: "list",
      actions: [
        {
          id: "why-can-t-they",
          label: "views.matrix.actions.why-can-t-they.label",
          icon: "search",
          operation: explainPermission,
          to: "dialog:explain",
        },
        {
          id: "new-role",
          label: "views.matrix.actions.new-role.label",
          icon: "plus",
          primary: true,
          operation: createRole,
          to: "view:form",
        },
      ],
    },
    catalog: {
      kind: "custom",
      title: "views.catalog.title",
      subtitle: "views.catalog.subtitle",
      path: "/people/roles/permissions",
      back: "list",
      actions: [
        {
          id: "refresh",
          label: "views.catalog.actions.refresh.label",
          icon: "refresh",
          operation: listPermissions,
        },
      ],
    },
  },
  dialogs: {
    explain: {
      kind: "form",
      icon: "search",
      title: "dialogs.explain.title",
      fields: [
        {
          id: "who",
          label: "dialogs.explain.fields.who.label",
          kind: "select",
          width: "half",
          help: "dialogs.explain.fields.who.help",
        },
        {
          id: "perm",
          label: "dialogs.explain.fields.perm.label",
          kind: "text",
          ltr: true,
          width: "half",
        },
        {
          id: "org",
          label: "dialogs.explain.fields.org.label",
          kind: "select",
        },
      ],
      design: ["fields", "table", "callout"],
      confirm: {
        id: "confirm",
        label: "dialogs.explain.confirm.label",
        operation: explainPermission,
      },
      toast: "dialogs.explain.toast",
    },
    delete: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.delete.title",
      body: "dialogs.delete.body",
      confirm: {
        id: "confirm",
        label: "dialogs.delete.confirm.label",
        operation: deleteRole,
      },
      toast: "dialogs.delete.toast",
    },
    reassign: {
      kind: "form",
      tone: "danger",
      title: "dialogs.reassign.title",
      body: "dialogs.reassign.body",
      callout: {
        tone: "danger",
        body: "dialogs.reassign.callout.body",
      },
      fields: [
        {
          id: "to",
          label: "dialogs.reassign.fields.to.label",
          kind: "select",
          help: "dialogs.reassign.fields.to.help",
          options: [
            {
              id: "editor",
              label: "dialogs.reassign.fields.to.options.editor.label",
            },
            {
              id: "support",
              label: "dialogs.reassign.fields.to.options.support.label",
            },
            {
              id: "stock-trainee",
              label: "dialogs.reassign.fields.to.options.stock-trainee.label",
            },
          ],
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.reassign.confirm.label",
        operation: deleteRole,
      },
      toast: "dialogs.reassign.toast",
    },
  },
};
