import type { PageBinding } from "@/lib/pages/binding";

import { DryRun } from "./DryRun";
import { RetentionReport } from "./RetentionReport";

export const binding: PageBinding = {
  views: {
    report: { kind: "custom", Component: RetentionReport },
    dry: { kind: "custom", Component: DryRun },
  },
};
