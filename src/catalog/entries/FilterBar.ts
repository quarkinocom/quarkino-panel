import type { CatalogMeta } from "../types";

export const filterBarEntry: CatalogMeta = {
  name: "FilterBar",
  importPath: "@/components/ui/filter-bar",
  sourcePath: "src/components/ui/filter-bar.tsx",
  kind: "composed",
  summary: "The controls that turn a list of everything into somebody's queue.",
  whenNotToUse:
    "For a list short enough to read. A filter bar over eleven rows is furniture that asks the operator to narrow something they can already see.",
  keywords: [
    "filter",
    "facet",
    "search",
    "narrow",
    "query",
    "chips",
    "date range",
    "list",
    "result count",
    "mobile sheet",
  ],
  skills: ["ux", "operator-experience", "responsive", "component-standards", "a11y-rtl", "i18n"],
  related: ["DataTable", "DatePicker", "Combobox", "NativeSelect", "Sheet"],
  variants: {},
  states: ["default", "filled", "empty", "zero", "minimal", "long"],
  overlay: {
    open: "click",
    // The mobile panel, which nothing in this repository had ever rendered:
    // the trigger is behind `sm:hidden` and every catalogue gate runs at
    // 1280px, so a reader and the gate alike met `display: none`. The `long`
    // cell passes `layout="sheet"` — the prop a narrow surface passes — and
    // this is what opens what is behind it. `default` is not listed and cannot
    // be: it is the closed bar the other cells are measured against.
    states: ["long"],
  },
  props: [
    {
      name: "filters",
      type: "readonly FilterDefinition[]",
      required: true,
      description:
        "Declared as data — key, kind, label, options. An option may carry a facet `count`, rendered only when given: neither backend has an admin facet endpoint.",
    },
    {
      name: "endpoint",
      type: "ListEndpoint",
      required: true,
      description:
        "Decides whether a search box exists. Only 7 of Quarkino's 79 list endpoints take `q`, so it is read rather than assumed.",
    },
    {
      name: "query",
      type: "ListQuery",
      required: true,
      description:
        "Edited, not owned. The bar writes no URL — useListQueryUrl is the one line that puts the query in the address bar, so this still works inside a sheet or a catalogue cell.",
    },
    {
      name: "resultCount",
      type: "number",
      description:
        "Announced politely when it changes, which is the only feedback a filter gives. Optional — no admin facet endpoint exists on either backend, so a caller may have no count and neither the bar nor the sheet then draws a row. Absent and nought are different readings: see the empty and zero cells.",
    },
    {
      name: "layout",
      type: '"auto" | "sheet"',
      default: '"auto"',
      description:
        "auto reads the viewport and is what a screen wants. sheet is for a surface the viewport cannot describe — a bar inside a floating window is 320px wide at 1440px, and the media query says wide, so it draws six controls over five rows above the list. There is no bar counterpart: a narrow surface forcing the inline row is the defect, not a use.",
    },
    {
      name: "debounceMs",
      type: "number",
      default: "300",
      description:
        "Debounced against the query, never the keystroke: the input follows typing immediately and only the request waits.",
    },
  ],
  example: `const [query, setQuery] = useListQueryUrl({ pageSize: 25 });\n\n<FilterBar filters={filters} endpoint={endpoint} query={query} onQueryChange={setQuery} resultCount={data?.total} />\n<DataTable columns={columns} endpoint={endpoint} query={query} onQueryChange={setQuery} … />`,
};
