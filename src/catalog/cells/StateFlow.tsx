import { StateFlow, type StateFlowEdge, type StateFlowNode } from "@/components/ui/state-flow";

import { is, type CatalogRenderer } from "../cell-kit";

export const stateFlowCell: CatalogRenderer = ({ state, variant, t }) => {
  const mixed = variant.tones !== "neutral";
  const nodes: StateFlowNode[] = [
    { id: "draft", label: t("flow-draft"), tone: mixed ? "neutral" : undefined },
    { id: "paid", label: t("flow-paid"), tone: mixed ? "info" : undefined },
    { id: "shipped", label: t("flow-shipped"), tone: mixed ? "success" : undefined },
    { id: "cancelled", label: t("flow-cancelled"), tone: mixed ? "danger" : undefined },
  ];
  const edges: StateFlowEdge[] = [
    { from: "draft", to: "paid", label: t("flow-pay") },
    { from: "paid", to: "shipped", label: t("flow-ship") },
    { from: "draft", to: "cancelled", label: t("flow-cancel") },
    { from: "paid", to: "cancelled", label: t("flow-cancel") },
  ];

  if (is(state, "minimal")) {
    return (
      <StateFlow label={t("flow-label")} nodes={nodes.slice(0, 2)} edges={edges.slice(0, 1)} />
    );
  }

  return (
    <StateFlow
      label={t("flow-label")}
      current="paid"
      nodes={nodes}
      // `long` is the unlabelled move beside a labelled one, and a label as
      // long as a sentence: the two things that change a row's height.
      edges={
        is(state, "long")
          ? [
              ...edges.slice(0, 3),
              { from: "paid", to: "cancelled", label: t("mp-line-long") },
              { from: "shipped", to: "paid" },
            ]
          : edges
      }
    />
  );
};
