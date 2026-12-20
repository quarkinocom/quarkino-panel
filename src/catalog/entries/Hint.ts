import type { CatalogMeta } from "../types";

export const hintEntry: CatalogMeta = {
  name: "Hint",
  importPath: "@/components/ui/hint",
  sourcePath: "src/components/ui/hint.tsx",
  kind: "primitive",
  summary: "One control's format, constraint or consequence, explained beside it.",
  whenNotToUse:
    "When the label could just be clearer. A hint that restates a label is noise the operator learns to skip.",
  keywords: ["hint", "help", "explain", "tip", "field", "guidance"],
  skills: ["help-and-onboarding", "a11y-rtl", "component-standards"],
  related: ["HelpPanel", "TourProvider", "Tooltip", "FormField"],
  variants: {},
  states: ["default"],
  props: [
    {
      name: "bodyKey",
      type: "string",
      required: true,
      description:
        "A translation key, never a sentence — no explanatory copy lives in a component.",
    },
  ],
  example: `<Hint labelKey="topic.palette-title" bodyKey="topic.palette-body" />`,
};
