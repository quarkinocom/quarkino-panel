import type { PageBinding } from "@/lib/pages/binding";

import { NewDefaultDialog, SaveLanguagesDialog, UnitsDialog } from "./language-dialogs";
import { LanguagesPage } from "./LanguagesPage";

export const binding: PageBinding = {
  views: { list: { kind: "custom", Component: LanguagesPage } },
  dialogs: {
    impact: { kind: "custom", Component: NewDefaultDialog },
    save: { kind: "custom", Component: SaveLanguagesDialog },
    units: { kind: "custom", Component: UnitsDialog },
  },
};
