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
  states: ["default", "read-only", "empty", "long"],
  props: [
    {
      name: "nodes",
      type: "readonly TreeNode[]",
      required: true,
      description:
        "A collapsed subtree is not rendered and not walked, so a deep tree with one open branch costs the branch.",
    },
    {
      name: "onMove",
      type: "(nodeId: string, move: TreeMove) => void",
      description:
        "The endpoint's own shape: { parentId, orderedIds }. Reorder and reparent are one call — moving a node to a new parent is sending that parent's new ordered children — and the same body appears on taxonomies, menus, blocks, content-type fields and spec-form groups. Omit it and the affordances are absent rather than inert.",
    },
  ],
  example: `<TreeView\n  nodes={terms}\n  label={t("taxonomy")}\n  onMove={(id, move) => reorder(id, move)}\n/>`,
};
