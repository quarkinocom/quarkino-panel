import type { CatalogMeta } from "../types";

export const tableEntry: CatalogMeta = {
  name: "Table",
  importPath: "@/components/ui/table",
  sourcePath: "src/components/ui/table.tsx",
  kind: "primitive",
  summary:
    "Rows and columns, styled from the tokens by default — a header on the card's own fill, row rules, hover and a selected row — with a scroll container and a card fallback.",
  whenNotToUse:
    "A list of one thing per row is a list. A table earns its columns by inviting comparison across them.",
  keywords: ["grid", "rows", "columns", "data", "list", "responsive table"],
  skills: ["component-standards", "responsive", "a11y-rtl"],
  related: ["ScrollArea", "Section"],
  variants: {},
  states: ["default", "empty", "zero", "loading", "long"],
  props: [
    {
      name: "unstyled",
      type: "boolean",
      description:
        "On Table. The parts draw nothing and the caller styles every one. For a component that owns its row geometry — DataTable, whose virtualiser measures it. Anything else takes the defaults and overrides with className.",
    },
    {
      name: "numeric",
      type: "boolean",
      description:
        "On TableCell and TableHead. A figure: aligned to the end and set in tabular digits, so a column lines up on its last digit and does not jitter when it refreshes.",
    },
    {
      name: "TableHead",
      type: "th, scope defaults to col",
      description:
        'A column heading, so a screen reader reads it with each cell under it. A row heading is <TableHead scope="row">.',
    },
    {
      name: "TableCaption visuallyHidden",
      type: "boolean",
      description:
        "The table's name. Hidden where a heading above already says it — but present, because a table is named (a11y-rtl).",
    },
    {
      name: 'data-state="selected"',
      type: "on TableRow",
      description:
        "The selection hook, the attribute Radix and TanStack both use. It outranks the hover.",
    },
    {
      name: "pinFirstColumn",
      type: "boolean",
      description:
        "On TableScroll. Freezes the identifying cell so a row read sideways keeps its name.",
    },
    {
      name: "label",
      type: "string",
      required: true,
      description:
        "On TableScroll. What the table is — usually its caption. The scroller is a tab stop so a keyboard sees the whole table, and a stop is a named region.",
    },
    {
      name: "focusable",
      type: "boolean",
      default: "true",
      description:
        "On TableScroll. Off where every row and control is already in the tab order and the caller has a better answer — then the box is neither a stop nor a landmark.",
    },
    {
      name: "cards",
      type: "ReactNode",
      description:
        "On ResponsiveTable. The phone rendering — written by the caller, because no component knows which two of eleven columns identify a row.",
    },
  ],
  example: `<ResponsiveTable cards={rows.map((r) => <RowCard key={r.id} row={r} />)}>\n  <TableScroll pinFirstColumn label={t("records")}>\n    <Table>…</Table>\n  </TableScroll>\n</ResponsiveTable>`,
};
