import type { CatalogMeta } from "../types";

export const stateFlowEntry: CatalogMeta = {
  name: "StateFlow",
  importPath: "@/components/ui/state-flow",
  sourcePath: "src/components/ui/state-flow.tsx",
  kind: "composed",
  summary:
    "The states a record can be in and the moves between them: each state with its tone, each move a labelled arrow written under it.",
  whenNotToUse:
    "Not for the progress of one record through a sequence — StatusSteps reports where a server-driven sequence is, and Stepper is the one the operator moves through. A state machine with no branches is a StatusSteps. And it is not a diagram editor: the states and moves are read, never dragged, and a graph too large to read as a list belongs in documentation rather than in a panel.",
  keywords: [
    "state machine",
    "workflow",
    "flow",
    "transitions",
    "states",
    "graph",
    "order workflow",
    "moves",
    "nodes and edges",
  ],
  skills: ["a11y-rtl", "component-standards", "i18n", "ux"],
  related: ["StatusSteps", "Stepper", "StatusChip"],
  variants: { tones: ["mixed", "neutral"] },
  states: ["default", "minimal", "long"],
  props: [
    {
      name: "nodes",
      type: "readonly StateFlowNode[]",
      required: true,
      description:
        "{ id, label, tone? }. The tone is the StatusChip's, so it always comes with a word.",
    },
    {
      name: "edges",
      type: "readonly StateFlowEdge[]",
      required: true,
      description:
        "{ from, to, label? }. An edge naming an id that is not in nodes throws outside production.",
    },
    {
      name: "current",
      type: "string",
      required: false,
      description: "The id of the state the record is in now. Marked in words, not only by border.",
    },
    {
      name: "label",
      type: "string",
      required: true,
      description: "Names the diagram for anyone who reaches it by landmark. Already translated.",
    },
  ],
  example: `<StateFlow
  label={t("order-states")}
  current="paid"
  nodes={[
    { id: "paid", label: t("paid"), tone: "info" },
    { id: "shipped", label: t("shipped"), tone: "success" },
  ]}
  edges={[{ from: "paid", to: "shipped", label: t("ship") }]}
/>`,
};
