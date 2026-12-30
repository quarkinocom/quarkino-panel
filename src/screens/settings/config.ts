/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  createSetting,
  deleteSetting,
  deleteSettingOverride,
  getSetting,
  listAutomationProviders,
  listSettings,
  updateSetting,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "settings",
  nav: "system.settings",
  title: "title",
  operations: [
    createSetting,
    deleteSetting,
    deleteSettingOverride,
    getSetting,
    listAutomationProviders,
    listSettings,
    updateSetting,
  ],
  views: {
    page: {
      kind: "custom",
      title: "views.page.title",
      subtitle: "views.page.subtitle",
      path: "/system/settings",
      actions: [
        {
          id: "assistant-s-model-vendors",
          label: "views.page.actions.assistant-s-model-vendors.label",
          icon: "sparkles",
          operation: listAutomationProviders,
        },
        {
          id: "all-keys",
          label: "views.page.actions.all-keys.label",
          icon: "list",
          operation: listSettings,
          to: "view:keys",
        },
        {
          id: "define-a-setting",
          label: "views.page.actions.define-a-setting.label",
          icon: "plus",
          operation: createSetting,
          to: "dialog:define",
        },
      ],
      submit: {
        id: "submit",
        label: "views.page.submit.label",
        operation: updateSetting,
        toast: "views.page.submit.toast",
      },
    },
    keys: {
      kind: "list",
      title: "views.keys.title",
      subtitle: "views.keys.subtitle",
      path: "/system/settings/keys",
      back: "page",
      actions: [
        {
          id: "define-a-setting",
          label: "views.keys.actions.define-a-setting.label",
          icon: "plus",
          primary: true,
          operation: createSetting,
          to: "dialog:define",
        },
      ],
      search: "views.keys.search",
      filters: [
        {
          id: "group",
          label: "views.keys.filters.group.label",
        },
      ],
      columns: [
        {
          id: "key",
          label: "views.keys.columns.key.label",
          kind: "code",
        },
        {
          id: "label",
          label: "views.keys.columns.label.label",
          kind: "text",
        },
        {
          id: "type",
          label: "views.keys.columns.type.label",
          kind: "chip",
        },
        {
          id: "val",
          label: "views.keys.columns.val.label",
          kind: "text",
        },
        {
          id: "pub",
          label: "views.keys.columns.pub.label",
          kind: "bool",
        },
        {
          id: "ov",
          label: "views.keys.columns.ov.label",
          kind: "chip",
        },
      ],
      card: {
        title: "key",
        sub: "label",
        chips: ["type"],
        meta: ["val"],
        end: "ov",
      },
      rowActions: [
        {
          id: "details-and-properties",
          label: "views.keys.rowActions.details-and-properties.label",
          icon: "eye",
          operation: getSetting,
          to: "dialog:setting",
        },
        {
          id: "back-to-the-instance-value",
          label: "views.keys.rowActions.back-to-the-instance-value.label",
          icon: "undo",
          operation: deleteSettingOverride,
          to: "dialog:override",
        },
        {
          id: "delete",
          label: "views.keys.rowActions.delete.label",
          icon: "trash",
          tone: "danger",
          operation: deleteSetting,
          to: "dialog:delete",
        },
      ],
      open: "dialog:setting",
      empty: {
        title: "views.keys.empty.title",
        body: "views.keys.empty.body",
      },
    },
  },
  dialogs: {
    setting: {
      kind: "form",
      title: "dialogs.setting.title",
      fields: [
        {
          id: "label",
          label: "dialogs.setting.fields.label.label",
          kind: "text",
          help: "dialogs.setting.fields.label.help",
        },
        {
          id: "group",
          label: "dialogs.setting.fields.group.label",
          kind: "readonly",
          help: "dialogs.setting.fields.group.help",
        },
        {
          id: "order",
          label: "dialogs.setting.fields.order.label",
          kind: "number",
          width: "half",
        },
        {
          id: "public",
          label: "dialogs.setting.fields.public.label",
          kind: "toggle",
          help: "dialogs.setting.fields.public.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.setting.confirm.label",
        operation: updateSetting,
      },
      toast: "dialogs.setting.toast",
    },
    define: {
      kind: "form",
      icon: "plus",
      title: "dialogs.define.title",
      fields: [
        {
          id: "key",
          label: "dialogs.define.fields.key.label",
          kind: "text",
          required: true,
          ltr: true,
          help: "dialogs.define.fields.key.help",
        },
        {
          id: "label",
          label: "dialogs.define.fields.label.label",
          kind: "text",
          required: true,
        },
        {
          id: "group",
          label: "dialogs.define.fields.group.label",
          kind: "text",
          required: true,
          ltr: true,
          width: "half",
        },
        {
          id: "type",
          label: "dialogs.define.fields.type.label",
          kind: "select",
          required: true,
          width: "half",
        },
        {
          id: "value",
          label: "dialogs.define.fields.value.label",
          kind: "text",
          help: "dialogs.define.fields.value.help",
        },
        {
          id: "public",
          label: "dialogs.define.fields.public.label",
          kind: "toggle",
          help: "dialogs.define.fields.public.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.define.confirm.label",
        operation: createSetting,
      },
      toast: "dialogs.define.toast",
    },
    override: {
      kind: "form",
      icon: "undo",
      title: "dialogs.override.title",
      body: "dialogs.override.body",
      design: ["fields"],
      confirm: {
        id: "confirm",
        label: "dialogs.override.confirm.label",
        operation: deleteSettingOverride,
      },
      toast: "dialogs.override.toast",
    },
    delete: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.delete.title",
      body: "dialogs.delete.body",
      typed: true,
      confirm: {
        id: "confirm",
        label: "dialogs.delete.confirm.label",
        operation: deleteSetting,
      },
      toast: "dialogs.delete.toast",
    },
  },
};
