/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  createTermsDocument,
  createTermsDocumentVersion,
  getSetting,
  getTermsDocument,
  listAuditLogs,
  listTermsDocuments,
  publishTermsDocumentVersion,
  updateTermsDocument,
  updateTermsDocumentVersion,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "documents",
  nav: "system.documents",
  title: "title",
  operations: [
    createTermsDocument,
    createTermsDocumentVersion,
    getSetting,
    getTermsDocument,
    listAuditLogs,
    listTermsDocuments,
    publishTermsDocumentVersion,
    updateTermsDocument,
    updateTermsDocumentVersion,
  ],
  views: {
    list: {
      kind: "list",
      title: "views.list.title",
      subtitle: "views.list.subtitle",
      path: "/system/documents",
      actions: [
        {
          id: "new-document",
          label: "views.list.actions.new-document.label",
          icon: "plus",
          primary: true,
          operation: createTermsDocument,
          to: "dialog:create",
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
          id: "title",
          label: "views.list.columns.title.label",
          kind: "title",
        },
        {
          id: "cur",
          label: "views.list.columns.cur.label",
          kind: "chip",
        },
        {
          id: "n",
          label: "views.list.columns.n.label",
          kind: "num",
        },
        {
          id: "req",
          label: "views.list.columns.req.label",
          kind: "chips",
        },
        {
          id: "upd",
          label: "views.list.columns.upd.label",
          kind: "date",
        },
      ],
      card: {
        title: "title",
        chips: ["cur"],
        meta: ["upd"],
        end: "n",
      },
      rowActions: [
        {
          id: "open",
          label: "views.list.rowActions.open.label",
          icon: "eye",
          operation: getTermsDocument,
          to: "view:detail",
        },
        {
          id: "new-version",
          label: "views.list.rowActions.new-version.label",
          icon: "plus",
          operation: createTermsDocumentVersion,
          to: "view:newVersion",
        },
        {
          id: "title-and-requirement",
          label: "views.list.rowActions.title-and-requirement.label",
          icon: "settings",
          operation: updateTermsDocument,
          to: "dialog:settings",
        },
      ],
      open: "view:detail",
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
        icon: "fileCheck",
        action: {
          id: "new-document",
          label: "views.list.empty.action.label",
          icon: "plus",
          to: "dialog:create",
        },
      },
    },
    detail: {
      kind: "detail",
      title: "title",
      path: "/system/documents/[key]",
      back: "list",
      actions: [
        {
          id: "title-and-requirement",
          label: "views.detail.actions.title-and-requirement.label",
          icon: "settings",
          operation: updateTermsDocument,
          to: "dialog:settings",
        },
        {
          id: "continue-the-draft",
          label: "views.detail.actions.continue-the-draft.label",
          icon: "edit",
          primary: true,
          operation: updateTermsDocumentVersion,
          to: "view:version",
        },
        {
          id: "new-version",
          label: "views.detail.actions.new-version.label",
          icon: "plus",
          primary: true,
          operation: createTermsDocumentVersion,
          to: "view:newVersion",
        },
      ],
      more: [
        {
          id: "another-version",
          label: "views.detail.more.another-version.label",
          icon: "plus",
          operation: createTermsDocumentVersion,
          to: "view:newVersion",
        },
        {
          id: "stop-asking-on-the-account-page",
          label: "views.detail.more.stop-asking-on-the-account-page.label",
          icon: "toggle",
          operation: updateTermsDocument,
          to: "dialog:notRequired",
        },
      ],
      callout: {
        id: "callout",
        type: "callout",
        title: "views.detail.callout.title",
        tone: "warning",
        body: "views.detail.callout.body",
      },
      tabs: [
        {
          id: "versions",
          label: "views.detail.tabs.versions.label",
          main: [
            {
              id: "versions-newest-first",
              type: "table",
              title: "views.detail.tabs.versions.main.versions-newest-first.title",
              columns: [
                {
                  id: "v",
                  label: "views.detail.tabs.versions.main.versions-newest-first.columns.v.label",
                  kind: "title",
                },
                {
                  id: "s",
                  label: "views.detail.tabs.versions.main.versions-newest-first.columns.s.label",
                  kind: "chip",
                },
                {
                  id: "eff",
                  label: "views.detail.tabs.versions.main.versions-newest-first.columns.eff.label",
                  kind: "date",
                },
                {
                  id: "pub",
                  label: "views.detail.tabs.versions.main.versions-newest-first.columns.pub.label",
                  kind: "date",
                },
                {
                  id: "loc",
                  label: "views.detail.tabs.versions.main.versions-newest-first.columns.loc.label",
                  kind: "code",
                },
              ],
              rowActions: [
                {
                  id: "read-the-text",
                  label:
                    "views.detail.tabs.versions.main.versions-newest-first.rowActions.read-the-text.label",
                  icon: "eye",
                  operation: getTermsDocument,
                  to: "dialog:text",
                },
                {
                  id: "edit-the-draft",
                  label:
                    "views.detail.tabs.versions.main.versions-newest-first.rowActions.edit-the-draft.label",
                  icon: "edit",
                  operation: updateTermsDocumentVersion,
                  to: "view:version",
                },
                {
                  id: "publish",
                  label:
                    "views.detail.tabs.versions.main.versions-newest-first.rowActions.publish.label",
                  icon: "send",
                  operation: publishTermsDocumentVersion,
                  to: "dialog:publish",
                },
              ],
            },
            {
              id: "callout",
              type: "callout",
              tone: "info",
              body: "views.detail.tabs.versions.main.callout.body",
            },
          ],
          side: [
            {
              id: "document",
              type: "fields",
              title: "views.detail.tabs.versions.side.document.title",
              note: "views.detail.tabs.versions.side.document.note",
              actions: [
                {
                  id: "edit",
                  label: "views.detail.tabs.versions.side.document.actions.edit.label",
                  icon: "edit",
                  operation: updateTermsDocument,
                  to: "dialog:settings",
                },
              ],
              rows: [
                {
                  id: "key",
                  label: "views.detail.tabs.versions.side.document.rows.key.label",
                  kind: "code",
                },
                {
                  id: "title",
                  label: "views.detail.tabs.versions.side.document.rows.title.label",
                  kind: "text",
                },
                {
                  id: "asked-on-the-account-page",
                  label:
                    "views.detail.tabs.versions.side.document.rows.asked-on-the-account-page.label",
                  kind: "bool",
                },
                {
                  id: "when-creating-an-account",
                  label:
                    "views.detail.tabs.versions.side.document.rows.when-creating-an-account.label",
                  kind: "bool",
                },
                {
                  id: "in-force",
                  label: "views.detail.tabs.versions.side.document.rows.in-force.label",
                  kind: "text",
                },
                {
                  id: "at-checkout",
                  label: "views.detail.tabs.versions.side.document.rows.at-checkout.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "taking-effect",
              type: "list",
              title: "views.detail.tabs.versions.side.taking-effect.title",
              items: [
                {
                  id: "draft",
                  label: "views.detail.tabs.versions.side.taking-effect.items.draft.label",
                  description:
                    "views.detail.tabs.versions.side.taking-effect.items.draft.description",
                  icon: "edit",
                },
                {
                  id: "scheduled",
                  label: "views.detail.tabs.versions.side.taking-effect.items.scheduled.label",
                  description:
                    "views.detail.tabs.versions.side.taking-effect.items.scheduled.description",
                  icon: "clock",
                },
                {
                  id: "in-force",
                  label: "views.detail.tabs.versions.side.taking-effect.items.in-force.label",
                  description:
                    "views.detail.tabs.versions.side.taking-effect.items.in-force.description",
                  icon: "check",
                },
              ],
            },
          ],
        },
        {
          id: "text-in-force",
          label: "views.detail.tabs.text-in-force.label",
          main: [
            {
              id: "text",
              type: "fields",
              title: "views.detail.tabs.text-in-force.main.text.title",
              rows: [
                {
                  id: "persian",
                  label: "views.detail.tabs.text-in-force.main.text.rows.persian.label",
                  kind: "text",
                },
                {
                  id: "english",
                  label: "views.detail.tabs.text-in-force.main.text.rows.english.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "callout",
              type: "callout",
              tone: "info",
              body: "views.detail.tabs.text-in-force.main.callout.body",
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
    newVersion: {
      kind: "form",
      title: "views.newVersion.title",
      subtitle: "views.newVersion.subtitle",
      path: "/system/documents/[key]/versions/new",
      back: "detail",
      sections: [
        {
          id: "text",
          title: "views.newVersion.sections.text.title",
          description: "views.newVersion.sections.text.description",
          fields: [
            {
              id: "bodies",
              label: "views.newVersion.sections.text.fields.bodies.label",
              kind: "translations",
              required: true,
              help: "views.newVersion.sections.text.fields.bodies.help",
            },
          ],
        },
        {
          id: "taking-effect",
          title: "views.newVersion.sections.taking-effect.title",
          fields: [
            {
              id: "effectiveAt",
              label: "views.newVersion.sections.taking-effect.fields.effectiveAt.label",
              kind: "datetime",
              help: "views.newVersion.sections.taking-effect.fields.effectiveAt.help",
            },
          ],
        },
      ],
      side: [
        {
          id: "a-draft-cannot-be-deleted",
          type: "callout",
          title: "views.newVersion.side.a-draft-cannot-be-deleted.title",
          tone: "info",
          body: "views.newVersion.side.a-draft-cannot-be-deleted.body",
        },
        {
          id: "callout",
          type: "callout",
          tone: "warning",
          body: "views.newVersion.side.callout.body",
        },
      ],
      submit: {
        id: "submit",
        label: "views.newVersion.submit.label",
        operation: createTermsDocumentVersion,
        toast: "views.newVersion.submit.toast",
      },
    },
    version: {
      kind: "form",
      title: "views.version.title",
      subtitle: "views.version.subtitle",
      path: "/system/documents/[key]/versions/[version]",
      back: "detail",
      sections: [
        {
          id: "text",
          title: "views.version.sections.text.title",
          description: "views.version.sections.text.description",
          fields: [
            {
              id: "bodies",
              label: "views.version.sections.text.fields.bodies.label",
              kind: "translations",
              required: true,
            },
          ],
        },
        {
          id: "taking-effect",
          title: "views.version.sections.taking-effect.title",
          fields: [
            {
              id: "effectiveAt",
              label: "views.version.sections.taking-effect.fields.effectiveAt.label",
              kind: "datetime",
              help: "views.version.sections.taking-effect.fields.effectiveAt.help",
            },
          ],
        },
      ],
      side: [
        {
          id: "callout",
          type: "callout",
          tone: "warning",
          body: "views.version.side.callout.body",
        },
      ],
      submit: {
        id: "submit",
        label: "views.version.submit.label",
        operation: updateTermsDocumentVersion,
        toast: "views.version.submit.toast",
      },
    },
  },
  dialogs: {
    create: {
      kind: "form",
      icon: "fileCheck",
      title: "dialogs.create.title",
      body: "dialogs.create.body",
      fields: [
        {
          id: "key",
          label: "dialogs.create.fields.key.label",
          kind: "text",
          required: true,
          ltr: true,
          help: "dialogs.create.fields.key.help",
        },
        {
          id: "title",
          label: "dialogs.create.fields.title.label",
          kind: "text",
          required: true,
          help: "dialogs.create.fields.title.help",
        },
        {
          id: "isRequired",
          label: "dialogs.create.fields.isRequired.label",
          kind: "toggle",
          help: "dialogs.create.fields.isRequired.help",
        },
        {
          id: "requiredAtRegistration",
          label: "dialogs.create.fields.requiredAtRegistration.label",
          kind: "toggle",
          help: "dialogs.create.fields.requiredAtRegistration.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.create.confirm.label",
        operation: createTermsDocument,
      },
      toast: "dialogs.create.toast",
    },
    settings: {
      kind: "form",
      icon: "settings",
      title: "dialogs.settings.title",
      body: "dialogs.settings.body",
      fields: [
        {
          id: "title",
          label: "dialogs.settings.fields.title.label",
          kind: "text",
          required: true,
          help: "dialogs.settings.fields.title.help",
        },
        {
          id: "isRequired",
          label: "dialogs.settings.fields.isRequired.label",
          kind: "toggle",
          help: "dialogs.settings.fields.isRequired.help",
        },
        {
          id: "requiredAtRegistration",
          label: "dialogs.settings.fields.requiredAtRegistration.label",
          kind: "toggle",
          help: "dialogs.settings.fields.requiredAtRegistration.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.settings.confirm.label",
        operation: updateTermsDocument,
      },
      toast: "dialogs.settings.toast",
    },
    notRequired: {
      kind: "confirm",
      title: "dialogs.notRequired.title",
      body: "dialogs.notRequired.body",
      confirm: {
        id: "confirm",
        label: "dialogs.notRequired.confirm.label",
        operation: updateTermsDocument,
      },
      toast: "dialogs.notRequired.toast",
    },
    publish: {
      kind: "confirm",
      tone: "danger",
      icon: "send",
      title: "dialogs.publish.title",
      body: "dialogs.publish.body",
      callout: {
        tone: "warning",
        body: "dialogs.publish.callout.body",
      },
      typed: true,
      confirm: {
        id: "confirm",
        label: "dialogs.publish.confirm.label",
        operation: publishTermsDocumentVersion,
      },
      toast: "dialogs.publish.toast",
    },
    publishNever: {
      kind: "confirm",
      icon: "alert",
      title: "dialogs.publishNever.title",
      callout: {
        tone: "danger",
        body: "dialogs.publishNever.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.publishNever.confirm.label",
        operation: updateTermsDocumentVersion,
        to: "view:version",
      },
    },
    publishChanged: {
      kind: "confirm",
      icon: "alert",
      title: "dialogs.publishChanged.title",
      callout: {
        tone: "warning",
        body: "dialogs.publishChanged.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.publishChanged.confirm.label",
        operation: getTermsDocument,
        to: "view:version",
      },
    },
    text: {
      kind: "form",
      title: "dialogs.text.title",
      design: ["fields", "fields", "callout"],
      confirm: {
        id: "confirm",
        label: "dialogs.text.confirm.label",
      },
    },
  },
};
