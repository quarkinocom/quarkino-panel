/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import { listFeatures, setFeatures, updateFeature } from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "features",
  nav: "system.features",
  title: "title",
  operations: [listFeatures, setFeatures, updateFeature],
  views: {
    list: {
      kind: "list",
      title: "title",
      subtitle: "views.list.subtitle",
      path: "/system/features",
      actions: [
        {
          id: "reload",
          label: "views.list.actions.reload.label",
          icon: "refresh",
          operation: listFeatures,
        },
        {
          id: "switch-several-at-once",
          label: "views.list.actions.switch-several-at-once.label",
          icon: "toggle",
          primary: true,
          operation: setFeatures,
          to: "dialog:bulk",
        },
      ],
      search: "views.list.search",
      filters: [
        {
          id: "group",
          label: "views.list.filters.group.label",
        },
        {
          id: "state",
          label: "views.list.filters.state.label",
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
          id: "group",
          label: "views.list.columns.group.label",
          kind: "chip",
        },
        {
          id: "deps",
          label: "views.list.columns.deps.label",
          kind: "chips",
        },
        {
          id: "used",
          label: "views.list.columns.used.label",
          kind: "text",
        },
        {
          id: "on",
          label: "views.list.columns.on.label",
          kind: "toggle",
        },
      ],
      card: {
        title: "name",
        sub: "key",
        chips: ["group"],
        meta: ["deps", "used"],
        end: "on",
      },
      rowActions: [
        {
          id: "switch-off",
          label: "views.list.rowActions.switch-off.label",
          icon: "toggle",
          operation: updateFeature,
          to: "dialog:disable",
        },
        {
          id: "switch-on",
          label: "views.list.rowActions.switch-on.label",
          icon: "toggle",
          operation: updateFeature,
          to: "dialog:enable",
        },
        {
          id: "why-can-t-it-go-off",
          label: "views.list.rowActions.why-can-t-it-go-off.label",
          icon: "alert",
          to: "dialog:refused",
        },
        {
          id: "assistant-s-model-vendors",
          label: "views.list.rowActions.assistant-s-model-vendors.label",
          icon: "sparkles",
        },
        {
          id: "where-its-account-is-entered",
          label: "views.list.rowActions.where-its-account-is-entered.label",
          icon: "key",
        },
      ],
      bulk: [
        {
          id: "switch-the-selected-on",
          label: "views.list.bulk.switch-the-selected-on.label",
          icon: "check",
          operation: setFeatures,
        },
        {
          id: "switch-the-selected-off",
          label: "views.list.bulk.switch-the-selected-off.label",
          icon: "x",
          tone: "danger",
          operation: setFeatures,
        },
      ],
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
        icon: "toggle",
      },
    },
  },
  dialogs: {
    disable: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.disable.title",
      body: "dialogs.disable.body",
      callout: {
        tone: "warning",
        body: "dialogs.disable.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.disable.confirm.label",
        operation: updateFeature,
      },
      toast: "dialogs.disable.toast",
    },
    enable: {
      kind: "confirm",
      icon: "toggle",
      title: "dialogs.enable.title",
      body: "dialogs.enable.body",
      confirm: {
        id: "confirm",
        label: "dialogs.enable.confirm.label",
        operation: updateFeature,
      },
      toast: "dialogs.enable.toast",
    },
    refused: {
      kind: "form",
      icon: "alert",
      title: "dialogs.refused.title",
      design: ["callout", "list", "text"],
      confirm: {
        id: "confirm",
        label: "dialogs.refused.confirm.label",
      },
    },
    bulk: {
      kind: "form",
      icon: "toggle",
      title: "dialogs.bulk.title",
      callout: {
        tone: "info",
        body: "dialogs.bulk.callout.body",
      },
      design: ["table"],
      confirm: {
        id: "confirm",
        label: "dialogs.bulk.confirm.label",
        operation: setFeatures,
      },
      toast: "dialogs.bulk.toast",
    },
  },
};
