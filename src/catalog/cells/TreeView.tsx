import * as React from "react";
import { buildDeepTree, sampleTree } from "@/catalog/fixtures";
import { TreeView } from "@/components/ui/tree-view";
import { applyMove } from "@/lib/tree/model";
import type { TreeNode } from "@/lib/tree/model";
import { is, type CatalogRenderer, type RenderArgs } from "../cell-kit";

function TreeViewCell({ state, t }: RenderArgs) {
  const [nodes, setNodes] = React.useState<TreeNode[]>(() => sampleTree as TreeNode[]);

  const shown = React.useMemo(() => {
    if (is(state, "empty")) return [];
    if (!is(state, "long")) return nodes;
    // Both the collapsed path and the deep path.
    return buildDeepTree();
  }, [state, nodes]);

  return (
    <TreeView
      nodes={shown}
      label={t("overview")}
      defaultExpanded={["catalogue", "apparel"]}
      onMove={
        is(state, "read-only")
          ? undefined
          : (id, move) => setNodes((current) => applyMove(current, id, move))
      }
      className="w-full"
    />
  );
}

export const treeViewCell: CatalogRenderer = (args) => <TreeViewCell {...args} />;
