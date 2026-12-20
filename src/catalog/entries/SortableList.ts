import type { CatalogMeta } from "../types";

export const sortableListEntry: CatalogMeta = {
  name: "SortableList",
  importPath: "@/components/ui/sortable-list",
  sourcePath: "src/components/ui/sortable-list.tsx",
  kind: "primitive",
  summary: "A flat list whose order somebody decides, by keyboard first and by drag second.",
  whenNotToUse:
    "For anything nested, which is TreeView: it moves a node between levels as well as between siblings, and two of Quarkino's seven reorder endpoints are parented — menu items and taxonomy terms are 'under a parent (or root)'. For a dashboard, which is DashboardGrid: order and size go to one endpoint in one body, and the grid deliberately offers no canvas. For the order of a table's columns, which is DataTable's controlled column state. For picking things rather than arranging them, which is Combobox or ReferencePicker. And not for a list the server orders — a sortable list claims the order is the operator's, and offering to rearrange a ranking a backend computed is an offer nothing will honour.",
  keywords: [
    "sortable",
    "reorder",
    "rearrange",
    "drag",
    "drag and drop",
    "order",
    "move up",
    "move down",
    "list",
    "grid",
    "priority",
    "sequence",
  ],
  skills: ["a11y-rtl", "component-standards", "ux", "performance-budget"],
  related: ["TreeView", "DashboardGrid", "MediaField", "DataTable"],
  variants: { layout: ["list", "grid"], grab: ["grip", "item"] },
  states: ["default", "read-only", "long", "minimal"],
  props: [
    {
      name: "items",
      type: "readonly SortableEntry[]",
      required: true,
      description:
        "Each entry is an id, a name and what the row draws. The name is required rather than optional, because three rows of 'Move earlier' are three buttons a screen reader cannot tell apart, and 'moved to position 3 of 9' is not a sentence about anything unless it says what moved. Every one of the six source blocks this came from shipped one 'Drag to reorder' for every row.",
    },
    {
      name: "onReorder",
      type: "(orderedIds: string[]) => void",
      required: true,
      description:
        "The whole new ordering, not a delta. That is the shape every reorder endpoint here takes — fieldIds, blockIds, orderedIds, orderedItemIds are four names for one array — so a delta would make each caller rebuild what it already has.",
    },
    {
      name: "layout",
      type: '"list" | "grid"',
      default: '"list"',
      description:
        "A row per line, or a grid of cards. It also chooses the collision strategy the drag layer uses, which is the only thing the two shapes disagree about once the ordering is a list of ids.",
    },
    {
      name: "grab",
      type: '"grip" | "item"',
      default: '"grip"',
      description:
        "What the pointer grabs. A grip is the default and the safer one: whatever starts a drag carries touch-action: none, so a whole card that drags is a card a finger cannot scroll the page from — two of the six sources did exactly that to a grid, on a component people use on a phone.",
    },
    {
      name: "readOnly",
      type: "boolean",
      default: "false",
      description:
        "Arranging is off. The rows stay readable and keep their place; the buttons and the grip are absent rather than greyed out, because a control that exists only to mutate is an offer the list will not honour — schema-forms' rule, and the same one MediaField follows.",
    },
  ],
  example: `<SortableList
  items={fields.map((field) => ({
    id: field.id,
    name: field.label,
    content: <FieldSummary field={field} />,
  }))}
  onReorder={(fieldIds) => saveOrder({ fieldIds })}
/>`,
};
