/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  createServiceClient,
  getServiceClient,
  issueServiceClientKey,
  listServiceClients,
  revokeServiceClientKey,
  updateServiceClient,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "service-clients",
  nav: "system.service_clients",
  title: "title",
  operations: [
    createServiceClient,
    getServiceClient,
    issueServiceClientKey,
    listServiceClients,
    revokeServiceClientKey,
    updateServiceClient,
  ],
  views: {
    list: {
      kind: "list",
      title: "title",
      subtitle: "views.list.subtitle",
      path: "/system/service-clients",
      actions: [
        {
          id: "new-client",
          label: "views.list.actions.new-client.label",
          icon: "plus",
          primary: true,
          operation: createServiceClient,
          to: "view:form",
        },
      ],
      search: "views.list.search",
      filters: [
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
          id: "scopes",
          label: "views.list.columns.scopes.label",
          kind: "chips",
        },
        {
          id: "keys",
          label: "views.list.columns.keys.label",
          kind: "num",
        },
        {
          id: "rate",
          label: "views.list.columns.rate.label",
          kind: "num",
        },
        {
          id: "s",
          label: "views.list.columns.s.label",
          kind: "chip",
        },
      ],
      card: {
        title: "name",
        sub: "key",
        chips: ["s"],
        meta: ["scopes"],
        end: "keys",
      },
      rowActions: [
        {
          id: "open",
          label: "views.list.rowActions.open.label",
          icon: "eye",
          operation: getServiceClient,
          to: "view:detail",
        },
        {
          id: "issue-a-key",
          label: "views.list.rowActions.issue-a-key.label",
          icon: "key",
          operation: issueServiceClientKey,
          to: "dialog:issue",
        },
        {
          id: "disable",
          label: "views.list.rowActions.disable.label",
          icon: "lock",
          tone: "danger",
          operation: updateServiceClient,
          to: "dialog:disable",
        },
      ],
      open: "view:detail",
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
        icon: "key",
        action: {
          id: "new-client",
          label: "views.list.empty.action.label",
          icon: "plus",
          to: "view:form",
        },
      },
    },
    detail: {
      kind: "detail",
      title: "title",
      path: "/system/service-clients/[id]",
      back: "list",
      actions: [
        {
          id: "issue-a-key",
          label: "views.detail.actions.issue-a-key.label",
          icon: "key",
          operation: issueServiceClientKey,
          to: "dialog:issue",
        },
        {
          id: "edit",
          label: "views.detail.actions.edit.label",
          icon: "edit",
          primary: true,
          operation: updateServiceClient,
          to: "dialog:edit",
        },
      ],
      more: [
        {
          id: "disable-the-client",
          label: "views.detail.more.disable-the-client.label",
          icon: "lock",
          tone: "danger",
          operation: updateServiceClient,
          to: "dialog:disable",
        },
      ],
      callout: {
        id: "callout",
        type: "callout",
        title: "views.detail.callout.title",
        tone: "info",
        body: "views.detail.callout.body",
      },
      tabs: [
        {
          id: "keys",
          label: "views.detail.tabs.keys.label",
          main: [
            {
              id: "every-key-it-has-had",
              type: "table",
              title: "views.detail.tabs.keys.main.every-key-it-has-had.title",
              note: "views.detail.tabs.keys.main.every-key-it-has-had.note",
              actions: [
                {
                  id: "issue-a-key",
                  label:
                    "views.detail.tabs.keys.main.every-key-it-has-had.actions.issue-a-key.label",
                  icon: "plus",
                  operation: issueServiceClientKey,
                  to: "dialog:issue",
                },
              ],
              columns: [
                {
                  id: "p",
                  label: "views.detail.tabs.keys.main.every-key-it-has-had.columns.p.label",
                  kind: "code",
                },
                {
                  id: "l",
                  label: "views.detail.tabs.keys.main.every-key-it-has-had.columns.l.label",
                  kind: "text",
                },
                {
                  id: "s",
                  label: "views.detail.tabs.keys.main.every-key-it-has-had.columns.s.label",
                  kind: "chip",
                },
                {
                  id: "u",
                  label: "views.detail.tabs.keys.main.every-key-it-has-had.columns.u.label",
                  kind: "date",
                },
                {
                  id: "e",
                  label: "views.detail.tabs.keys.main.every-key-it-has-had.columns.e.label",
                  kind: "date",
                },
              ],
              rowActions: [
                {
                  id: "revoke",
                  label: "views.detail.tabs.keys.main.every-key-it-has-had.rowActions.revoke.label",
                  icon: "trash",
                  tone: "danger",
                  operation: revokeServiceClientKey,
                  to: "dialog:revoke",
                },
              ],
            },
          ],
          side: [
            {
              id: "access",
              type: "fields",
              title: "views.detail.tabs.keys.side.access.title",
              actions: [
                {
                  id: "edit",
                  label: "views.detail.tabs.keys.side.access.actions.edit.label",
                  icon: "edit",
                  operation: updateServiceClient,
                  to: "dialog:edit",
                },
              ],
              rows: [
                {
                  id: "public-reads-counted-as-this-client",
                  label:
                    "views.detail.tabs.keys.side.access.rows.public-reads-counted-as-this-client.label",
                  kind: "code",
                },
                {
                  id: "allowed-addresses",
                  label: "views.detail.tabs.keys.side.access.rows.allowed-addresses.label",
                  kind: "code",
                },
                {
                  id: "rate-per-minute",
                  label: "views.detail.tabs.keys.side.access.rows.rate-per-minute.label",
                  kind: "text",
                },
                {
                  id: "description",
                  label: "views.detail.tabs.keys.side.access.rows.description.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "callout",
              type: "callout",
              tone: "warning",
              body: "views.detail.tabs.keys.side.callout.body",
            },
          ],
        },
        {
          id: "history",
          label: "views.detail.tabs.history.label",
          main: [
            {
              id: "timeline",
              type: "timeline",
            },
          ],
        },
      ],
    },
    form: {
      kind: "form",
      title: "views.form.title",
      subtitle: "views.form.subtitle",
      path: "/system/service-clients/new",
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
            },
            {
              id: "key",
              label: "views.form.sections.identity.fields.key.label",
              kind: "slug",
              required: true,
              width: "half",
              help: "views.form.sections.identity.fields.key.help",
            },
            {
              id: "desc",
              label: "views.form.sections.identity.fields.desc.label",
              kind: "textarea",
              placeholder: "views.form.sections.identity.fields.desc.placeholder",
            },
          ],
        },
        {
          id: "access",
          title: "views.form.sections.access.title",
          fields: [
            {
              id: "scopes",
              label: "views.form.sections.access.fields.scopes.label",
              kind: "checks",
              help: "views.form.sections.access.fields.scopes.help",
              options: [
                {
                  id: "public-reads-counted-as-this-client-kernel-public-read",
                  label:
                    "views.form.sections.access.fields.scopes.options.public-reads-counted-as-this-client-kernel-public-read.label",
                },
              ],
            },
            {
              id: "ips",
              label: "views.form.sections.access.fields.ips.label",
              kind: "tags",
              help: "views.form.sections.access.fields.ips.help",
            },
            {
              id: "rate",
              label: "views.form.sections.access.fields.rate.label",
              kind: "number",
              width: "half",
              help: "views.form.sections.access.fields.rate.help",
            },
          ],
        },
      ],
      side: [
        {
          id: "after-creating",
          type: "callout",
          title: "views.form.side.after-creating.title",
          tone: "info",
          body: "views.form.side.after-creating.body",
        },
      ],
      submit: {
        id: "submit",
        label: "views.form.submit.label",
        operation: createServiceClient,
        toast: "views.form.submit.toast",
      },
    },
  },
  dialogs: {
    issue: {
      kind: "form",
      icon: "key",
      title: "dialogs.issue.title",
      callout: {
        tone: "info",
        body: "dialogs.issue.callout.body",
      },
      fields: [
        {
          id: "label",
          label: "dialogs.issue.fields.label.label",
          kind: "text",
          help: "dialogs.issue.fields.label.help",
        },
        {
          id: "exp",
          label: "dialogs.issue.fields.exp.label",
          kind: "datetime",
          placeholder: "dialogs.issue.fields.exp.placeholder",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.issue.confirm.label",
        operation: issueServiceClientKey,
        to: "dialog:key",
      },
      toast: "dialogs.issue.toast",
    },
    key: {
      kind: "form",
      icon: "key",
      title: "dialogs.key.title",
      body: "dialogs.key.body",
      design: ["code", "callout"],
      confirm: {
        id: "confirm",
        label: "dialogs.key.confirm.label",
      },
      toast: "dialogs.key.toast",
    },
    revoke: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.revoke.title",
      body: "dialogs.revoke.body",
      callout: {
        tone: "warning",
        body: "dialogs.revoke.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.revoke.confirm.label",
        operation: revokeServiceClientKey,
      },
      toast: "dialogs.revoke.toast",
    },
    edit: {
      kind: "form",
      icon: "edit",
      title: "dialogs.edit.title",
      body: "dialogs.edit.body",
      fields: [
        {
          id: "name",
          label: "dialogs.edit.fields.name.label",
          kind: "text",
        },
        {
          id: "scopes",
          label: "dialogs.edit.fields.scopes.label",
          kind: "checks",
          help: "dialogs.edit.fields.scopes.help",
          options: [
            {
              id: "public-reads-counted-as-this-client-kernel-public-read",
              label:
                "dialogs.edit.fields.scopes.options.public-reads-counted-as-this-client-kernel-public-read.label",
            },
            {
              id: "module-scope-its-module-is-off",
              label: "dialogs.edit.fields.scopes.options.module-scope-its-module-is-off.label",
            },
          ],
        },
        {
          id: "ips",
          label: "dialogs.edit.fields.ips.label",
          kind: "tags",
        },
        {
          id: "rate",
          label: "dialogs.edit.fields.rate.label",
          kind: "number",
          width: "half",
        },
        {
          id: "status",
          label: "dialogs.edit.fields.status.label",
          kind: "radio",
          options: [
            {
              id: "active",
              label: "dialogs.edit.fields.status.options.active.label",
            },
            {
              id: "disabled",
              label: "dialogs.edit.fields.status.options.disabled.label",
            },
          ],
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.edit.confirm.label",
        operation: updateServiceClient,
      },
      toast: "dialogs.edit.toast",
    },
    disable: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.disable.title",
      body: "dialogs.disable.body",
      confirm: {
        id: "confirm",
        label: "dialogs.disable.confirm.label",
        operation: updateServiceClient,
      },
      toast: "dialogs.disable.toast",
    },
  },
};
