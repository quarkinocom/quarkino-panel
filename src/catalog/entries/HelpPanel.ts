import type { CatalogMeta } from "../types";

export const helpPanelEntry: CatalogMeta = {
  name: "HelpPanel",
  importPath: "@/components/ui/help-panel",
  sourcePath: "src/components/ui/help-panel.tsx",
  kind: "composed",
  summary: "What a screen is, for somebody who came back needing a fact.",
  whenNotToUse:
    "When the answer belongs on the screen itself. A panel explaining a label is a label that should have been clearer.",
  keywords: ["help", "panel", "reference", "documentation", "guidance", "replay"],
  skills: ["help-and-onboarding", "ux", "i18n"],
  related: ["TourProvider", "Hint", "Sheet"],
  variants: {},
  states: ["default", "empty"],
  undemonstrated: {
    empty:
      "A screen that registered no help has no help button, so nothing is what it looks like. The cell is empty because the component is absent, not because the cell forgot to render.",
  },
  props: [],
  example: `<HelpPanel />   // content comes from the screen's own useRegisterHelp`,
};
