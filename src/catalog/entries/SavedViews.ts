import type { CatalogMeta } from "../types";

export const savedViewsEntry: CatalogMeta = {
  name: "SavedViews",
  importPath: "@/components/ui/saved-views",
  sourcePath: "src/components/ui/saved-views.tsx",
  kind: "composed",
  summary: "The questions an operator asks every morning, kept and restored.",
  whenNotToUse:
    "For a screen with one possible question. A view picker over a list nobody filters is a control that will only ever hold one entry.",
  keywords: ["saved view", "preset", "filter set", "default", "scope", "share", "queue", "tabs"],
  skills: ["operator-experience", "ux", "component-standards", "data-layer"],
  related: ["FilterBar", "DataTable"],
  variants: { shared: ["server", "local"], layout: ["menu", "tabs"] },
  states: ["default", "filled", "empty", "loading", "error"],
  props: [
    {
      name: "views",
      type: "readonly SavedView[]",
      required: true,
      description:
        "Each carries the server's own `mine`, which is what hides Edit — rather than the client inferring ownership from an identity comparison it would get wrong the first time a role changed.",
    },
    {
      name: "store",
      type: "SavedViewStore",
      required: true,
      description:
        "Quarkino's endpoints or `localSavedViewStore` for a backend with no saved-views API. `shared: false` makes the component say so rather than offering a scope it cannot honour.",
    },
    {
      name: "query",
      type: "ListQuery",
      required: true,
      description:
        "Compared against the active view to decide whether it is modified. Page number is excluded: an operator who paged to 3 has not changed the view.",
    },
    {
      name: "layout",
      type: '"menu" | "tabs"',
      required: false,
      description:
        "`menu` (the default) puts the views behind one button; `tabs` lays them out in a row above the list, for an operator who switches between them all day.",
    },
    {
      name: "status",
      type: '"ready" | "loading" | "error"',
      required: false,
      description:
        "Whether the views have come. Neither waiting nor a failure stops the list below, which goes on asking its own question; `onRetry` asks again.",
    },
    {
      name: "counts",
      type: "Record<string, number | null>",
      required: false,
      description:
        "How many rows each view answers, by id, shown on its tab in the `tabs` layout. They may come after the views; a missing or `null` count shows no number, never a 0.",
    },
    {
      name: "activeId",
      type: "string | null",
      required: true,
      description: "Comes from the URL, so a view is linkable and survives a reload.",
    },
  ],
  example: `const view = views.find((v) => v.id === activeId) ?? defaultViewFor(views);\n\n<SavedViews\n  resource="records"\n  views={views}\n  activeId={activeId}\n  query={query}\n  columns={columns}\n  onApply={(v) => setQuery(v ? restoreView(v, { pageSize: 25 }).query : { page: 1, pageSize: 25 })}\n  store={store}\n  onChanged={refetch}\n/>`,
};
