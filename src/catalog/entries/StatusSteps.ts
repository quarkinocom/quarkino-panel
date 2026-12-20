import type { CatalogMeta } from "../types";

export const statusStepsEntry: CatalogMeta = {
  name: "StatusSteps",
  importPath: "@/components/ui/status-steps",
  sourcePath: "src/components/ui/status-steps.tsx",
  kind: "primitive",
  summary: "Where a record sits in a sequence of stages, including where it stopped.",
  whenNotToUse:
    "For a form split across pages. A stepper the user drives is navigation; this reports a state machine the server drives.",
  keywords: ["steps", "stepper", "timeline", "progress", "stages", "state machine", "pipeline"],
  skills: ["ux", "component-standards", "a11y-rtl", "operator-experience"],
  related: ["StatusChip", "Tabs", "Section"],
  variants: { orientation: ["horizontal", "vertical"] },
  states: ["default", "error", "minimal", "long"],
  props: [
    {
      name: "steps",
      type: "StatusStep[]",
      required: true,
      description:
        "id, label and optionally a state. Setting a step to “failed” is how a sequence says it stopped rather than that it is still working.",
    },
    {
      name: "current",
      type: "string",
      required: true,
      description:
        "The id of the stage now. A value matching no step throws in development rather than drawing a plausible sequence with nothing marked.",
    },
    {
      name: "label",
      type: "string",
      required: true,
      description: "Names the sequence — an unlabelled list of five words is not one.",
    },
  ],
  example: `<StatusSteps label={t("stages")} steps={stages} current={record.stage} />`,
};
