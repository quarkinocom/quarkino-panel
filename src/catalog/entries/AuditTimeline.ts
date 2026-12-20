import type { CatalogMeta } from "../types";

export const auditTimelineEntry: CatalogMeta = {
  name: "AuditTimeline",
  importPath: "@/components/ui/audit-timeline",
  sourcePath: "src/components/ui/audit-timeline.tsx",
  kind: "composed",
  summary: "Who changed what, when, and from what to what — over normalised events.",
  whenNotToUse:
    "For a live stream of lines. That is LogTail: a log is read as it arrives and dropped from the head, while a history is read backwards and every row matters.",
  keywords: ["audit", "history", "timeline", "changes", "activity", "trail", "who", "revisions"],
  skills: ["ux", "user-experience", "operator-experience", "a11y-rtl", "i18n"],
  related: ["DiffViewer", "RelativeTime", "LogTail", "EmptyState", "StatusSteps"],
  variants: {},
  states: ["default", "loading", "empty", "long"],
  props: [
    {
      name: "events",
      type: "readonly AuditEvent[]",
      required: true,
      description:
        "Already normalised, which is the load-bearing decision: Quarkino has two audit surfaces answering different questions — an audit log with no values, and a per-record history with values per field. An event with no changes renders as a line, which is what an audit-log row is rather than a degraded case.",
    },
    {
      name: "onLoadMore",
      type: "() => void",
      description:
        "Pagination belongs to the caller: Quarkino's history takes page/pageSize, and a keyset-paginated log takes neither. Those cannot be one prop. The timeline owns the half that is its own — windowing past 100 rows.",
    },
  ],
  example: `<AuditTimeline events={events} onLoadMore={fetchNextPage} loadingMore={isFetching} />`,
};
