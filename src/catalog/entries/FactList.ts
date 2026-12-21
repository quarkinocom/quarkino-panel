import type { CatalogMeta } from "../types";

export const factListEntry: CatalogMeta = {
  name: "FactList",
  importPath: "@/components/ui/fact-list",
  sourcePath: "src/components/ui/fact-list.tsx",
  kind: "primitive",
  summary: "The facts about one record, as terms and their definitions.",
  whenNotToUse:
    "Not for a form. A pair here is read, never collected, and the moment one of them is editable the whole set belongs to FormField, which owns the label association a control cannot be trusted to write for itself. Not for the anatomy of a record page either: DetailShell carries the header, the actions and the tabs, and this is what goes in its metadata slot. Not for figures inside a table cell — FigureStack holds two or three of those and refuses a fourth, because a cell with four labelled numbers in it is a table inside a table. And not for one value on its own: a single fact is its own component with the column header as its label, and wrapping it in a description list invents a term nobody asked for.",
  keywords: [
    "label and value",
    "key value pairs",
    "record details",
    "definition list",
    "description list",
    "metadata",
    "facts about a record",
    "read-only fields",
    "profile details",
    "details",
    "properties",
  ],
  skills: ["component-standards", "a11y-rtl", "i18n", "ux"],
  related: ["DetailShell", "MissingValue", "FormField", "FigureStack", "CopyableValue"],
  variants: { columns: ["two", "one"], layout: ["stacked", "aligned"] },
  states: ["default", "long", "overflow", "minimal", "empty"],
  props: [
    {
      name: "items",
      type: "readonly Fact[]",
      required: true,
      description:
        "The pairs, each { id, label, value, missingReason } and optionally dir. The value is a ReactNode rather than a string because a fact is routinely a component — RelativeTime, NumberValue, StatusChip, CopyableValue — and when it is one, its direction is that component's business.",
    },
    {
      name: "columns",
      type: "1 | 2",
      required: false,
      default: "2",
      description:
        "How many columns on a wide viewport. One column below lg either way: a two-column grid at 375px leaves each value about 150px, and an email address does not fit in that.",
    },
    {
      name: "layout",
      type: '"stacked" | "aligned"',
      required: false,
      default: '"stacked"',
      description:
        "aligned is the key-value card: labels in their own column beside the values, the column as wide as the longest label and at most 40% of the list. Values wrap and are never cut. One column; columns does not apply.",
    },
  ],
  example: `<FactList
  columns={2}
  items={[
    { id: "phone", label: t("phone"), value: user.phone, missingReason: t("no-phone") },
    { id: "city", label: t("city"), value: user.city, missingReason: t("no-city") },
  ]}
/>`,
};
