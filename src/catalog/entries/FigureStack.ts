import type { CatalogMeta } from "../types";

export const figureStackEntry: CatalogMeta = {
  name: "FigureStack",
  importPath: "@/components/ui/figure-stack",
  sourcePath: "src/components/ui/figure-stack.tsx",
  kind: "primitive",
  summary: "Two or three labelled figures about one record, in the space of one cell.",
  whenNotToUse:
    "Past three it refuses — a fourth figure throws in development and warns in production, because a cell holding four labelled figures is a table inside a table: unreadable at a glance and impossible to sort by. Give that figure a column of its own, or move it to the record's page. One figure is a NumberValue on its own, with the column header as its label. A whole record's worth of facts belongs in DetailShell's metadata column, which has room to breathe. And do not set truncate on the column as well: DataTable implements that as white-space: nowrap on a wrapper, which folds the pairs onto one line and clips them with no ellipsis.",
  keywords: [
    "two figures in one cell",
    "labelled amounts",
    "key value pairs",
    "amounts column",
    "statistics column",
    "price and discount",
    "stacked values",
    "definition list",
    "figures",
    "amounts",
    "statistics",
  ],
  skills: ["ui", "i18n", "component-standards", "a11y-rtl"],
  related: ["NumberValue", "MissingValue", "DataTable", "DetailShell", "DiffViewer"],
  variants: {},
  states: ["default", "zero", "empty", "long", "overflow"],
  props: [
    {
      name: "figures",
      type: "readonly { label: string; value: React.ReactNode }[]",
      required: true,
      description:
        "Two or three. The label is already translated and short, because it sits beside the value rather than over it. The value is a node rather than a number: NumberValue pairs a compact reading with an exact one, and src/lib/format.ts owns every currency and percentage in the panel. Where a record has no such figure, pass a MissingValue — an absent figure is a fact and a blank is not.",
    },
  ],
  example: `<FigureStack
  figures={[
    { label: t("amount.net"), value: <NumberValue value={row.net} currency={row.currency} /> },
    { label: t("amount.tax"), value: <NumberValue value={row.tax} currency={row.currency} /> },
  ]}
/>`,
};
