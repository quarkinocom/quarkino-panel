/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  createUploadPolicy,
  deleteUploadPolicy,
  getUploadPolicy,
  listUploadPolicies,
  regenerateUploadPolicyRenditions,
  simulateUploadPolicy,
  updateUploadPolicy,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "upload-policies",
  nav: "system.upload_policies",
  title: "title",
  operations: [
    createUploadPolicy,
    deleteUploadPolicy,
    getUploadPolicy,
    listUploadPolicies,
    regenerateUploadPolicyRenditions,
    simulateUploadPolicy,
    updateUploadPolicy,
  ],
  views: {
    list: {
      kind: "list",
      title: "title",
      subtitle: "views.list.subtitle",
      path: "/system/upload-policies",
      actions: [
        {
          id: "new-policy",
          label: "views.list.actions.new-policy.label",
          icon: "plus",
          primary: true,
          operation: createUploadPolicy,
          to: "view:form",
        },
      ],
      columns: [
        {
          id: "n",
          label: "views.list.columns.n.label",
          kind: "title",
        },
        {
          id: "k",
          label: "views.list.columns.k.label",
          kind: "code",
        },
        {
          id: "kinds",
          label: "views.list.columns.kinds.label",
          kind: "chips",
        },
        {
          id: "max",
          label: "views.list.columns.max.label",
          kind: "text",
        },
        {
          id: "priv",
          label: "views.list.columns.priv.label",
          kind: "bool",
        },
        {
          id: "used",
          label: "views.list.columns.used.label",
          kind: "num",
        },
      ],
      card: {
        title: "n",
        sub: "k",
        chips: ["kinds"],
        meta: ["max"],
        end: "used",
      },
      rowActions: [
        {
          id: "open",
          label: "views.list.rowActions.open.label",
          icon: "eye",
          operation: getUploadPolicy,
          to: "view:detail",
        },
        {
          id: "try-a-file",
          label: "views.list.rowActions.try-a-file.label",
          icon: "play",
          operation: simulateUploadPolicy,
          to: "dialog:simulate",
        },
        {
          id: "delete",
          label: "views.list.rowActions.delete.label",
          icon: "trash",
          tone: "danger",
          operation: deleteUploadPolicy,
          to: "dialog:delete",
        },
      ],
      open: "view:detail",
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
        icon: "upload",
        action: {
          id: "new-policy",
          label: "views.list.empty.action.label",
          icon: "plus",
          to: "view:form",
        },
      },
    },
    detail: {
      kind: "detail",
      title: "title",
      path: "/system/upload-policies/[id]",
      back: "list",
      actions: [
        {
          id: "try-a-file",
          label: "views.detail.actions.try-a-file.label",
          icon: "play",
          operation: simulateUploadPolicy,
          to: "dialog:simulate",
        },
        {
          id: "edit",
          label: "views.detail.actions.edit.label",
          icon: "edit",
          primary: true,
          operation: updateUploadPolicy,
          to: "view:form",
        },
      ],
      more: [
        {
          id: "rebuild-renditions",
          label: "views.detail.more.rebuild-renditions.label",
          icon: "refresh",
          operation: regenerateUploadPolicyRenditions,
          to: "dialog:regenerate",
        },
        {
          id: "delete",
          label: "views.detail.more.delete.label",
          icon: "trash",
          tone: "danger",
          operation: deleteUploadPolicy,
          to: "dialog:delete",
        },
      ],
      tabs: [
        {
          id: "rules",
          label: "views.detail.tabs.rules.label",
          main: [
            {
              id: "acceptance",
              type: "fields",
              title: "views.detail.tabs.rules.main.acceptance.title",
              rows: [
                {
                  id: "kinds",
                  label: "views.detail.tabs.rules.main.acceptance.rows.kinds.label",
                  kind: "code",
                },
                {
                  id: "extensions",
                  label: "views.detail.tabs.rules.main.acceptance.rows.extensions.label",
                  kind: "code",
                },
                {
                  id: "mime-types",
                  label: "views.detail.tabs.rules.main.acceptance.rows.mime-types.label",
                  kind: "code",
                },
                {
                  id: "size",
                  label: "views.detail.tabs.rules.main.acceptance.rows.size.label",
                  kind: "text",
                },
                {
                  id: "files",
                  label: "views.detail.tabs.rules.main.acceptance.rows.files.label",
                  kind: "text",
                },
                {
                  id: "storage",
                  label: "views.detail.tabs.rules.main.acceptance.rows.storage.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "renditions",
              type: "table",
              title: "views.detail.tabs.rules.main.renditions.title",
              columns: [
                {
                  id: "n",
                  label: "views.detail.tabs.rules.main.renditions.columns.n.label",
                  kind: "code",
                },
                {
                  id: "s",
                  label: "views.detail.tabs.rules.main.renditions.columns.s.label",
                  kind: "text",
                },
              ],
            },
          ],
          side: [
            {
              id: "callout",
              type: "callout",
              tone: "info",
              body: "views.detail.tabs.rules.side.callout.body",
            },
          ],
        },
      ],
    },
    form: {
      kind: "form",
      title: "views.form.title",
      subtitle: "views.form.subtitle",
      path: "/system/upload-policies/new",
      back: "list",
      editPath: "/system/upload-policies/[id]/edit",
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
              kind: "text",
              required: true,
              ltr: true,
              width: "half",
              help: "views.form.sections.identity.fields.key.help",
            },
            {
              id: "desc",
              label: "views.form.sections.identity.fields.desc.label",
              kind: "textarea",
            },
          ],
        },
        {
          id: "what-is-accepted",
          title: "views.form.sections.what-is-accepted.title",
          fields: [
            {
              id: "kinds",
              label: "views.form.sections.what-is-accepted.fields.kinds.label",
              kind: "checks",
              options: [
                {
                  id: "image",
                  label: "views.form.sections.what-is-accepted.fields.kinds.options.image.label",
                },
                {
                  id: "video",
                  label: "views.form.sections.what-is-accepted.fields.kinds.options.video.label",
                },
                {
                  id: "raw",
                  label: "views.form.sections.what-is-accepted.fields.kinds.options.raw.label",
                },
                {
                  id: "svg",
                  label: "views.form.sections.what-is-accepted.fields.kinds.options.svg.label",
                },
              ],
            },
            {
              id: "ext",
              label: "views.form.sections.what-is-accepted.fields.ext.label",
              kind: "tags",
            },
            {
              id: "mime",
              label: "views.form.sections.what-is-accepted.fields.mime.label",
              kind: "tags",
            },
            {
              id: "size",
              label: "views.form.sections.what-is-accepted.fields.size.label",
              kind: "range",
              help: "views.form.sections.what-is-accepted.fields.size.help",
            },
            {
              id: "kmax",
              label: "views.form.sections.what-is-accepted.fields.kmax.label",
              kind: "keyvalue",
              help: "views.form.sections.what-is-accepted.fields.kmax.help",
            },
            {
              id: "files",
              label: "views.form.sections.what-is-accepted.fields.files.label",
              kind: "range",
            },
          ],
        },
        {
          id: "storage-and-renditions",
          title: "views.form.sections.storage-and-renditions.title",
          fields: [
            {
              id: "priv",
              label: "views.form.sections.storage-and-renditions.fields.priv.label",
              kind: "toggle",
              help: "views.form.sections.storage-and-renditions.fields.priv.help",
            },
            {
              id: "store",
              label: "views.form.sections.storage-and-renditions.fields.store.label",
              kind: "text",
              ltr: true,
              placeholder: "views.form.sections.storage-and-renditions.fields.store.placeholder",
            },
            {
              id: "renditions",
              label: "views.form.sections.storage-and-renditions.fields.renditions.label",
              kind: "repeater",
              help: "views.form.sections.storage-and-renditions.fields.renditions.help",
              columns: [
                {
                  id: "rendition",
                  label:
                    "views.form.sections.storage-and-renditions.fields.renditions.columns.rendition.label",
                },
                {
                  id: "width-px",
                  label:
                    "views.form.sections.storage-and-renditions.fields.renditions.columns.width-px.label",
                },
                {
                  id: "height-px",
                  label:
                    "views.form.sections.storage-and-renditions.fields.renditions.columns.height-px.label",
                },
                {
                  id: "video-second",
                  label:
                    "views.form.sections.storage-and-renditions.fields.renditions.columns.video-second.label",
                },
                {
                  id: "fit",
                  label:
                    "views.form.sections.storage-and-renditions.fields.renditions.columns.fit.label",
                },
                {
                  id: "format",
                  label:
                    "views.form.sections.storage-and-renditions.fields.renditions.columns.format.label",
                },
              ],
              add: "views.form.sections.storage-and-renditions.fields.renditions.add",
            },
          ],
        },
      ],
      side: [
        {
          id: "callout",
          type: "callout",
          tone: "warning",
          body: "views.form.side.callout.body",
        },
      ],
      submit: {
        id: "submit",
        label: "views.form.submit.label",
        operation: createUploadPolicy,
        toast: "views.form.submit.toast",
      },
    },
  },
  dialogs: {
    simulate: {
      kind: "form",
      icon: "play",
      title: "dialogs.simulate.title",
      body: "dialogs.simulate.body",
      fields: [
        {
          id: "name",
          label: "dialogs.simulate.fields.name.label",
          kind: "text",
          ltr: true,
        },
        {
          id: "mime",
          label: "dialogs.simulate.fields.mime.label",
          kind: "text",
          ltr: true,
          width: "half",
        },
        {
          id: "size",
          label: "dialogs.simulate.fields.size.label",
          kind: "number",
          width: "half",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.simulate.confirm.label",
        operation: simulateUploadPolicy,
      },
      toast: "dialogs.simulate.toast",
    },
    regenerate: {
      kind: "confirm",
      icon: "refresh",
      title: "dialogs.regenerate.title",
      body: "dialogs.regenerate.body",
      confirm: {
        id: "confirm",
        label: "dialogs.regenerate.confirm.label",
        operation: regenerateUploadPolicyRenditions,
      },
      toast: "dialogs.regenerate.toast",
    },
    delete: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.delete.title",
      body: "dialogs.delete.body",
      confirm: {
        id: "confirm",
        label: "dialogs.delete.confirm.label",
        operation: deleteUploadPolicy,
      },
      toast: "dialogs.delete.toast",
    },
  },
};
