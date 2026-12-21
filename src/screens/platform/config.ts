/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  confirmTimelineNode,
  createLabel,
  createRemark,
  deleteLabel,
  deleteRemark,
  getRecordHistory,
  getRemarkThread,
  getTimeline,
  listLabelOperators,
  listLabels,
  listRemarks,
  restoreHistoryValue,
  searchChangeHistory,
  setLabelOperators,
  updateRemark,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "platform",
  title: "title",
  operations: [
    confirmTimelineNode,
    createLabel,
    createRemark,
    deleteLabel,
    deleteRemark,
    getRecordHistory,
    getRemarkThread,
    getTimeline,
    listLabelOperators,
    listLabels,
    listRemarks,
    restoreHistoryValue,
    searchChangeHistory,
    setLabelOperators,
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
