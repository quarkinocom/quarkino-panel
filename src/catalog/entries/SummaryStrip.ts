import type { CatalogMeta } from "../types";

export const summaryStripEntry: CatalogMeta = {
  name: "SummaryStrip",
  importPath: "@/components/ui/summary-strip",
  sourcePath: "src/components/ui/summary-strip.tsx",
  kind: "composed",
  summary: "The band of figures above a list, each one a reading the server already resolved.",
  whenNotToUse:
    "For a screen somebody arranges. DashboardGrid reorders, resizes and persists a layout because PUT /admin/dashboard/layout exists for it; a strip is fixed and belongs to one list. And past about six figures it has stopped being a strip — nothing is prominent, and what is wanted is a dashboard.",
  keywords: [
    "summary",
    "strip",
    "metrics",
    "figures",
    "totals",
    "stats",
    "kpi",
    "cards",
    "above the list",
    "aggregates",
  ],
  skills: ["analytics", "dataviz", "component-standards", "data-layer", "responsive", "a11y-rtl"],
  related: ["DashboardGrid", "Gauge", "NumberValue", "Section", "DataTable", "EmptyState"],
  variants: { scope: ["query", "all"] },
  states: ["default", "loading", "empty", "zero", "error", "partial", "minimal", "long"],
  props: [
    {
      name: "figures",
      type: "readonly SummaryFigure[]",
      required: true,
      description:
        "Already resolved by the server. analytics: the panel reports, it does not compute — no figure here is summed from the rows on screen, which would be a figure about the page rather than about the list and would change when the operator turned to page two. A figure that failed carries error: true and degrades its own card; one the server did not resolve carries value: null, which is neither a zero nor a failure. An empty array renders nothing at all rather than an empty strip, so a fork can put this beside every list and get one only where the backend sent aggregates.",
    },
    {
      name: "scope",
      type: '"query" | "all"',
      required: true,
      description:
        "Whether the figures follow the list's query, rendered as a visible sentence. Required with no default because backends sit on both sides of it: Quarkino's only list-level aggregate arrives with the page and takes the same parameters as the rows, while a summary endpoint may take no query parameters at all — so any default would be silently wrong for one of them.",
    },
    {
      name: "label",
      type: "string",
      required: true,
      description:
        "Already translated. Names the region, so a strip is something a screen reader can reach by landmark rather than a run of unlabelled cards.",
    },
    {
      name: "status",
      type: '"loading" | "empty" | "error" | "ready"',
      default: '"ready"',
      description:
        "The request's own state, through Section. partial is deliberately not accepted: it is derived from the figures, because the caller has already said which ones failed and asking twice is how two answers drift apart.",
    },
    {
      name: "empty",
      type: "React.ReactNode",
      description:
        "Empty is the query matching nothing, so the node that belongs here is the one that clears the filters. Section will not invent it — a region told it is empty and given no way forward throws in development.",
    },
    {
      name: "onRetry",
      type: "() => void",
      description:
        "Re-resolves the whole strip, never one figure. DashboardGrid can refresh one tile because Quarkino has GET /admin/dashboard/widgets/{key}; neither backend has anything equivalent for a list summary, so a per-figure retry would be a control with nothing behind it.",
    },
  ],
  example: `<SummaryStrip
  label={t("summary")}
  scope="query"
  figures={summary.figures}
  status={summary.status}
  errorMessage={summary.error?.message}
  onRetry={summary.refetch}
  empty={<EmptyState title={t("noMatches")} action={<Button onClick={clearFilters}>{t("clearFilters")}</Button>} />}
/>`,
};
