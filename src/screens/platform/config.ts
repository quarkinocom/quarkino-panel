/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  applyLabelToRecord,
  confirmTimelineNode,
  createAutomationProvider,
  createLabel,
  createRemark,
  deleteAutomationProvider,
  deleteLabel,
  deleteRemark,
  getRecordHistory,
  getRemarkThread,
  getSuggestionQuality,
  getTimeline,
  listAutomationProviders,
  listFieldOptionSources,
  listLabelOperators,
  listLabels,
  listLabelsOnRecord,
  listRemarks,
  recordTimelineNode,
  removeLabelFromRecord,
  restoreHistoryValue,
  searchChangeHistory,
  setLabelOperators,
  updateAutomationProvider,
  updateLabel,
  updateRemark,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "platform",
  title: "title",
  operations: [
    applyLabelToRecord,
    confirmTimelineNode,
    createAutomationProvider,
    createLabel,
    createRemark,
    deleteAutomationProvider,
    deleteLabel,
    deleteRemark,
    getRecordHistory,
    getRemarkThread,
    getSuggestionQuality,
    getTimeline,
    listAutomationProviders,
    listFieldOptionSources,
    listLabelOperators,
    listLabels,
    listLabelsOnRecord,
    listRemarks,
    recordTimelineNode,
    removeLabelFromRecord,
    restoreHistoryValue,
    searchChangeHistory,
    setLabelOperators,
    updateAutomationProvider,
    updateLabel,
    updateRemark,
  ],
  views: {
    record: {
      kind: "custom",
      title: "views.record.title",
      subtitle: "views.record.subtitle",
      path: "/system/records/[targetType]/[targetId]",
    },
    labels: {
      kind: "list",
      title: "views.labels.title",
      path: "/system/labels",
      back: "record",
      actions: [
        {
          id: "new-label",
          label: "views.labels.actions.new-label.label",
          icon: "plus",
          primary: true,
          operation: createLabel,
          to: "dialog:newLabel",
        },
      ],
      search: "views.labels.search",
      columns: [
        {
          id: "name",
          label: "views.labels.columns.name.label",
          kind: "title",
        },
        {
          id: "key",
          label: "views.labels.columns.key.label",
          kind: "code",
        },
        {
          id: "on",
          label: "views.labels.columns.on.label",
          kind: "chips",
        },
      ],
      card: {
        title: "name",
        sub: "key",
        chips: ["on"],
      },
      rowActions: [
        {
          id: "rename-and-translate",
          label: "views.labels.rowActions.rename-and-translate.label",
          icon: "edit",
          operation: updateLabel,
          to: "dialog:renameLabel",
        },
        {
          id: "who-may-use-it",
          label: "views.labels.rowActions.who-may-use-it.label",
          icon: "users",
          operation: setLabelOperators,
          to: "dialog:operators",
        },
        {
          id: "delete-label",
          label: "views.labels.rowActions.delete-label.label",
          icon: "trash",
          tone: "danger",
          operation: deleteLabel,
          to: "dialog:deleteLabel",
        },
      ],
      empty: {
        title: "views.labels.empty.title",
        body: "views.labels.empty.body",
        action: {
          id: "create-the-first-label",
          label: "views.labels.empty.action.label",
          icon: "plus",
          operation: createLabel,
          to: "dialog:newLabel",
        },
      },
    },
    history: {
      kind: "custom",
      title: "views.history.title",
      subtitle: "views.history.subtitle",
      path: "/system/history",
      back: "record",
    },
    vendors: {
      kind: "blocks",
      title: "views.vendors.title",
      subtitle: "views.vendors.subtitle",
      path: "/system/assistant",
      back: "record",
      actions: [
        {
          id: "add-vendor",
          label: "views.vendors.actions.add-vendor.label",
          icon: "plus",
          primary: true,
          operation: createAutomationProvider,
          to: "dialog:vendorNew",
        },
      ],
      tabs: [
        {
          id: "vendors",
          label: "views.vendors.tabs.vendors.label",
          main: [
            {
              id: "what-the-assistant-needs",
              type: "list",
              title: "views.vendors.tabs.vendors.main.what-the-assistant-needs.title",
              items: [],
            },
            {
              id: "vendors",
              type: "table",
              title: "views.vendors.tabs.vendors.main.vendors.title",
              actions: [
                {
                  id: "reload",
                  label: "views.vendors.tabs.vendors.main.vendors.actions.reload.label",
                  icon: "refresh",
                  operation: listAutomationProviders,
                },
              ],
              columns: [
                {
                  id: "n",
                  label: "views.vendors.tabs.vendors.main.vendors.columns.n.label",
                  kind: "title",
                },
                {
                  id: "p",
                  label: "views.vendors.tabs.vendors.main.vendors.columns.p.label",
                  kind: "chip",
                },
                {
                  id: "c",
                  label: "views.vendors.tabs.vendors.main.vendors.columns.c.label",
                  kind: "text",
                },
                {
                  id: "on",
                  label: "views.vendors.tabs.vendors.main.vendors.columns.on.label",
                  kind: "toggle",
                },
              ],
              card: {
                title: "n",
                chips: ["p"],
                meta: ["c"],
              },
              rowActions: [
                {
                  id: "edit",
                  label: "views.vendors.tabs.vendors.main.vendors.rowActions.edit.label",
                  icon: "edit",
                  operation: updateAutomationProvider,
                  to: "dialog:vendorEdit",
                },
                {
                  id: "remove",
                  label: "views.vendors.tabs.vendors.main.vendors.rowActions.remove.label",
                  icon: "trash",
                  tone: "danger",
                  operation: deleteAutomationProvider,
                  to: "dialog:vendorDelete",
                },
                {
                  id: "switch-on",
                  label: "views.vendors.tabs.vendors.main.vendors.rowActions.switch-on.label",
                  icon: "play",
                  operation: updateAutomationProvider,
                  toast: "views.vendors.tabs.vendors.main.vendors.rowActions.switch-on.toast",
                },
                {
                  id: "switch-off",
                  label: "views.vendors.tabs.vendors.main.vendors.rowActions.switch-off.label",
                  icon: "pause",
                  operation: updateAutomationProvider,
                  toast: "views.vendors.tabs.vendors.main.vendors.rowActions.switch-off.toast",
                },
              ],
            },
            {
              id: "callout",
              type: "callout",
              tone: "info",
              body: "views.vendors.tabs.vendors.main.callout.body",
            },
          ],
        },
        {
          id: "suggestion-quality",
          label: "views.vendors.tabs.suggestion-quality.label",
          main: [
            {
              id: "how-much-of-each-action-was-kept",
              type: "table",
              title:
                "views.vendors.tabs.suggestion-quality.main.how-much-of-each-action-was-kept.title",
              columns: [
                {
                  id: "a",
                  label:
                    "views.vendors.tabs.suggestion-quality.main.how-much-of-each-action-was-kept.columns.a.label",
                  kind: "title",
                },
                {
                  id: "c",
                  label:
                    "views.vendors.tabs.suggestion-quality.main.how-much-of-each-action-was-kept.columns.c.label",
                  kind: "num",
                },
                {
                  id: "k",
                  label:
                    "views.vendors.tabs.suggestion-quality.main.how-much-of-each-action-was-kept.columns.k.label",
                  kind: "num",
                },
                {
                  id: "e",
                  label:
                    "views.vendors.tabs.suggestion-quality.main.how-much-of-each-action-was-kept.columns.e.label",
                  kind: "num",
                },
                {
                  id: "d",
                  label:
                    "views.vendors.tabs.suggestion-quality.main.how-much-of-each-action-was-kept.columns.d.label",
                  kind: "num",
                },
                {
                  id: "i",
                  label:
                    "views.vendors.tabs.suggestion-quality.main.how-much-of-each-action-was-kept.columns.i.label",
                  kind: "num",
                },
                {
                  id: "m",
                  label:
                    "views.vendors.tabs.suggestion-quality.main.how-much-of-each-action-was-kept.columns.m.label",
                  kind: "text",
                },
              ],
              card: {
                title: "a",
                meta: ["k", "e", "d", "i", "m"],
                end: "c",
              },
            },
            {
              id: "callout",
              type: "callout",
              tone: "info",
              body: "views.vendors.tabs.suggestion-quality.main.callout.body",
            },
          ],
        },
      ],
    },
  },
  dialogs: {
    remark: {
      kind: "form",
      icon: "message",
      title: "dialogs.remark.title",
      body: "dialogs.remark.body",
      fields: [
        {
          id: "body",
          label: "dialogs.remark.fields.body.label",
          kind: "textarea",
          required: true,
        },
        {
          id: "pin",
          label: "dialogs.remark.fields.pin.label",
          kind: "toggle",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.remark.confirm.label",
        operation: createRemark,
      },
      toast: "dialogs.remark.toast",
    },
    editRemark: {
      kind: "form",
      icon: "edit",
      title: "dialogs.editRemark.title",
      body: "dialogs.editRemark.body",
      fields: [
        {
          id: "body",
          label: "dialogs.editRemark.fields.body.label",
          kind: "textarea",
        },
        {
          id: "pin",
          label: "dialogs.editRemark.fields.pin.label",
          kind: "toggle",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.editRemark.confirm.label",
        operation: updateRemark,
      },
      toast: "dialogs.editRemark.toast",
    },
    deleteRemark: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.deleteRemark.title",
      body: "dialogs.deleteRemark.body",
      confirm: {
        id: "confirm",
        label: "dialogs.deleteRemark.confirm.label",
        operation: deleteRemark,
      },
      toast: "dialogs.deleteRemark.toast",
    },
    thread: {
      kind: "form",
      title: "dialogs.thread.title",
      design: ["timeline", "form"],
      confirm: {
        id: "confirm",
        label: "dialogs.thread.confirm.label",
      },
    },
    recordNode: {
      kind: "form",
      icon: "plus",
      title: "dialogs.recordNode.title",
      body: "dialogs.recordNode.body",
      fields: [
        {
          id: "kind",
          label: "dialogs.recordNode.fields.kind.label",
          kind: "radio",
          help: "dialogs.recordNode.fields.kind.help",
          options: [
            {
              id: "packed",
              label: "dialogs.recordNode.fields.kind.options.packed.label",
            },
            {
              id: "handed-to-the-courier",
              label: "dialogs.recordNode.fields.kind.options.handed-to-the-courier.label",
            },
            {
              id: "note-recorded",
              label: "dialogs.recordNode.fields.kind.options.note-recorded.label",
            },
          ],
        },
        {
          id: "note",
          label: "dialogs.recordNode.fields.note.label",
          kind: "textarea",
          help: "dialogs.recordNode.fields.note.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.recordNode.confirm.label",
        operation: recordTimelineNode,
      },
      toast: "dialogs.recordNode.toast",
    },
    renameLabel: {
      kind: "form",
      icon: "edit",
      title: "dialogs.renameLabel.title",
      body: "dialogs.renameLabel.body",
      fields: [
        {
          id: "name",
          label: "dialogs.renameLabel.fields.name.label",
          kind: "text",
          required: true,
        },
        {
          id: "translations",
          label: "dialogs.renameLabel.fields.translations.label",
          kind: "translations",
          help: "dialogs.renameLabel.fields.translations.help",
        },
        {
          id: "key",
          label: "dialogs.renameLabel.fields.key.label",
          kind: "readonly",
          help: "dialogs.renameLabel.fields.key.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.renameLabel.confirm.label",
        operation: updateLabel,
      },
      toast: "dialogs.renameLabel.toast",
    },
    vendorNew: {
      kind: "form",
      icon: "sparkles",
      title: "dialogs.vendorNew.title",
      fields: [
        {
          id: "purpose",
          label: "dialogs.vendorNew.fields.purpose.label",
          kind: "radio",
          options: [
            {
              id: "translation",
              label: "dialogs.vendorNew.fields.purpose.options.translation.label",
            },
            {
              id: "assist",
              label: "dialogs.vendorNew.fields.purpose.options.assist.label",
            },
            {
              id: "vision",
              label: "dialogs.vendorNew.fields.purpose.options.vision.label",
            },
          ],
        },
        {
          id: "name",
          label: "dialogs.vendorNew.fields.name.label",
          kind: "text",
          required: true,
          width: "half",
        },
        {
          id: "key",
          label: "dialogs.vendorNew.fields.key.label",
          kind: "text",
          required: true,
          ltr: true,
          width: "half",
        },
        {
          id: "providerKey",
          label: "dialogs.vendorNew.fields.providerKey.label",
          kind: "select",
          required: true,
          options: [
            {
              id: "http-json",
              label: "dialogs.vendorNew.fields.providerKey.options.http-json.label",
            },
          ],
        },
        {
          id: "endpoint",
          label: "dialogs.vendorNew.fields.endpoint.label",
          kind: "text",
          required: true,
          ltr: true,
          help: "dialogs.vendorNew.fields.endpoint.help",
        },
        {
          id: "apiKey",
          label: "dialogs.vendorNew.fields.apiKey.label",
          kind: "password",
          help: "dialogs.vendorNew.fields.apiKey.help",
        },
        {
          id: "model",
          label: "dialogs.vendorNew.fields.model.label",
          kind: "text",
          ltr: true,
          width: "half",
        },
        {
          id: "timeoutMs",
          label: "dialogs.vendorNew.fields.timeoutMs.label",
          kind: "number",
          width: "half",
        },
        {
          id: "pricePerMillionMinor",
          label: "dialogs.vendorNew.fields.pricePerMillionMinor.label",
          kind: "number",
          width: "half",
          help: "dialogs.vendorNew.fields.pricePerMillionMinor.help",
        },
        {
          id: "position",
          label: "dialogs.vendorNew.fields.position.label",
          kind: "number",
          width: "half",
          help: "dialogs.vendorNew.fields.position.help",
        },
        {
          id: "enabled",
          label: "dialogs.vendorNew.fields.enabled.label",
          kind: "toggle",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.vendorNew.confirm.label",
        operation: createAutomationProvider,
      },
      toast: "dialogs.vendorNew.toast",
    },
    vendorEdit: {
      kind: "form",
      icon: "edit",
      title: "dialogs.vendorEdit.title",
      fields: [
        {
          id: "name",
          label: "dialogs.vendorEdit.fields.name.label",
          kind: "text",
          required: true,
        },
        {
          id: "endpoint",
          label: "dialogs.vendorEdit.fields.endpoint.label",
          kind: "text",
          required: true,
          ltr: true,
          help: "dialogs.vendorEdit.fields.endpoint.help",
        },
        {
          id: "model",
          label: "dialogs.vendorEdit.fields.model.label",
          kind: "text",
          ltr: true,
        },
        {
          id: "apiKey",
          label: "dialogs.vendorEdit.fields.apiKey.label",
          kind: "password",
          placeholder: "dialogs.vendorEdit.fields.apiKey.placeholder",
        },
        {
          id: "enabled",
          label: "dialogs.vendorEdit.fields.enabled.label",
          kind: "toggle",
          help: "dialogs.vendorEdit.fields.enabled.help",
        },
        {
          id: "timeoutMs",
          label: "dialogs.vendorEdit.fields.timeoutMs.label",
          kind: "number",
        },
        {
          id: "pricePerMillionMinor",
          label: "dialogs.vendorEdit.fields.pricePerMillionMinor.label",
          kind: "number",
          help: "dialogs.vendorEdit.fields.pricePerMillionMinor.help",
        },
        {
          id: "position",
          label: "dialogs.vendorEdit.fields.position.label",
          kind: "number",
          help: "dialogs.vendorEdit.fields.position.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.vendorEdit.confirm.label",
        operation: updateAutomationProvider,
      },
      toast: "dialogs.vendorEdit.toast",
    },
    vendorDelete: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.vendorDelete.title",
      body: "dialogs.vendorDelete.body",
      confirm: {
        id: "confirm",
        label: "dialogs.vendorDelete.confirm.label",
        operation: deleteAutomationProvider,
      },
      toast: "dialogs.vendorDelete.toast",
    },
    confirmNode: {
      kind: "confirm",
      icon: "check",
      title: "dialogs.confirmNode.title",
      body: "dialogs.confirmNode.body",
      confirm: {
        id: "confirm",
        label: "dialogs.confirmNode.confirm.label",
        operation: confirmTimelineNode,
      },
      toast: "dialogs.confirmNode.toast",
    },
    applyLabel: {
      kind: "form",
      icon: "tags",
      title: "dialogs.applyLabel.title",
      fields: [
        {
          id: "label",
          label: "dialogs.applyLabel.fields.label.label",
          kind: "select",
          help: "dialogs.applyLabel.fields.label.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.applyLabel.confirm.label",
        operation: applyLabelToRecord,
      },
      toast: "dialogs.applyLabel.toast",
    },
    newLabel: {
      kind: "form",
      icon: "tags",
      title: "dialogs.newLabel.title",
      fields: [
        {
          id: "name",
          label: "dialogs.newLabel.fields.name.label",
          kind: "text",
          required: true,
        },
        {
          id: "key",
          label: "dialogs.newLabel.fields.key.label",
          kind: "text",
          ltr: true,
          help: "dialogs.newLabel.fields.key.help",
        },
        {
          id: "color",
          label: "dialogs.newLabel.fields.color.label",
          kind: "color",
        },
        {
          id: "on",
          label: "dialogs.newLabel.fields.on.label",
          kind: "multiselect",
          options: [
            {
              id: "order",
              label: "dialogs.newLabel.fields.on.options.order.label",
            },
            {
              id: "user",
              label: "dialogs.newLabel.fields.on.options.user.label",
            },
            {
              id: "entry",
              label: "dialogs.newLabel.fields.on.options.entry.label",
            },
            {
              id: "case",
              label: "dialogs.newLabel.fields.on.options.case.label",
            },
          ],
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.newLabel.confirm.label",
        operation: createLabel,
      },
      toast: "dialogs.newLabel.toast",
    },
    operators: {
      kind: "form",
      icon: "users",
      title: "dialogs.operators.title",
      body: "dialogs.operators.body",
      fields: [
        {
          id: "ops",
          label: "dialogs.operators.fields.ops.label",
          kind: "multiselect",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.operators.confirm.label",
        operation: setLabelOperators,
      },
      toast: "dialogs.operators.toast",
    },
    deleteLabel: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.deleteLabel.title",
      body: "dialogs.deleteLabel.body",
      typed: true,
      confirm: {
        id: "confirm",
        label: "dialogs.deleteLabel.confirm.label",
        operation: deleteLabel,
      },
      toast: "dialogs.deleteLabel.toast",
    },
    restore: {
      kind: "confirm",
      icon: "undo",
      title: "dialogs.restore.title",
      body: "dialogs.restore.body",
      confirm: {
        id: "confirm",
        label: "dialogs.restore.confirm.label",
        operation: restoreHistoryValue,
      },
      toast: "dialogs.restore.toast",
    },
  },
};
