import { FileText, Folder } from "lucide-react";
import * as React from "react";
import { buildDeepTree, sampleLateTree, sampleTree } from "@/catalog/fixtures";
import { NumberValue } from "@/components/ui/number-value";
import { TreeView } from "@/components/ui/tree-view";
import { applyMove } from "@/lib/tree/model";
import type { TreeNode } from "@/lib/tree/model";
import { is, type CatalogRenderer, type RenderArgs } from "../cell-kit";

function LazyCell({ state, t }: RenderArgs) {
  const [read, setRead] = React.useState(false);
  const nodes = sampleLateTree[is(state, "loading") ? "waiting" : read ? "read" : "failed"];
  return (
    <TreeView
      nodes={nodes}
      label={t("overview")}
      defaultExpanded={["catalogue", "apparel"]}
      // Another try at the one that failed gets its children.
      onExpand={() => setRead(true)}
      className="w-full"
    />
  );
}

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
      // A folder for a node with something inside, and how many, muted at the end.
      renderIcon={(node) =>
        node.children?.length ? <Folder className="size-4" /> : <FileText className="size-4" />
      }
      renderMeta={(node) =>
        node.children?.length ? <NumberValue value={node.children.length} /> : null
      }
      className="w-full"
    />
  );
}

export const treeViewCell: CatalogRenderer = (args) =>
  is(args.state, "loading") || is(args.state, "error") ? (
    <LazyCell {...args} />
  ) : (
    <TreeViewCell {...args} />
  );
