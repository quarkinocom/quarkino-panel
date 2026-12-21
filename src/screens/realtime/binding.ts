import type { PageBinding } from "@/lib/pages/binding";

import { RealtimeOverview } from "./RealtimeOverview";

export const binding: PageBinding = {
  views: { overview: { kind: "custom", Component: RealtimeOverview } },
};
