/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  getLocaleDefaultImpact,
  listLocales,
  listMessages,
  replaceLocales,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "languages",
  nav: "system.languages",
  title: "title",
  operations: [getLocaleDefaultImpact, listLocales, listMessages, replaceLocales],
  views: {
    list: {
      kind: "custom",
      title: "views.list.title",
      subtitle: "views.list.subtitle",
      path: "/system/languages",
      actions: [
        {
          id: "reload",
          label: "views.list.actions.reload.label",
          icon: "refresh",
          operation: listLocales,
        },
      ],
    },
  },
  dialogs: {
    impact: {
      kind: "form",
      icon: "languages",
      title: "dialogs.impact.title",
      body: "dialogs.impact.body",
      design: ["table", "text"],
      confirm: {
        id: "confirm",
        label: "dialogs.impact.confirm.label",
        operation: replaceLocales,
      },
      toast: "dialogs.impact.toast",
    },
    save: {
      kind: "confirm",
      icon: "check",
      title: "dialogs.save.title",
      callout: {
        tone: "info",
        body: "dialogs.save.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.save.confirm.label",
        operation: replaceLocales,
      },
      toast: "dialogs.save.toast",
    },
    units: {
      kind: "form",
      icon: "barChart",
      title: "dialogs.units.title",
      design: ["stats", "bars", "callout"],
      confirm: {
        id: "confirm",
        label: "dialogs.units.confirm.label",
      },
    },
  },
};
