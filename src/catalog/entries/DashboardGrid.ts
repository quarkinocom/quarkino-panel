import type { CatalogMeta } from "../types";

export const dashboardGridEntry: CatalogMeta = {
  name: "DashboardGrid",
  importPath: "@/components/ui/dashboard-grid",
  sourcePath: "src/components/ui/dashboard-grid.tsx",
  kind: "composed",
  summary: "A widget arrangement rendered from payloads the server already resolved.",
  whenNotToUse:
    "For a page of one number. A grid, a catalogue and a saved arrangement are machinery for a screen somebody rearranges, not for a figure they read once.",
  keywords: ["dashboard", "widgets", "grid", "cards", "metrics", "layout", "tiles", "arrange"],
  skills: ["analytics", "dataviz", "component-standards", "data-layer", "a11y-rtl"],
  related: ["NumberValue", "RelativeTime", "EmptyState", "StatusChip", "Section"],
  variants: {},
  states: ["default", "loading", "empty", "read-only"],
  props: [
    {
      name: "widgets",
      type: "readonly DashboardWidget[]",
      required: true,
      description:
        "Already resolved by the server — analytics: the panel reports, it does not compute. A failing widget is a boolean on the widget, so it degrades its own tile and nothing else.",
    },
    {
      name: "onChange",
      type: "(widgets: DashboardWidget[], action: ArrangeAction) => void",
      description:
        "Arranging is reorder and resize, because PUT /admin/dashboard/layout stores order and one of four sizes — there are no coordinates in the spec. Omit it and the controls are absent rather than inert. The second argument says which action it was as a message key and its values, never a sentence: pass it to useArrangement and the announcement and the save become one event.",
    },
    {
      name: "onRefresh",
      type: "(key: string, mode: RefreshMode) => void",
      description:
        "Re-resolves one widget through GET /admin/dashboard/widgets/{key}, never a page reload. The button always sends `hard`: the endpoint's default is `soft`, which serves the cache, so a refresh control that took the default would be a control that did nothing and said nothing. `cachedAt` and `stale` are what make cached and fresh look different.",
    },
    {
      name: "announcement",
      type: "{ key, values, nonce } | null",
      description:
        "What to say in the grid's live region — the outcome of a save the grid does not perform. One region and not two: an operator with two polite regions hears them in whatever order the browser settles on, and this one contradicts the confirmation before it. useArrangement returns exactly this shape.",
    },
    {
      name: "range",
      type: "DashboardRange",
      description:
        "The day window the figures are for — 7, 30 or 90, because that is the endpoint's enum and anything else clamps to 30 server-side. Stated above the grid whether or not it can be changed: a number with no window is not a measurement, the same argument cachedAt won for a number with no age.",
    },
    {
      name: "onRangeChange",
      type: "(range: DashboardRange) => void",
      description:
        "Omit and the window is stated but not offered, which is the fork whose backend has no range parameter — the same rule the notification bell and the arrange controls follow.",
    },
    {
      name: "freshness",
      type: '"card" | "board"',
      description:
        'Where a figure\'s age and its refresh are said. "card" (the default) gives each card its own; "board" leaves both to the caller, who says them once above the grid. A failed card still offers to try again either way.',
    },
  ],
  example: `registerBaseWidgetKinds();\n\n<DashboardGrid\n  widgets={dashboard.widgets}\n  range={dashboard.range}\n  onRangeChange={setRange}\n  onChange={(next) => saveLayout(layoutOf(next))}\n  onRefresh={(key, mode) => resolveWidget(key, { range, refresh: mode })}\n/>`,
};
