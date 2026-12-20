import type { CatalogMeta } from "../types";

export const permissionMatrixEntry: CatalogMeta = {
  name: "PermissionMatrix",
  importPath: "@/components/ui/permission-matrix",
  sourcePath: "src/components/ui/permission-matrix.tsx",
  kind: "composed",
  summary: "Roles against capabilities, with what a change actually does.",
  whenNotToUse:
    "To decide what a person may do. This grid hides doors an operator cannot open; the server decides who may open one, and code that reads it as permission has misread it. Not for routing events to channels either, which looks the same and is RoutingGrid: this grid hands over a role's whole capability list because its endpoint replaces the whole list, where a route saves cell by cell and a refused cell has to show it failed while its neighbours saved.",
  keywords: ["permissions", "roles", "rbac", "capabilities", "grid", "matrix", "access"],
  skills: ["super-admin-experience", "security-review", "a11y-rtl", "component-standards"],
  related: ["Checkbox", "TreeView", "Table"],
  variants: {},
  states: ["default", "read-only", "empty", "long"],
  props: [
    {
      name: "catalog",
      type: "PermissionCatalog",
      required: true,
      description:
        "Rows and columns, not a rectangle. Quarkino describes three levels with a real action axis; where a product has no action axis the grid is one column wide — that product's shape rather than a degraded rendering of another's.",
    },
    {
      name: "onChange",
      type: "(roleId: string, capabilities: string[]) => void",
      description:
        "Receives the role's whole capability list, because PUT /admin/roles/{id}/capabilities replaces rather than patches — sending one capability would clear the other twenty-two. Omit it and the grid is read-only.",
    },
    {
      name: "explain",
      type: "ExplainPermission",
      description:
        "GET /admin/permissions/explain answers why a permission is allowed or denied. A seam, because inheritance and scope cannot be derived in the browser without reimplementing the authorisation model there. Without it the grid shows the honest floor: how many people the role reaches.",
    },
  ],
  example: `<PermissionMatrix\n  catalog={readGroupedCatalog(body)}\n  roles={roles}\n  onChange={(id, capabilities) => save(id, capabilities)}\n/>`,
};
