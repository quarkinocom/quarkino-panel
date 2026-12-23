import type { CatalogMeta } from "../types";

export const treeViewEntry: CatalogMeta = {
  name: "TreeView",
  importPath: "@/components/ui/tree-view",
  sourcePath: "src/components/ui/tree-view.tsx",
  kind: "composed",
  summary: "A nested structure, walkable and rearrangeable from the keyboard.",
  whenNotToUse:
    "For a list that merely has groups. A tree costs an operator a mental model of depth; two levels of headings cost them nothing.",
  keywords: ["tree", "nested", "hierarchy", "taxonomy", "reorder", "reparent", "expand"],
  skills: ["a11y-rtl", "super-admin-experience", "component-standards", "ux"],
  related: ["PermissionMatrix", "ReferencePicker", "Accordion"],
  variants: {},
  states: ["default", "read-only", "loading", "error", "empty", "long"],
  props: [
    {
      name: "nodes",
      type: "readonly TreeNode[]",
      required: true,
      description:
        "A collapsed subtree is not rendered and not walked, so a deep tree with one open branch costs the branch. Mark a node `lazy` when its children are read on opening: leave `children` out until they are here, give `failed` the reason when they could not be read, and an empty list when there are none. The tree draws a row for each of the three.",
    },
    {
      name: "onMove",
      type: "(nodeId: string, move: TreeMove) => void",
      description:
        "The endpoint's own shape: { parentId, orderedIds }. Reorder and reparent are one call — moving a node to a new parent is sending that parent's new ordered children — and the same body appears on taxonomies, menus, blocks, content-type fields and spec-form groups. Omit it and the affordances are absent rather than inert.",
    },
    {
      name: "onExpand",
      type: "(id: string) => void",
      description:
        "A node was opened, which is where the children of a `lazy` one are asked for. It is called again when the operator tries a failed one once more, with a click or with Enter on its row.",
    },
    {
      name: "renderIcon",
      type: "(node: TreeNode) => ReactNode",
      description:
        "A picture of what the node is, before its name. It is hidden from a reader, so what it shows must also be said in words, in the label or the meta.",
    },
    {
      name: "renderMeta",
      type: "(node: TreeNode) => ReactNode",
      description:
        "A few muted words at the row's end, such as the node's kind, a code or how many are inside. They are read as the node's description, so its name stays its label. Return nothing and the row has none.",
    },
  ],
  example: `<TreeView\n  nodes={terms}\n  label={t("taxonomy")}\n  onMove={(id, move) => reorder(id, move)}\n/>`,
};
