import type { CatalogMeta } from "../types";

export const repeaterInputEntry: CatalogMeta = {
  name: "RepeaterInput",
  importPath: "@/components/ui/repeater-input",
  sourcePath: "src/components/ui/repeater-input.tsx",
  kind: "composed",
  summary: "Rows of cells edited in place, as a table that grows.",
  whenNotToUse:
    "One value, or a handful of fixed ones, is a form section and not a table. Pairs of text are KeyValueInput, which is this with two columns. A list the operator reorders or that holds rich records is a SortableList of cards. A repeatable group inside a SchemaForm renders through the schema's own group today; this is its table presentation for a hand-built form. It carries no validation: whether a row is complete is the form's report.",
  keywords: ["repeater", "rows", "table", "list", "tiers", "lines", "grid", "multiple"],
  skills: ["schema-forms", "component-standards", "a11y-rtl", "responsive"],
  related: ["KeyValueInput", "Table", "SortableList", "FormField"],
  variants: {},
  states: [
    "default",
    "focus-visible",
    "filled",
    "empty",
    "invalid",
    "required",
    "disabled",
    "read-only",
    "overflow",
  ],
  formControl: {},
  props: [
    {
      name: "columns",
      type: "{ key, header, render(cell) }[]",
      required: true,
      description:
        "One per column. `render` gets the row, its index, the cell's accessible name, `update(row)`, and the disabled, read-only and invalid facts, which cross the field boundary as props.",
    },
    {
      name: "createRow",
      type: "() => Row",
      required: true,
      description:
        "A new, empty row. Never a copy of the last: a duplicate nobody edited is a bug. The new row takes the focus.",
    },
    {
      name: "min / max",
      type: "number",
      description:
        "Rows that cannot be removed, and rows that cannot be added past. Read-only draws neither button.",
    },
  ],
  example: `<RepeaterInput\n  value={tiers}\n  onChange={setTiers}\n  createRow={() => ({ from: null, price: null })}\n  columns={[{ key: "from", header: t("from"), render: ({ row, label, update }) => <NumberInput aria-label={label} controls={false} value={row.from} onChange={(from) => update({ ...row, from })} /> }]}\n/>`,
};
