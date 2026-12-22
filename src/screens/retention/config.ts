/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  dryRunRetention,
  getRetentionReport,
  purgeRetentionNow,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "retention",
  nav: "system.retention",
  title: "title",
  operations: [dryRunRetention, getRetentionReport, purgeRetentionNow],
  views: {
    report: {
      kind: "custom",
      title: "views.report.title",
      subtitle: "views.report.subtitle",
      path: "/system/retention",
      actions: [
        {
          id: "preview",
          label: "views.report.actions.preview.label",
          icon: "eye",
          primary: true,
          operation: dryRunRetention,
          to: "view:dry",
        },
      ],
    },
    dry: {
      kind: "custom",
      title: "views.dry.title",
      subtitle: "views.dry.subtitle",
      path: "/system/retention/dry-run",
      back: "report",
      actions: [
        {
          id: "run-again",
          label: "views.dry.actions.run-again.label",
          icon: "refresh",
          operation: dryRunRetention,
        },
      ],
    },
  },
  dialogs: {},
};
