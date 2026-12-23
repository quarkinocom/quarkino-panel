import type { CatalogMeta } from "../types";

export const listSortEntry: CatalogMeta = {
  name: "ListSort",
  importPath: "@/components/ui/list-sort",
  sourcePath: "src/components/ui/list-sort.tsx",
  kind: "primitive",
  summary:
    "How a list is ordered, said in words, and every other order the list accepts in one menu.",
  whenNotToUse:
    "A table's own headers sort the column under the pointer; this is for the toolbar beside them and for a phone, which has no headers. Offer only the fields the endpoint declares sortable: a choice the server refuses is a 400 in front of an operator.",
  keywords: ["sort", "order", "ordering", "order by", "newest first", "sort menu"],
  skills: ["component-standards", "ux", "responsive"],
  related: ["DataTable", "FilterBar", "DropdownMenu"],
  variants: { look: ["button", "line"] },
  states: ["default", "filled", "disabled"],
  props: [
    {
      name: "fields",
      type: "readonly { field: string; label: string }[]",
      required: true,
      description:
        "The fields the list may be ordered by, labels already translated. None draws nothing.",
    },
    {
      name: "query",
      type: "ListQuery",
      required: true,
      description: "The list's question; its sort is read from here.",
    },
    {
      name: "onQueryChange",
      type: "(query: ListQuery) => void",
      required: true,
      description: "Takes the question with the new order, back on page 1.",
    },
    {
      name: "look",
      type: '"button" | "line"',
      default: '"button"',
      description: "A toolbar button, or the small line a phone draws above its cards.",
    },
  ],
  example: `<ListSort\n  fields={[{ field: "createdAt", label: t("created") }]}\n  query={query}\n  onQueryChange={setQuery}\n/>`,
};
