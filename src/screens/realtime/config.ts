/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import { getRealtimeOverview } from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "realtime",
  nav: "system.realtime",
  title: "title",
  operations: [getRealtimeOverview],
  views: {
    overview: {
      kind: "custom",
      title: "views.overview.title",
      subtitle: "views.overview.subtitle",
      path: "/system/realtime",
      actions: [
        {
          id: "reload",
          label: "views.overview.actions.reload.label",
          icon: "refresh",
          primary: true,
          operation: getRealtimeOverview,
        },
      ],
    },
  },
  dialogs: {},
};
