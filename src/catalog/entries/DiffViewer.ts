import type { CatalogMeta } from "../types";

export const diffViewerEntry: CatalogMeta = {
  name: "DiffViewer",
  importPath: "@/components/ui/diff-viewer",
  sourcePath: "src/components/ui/diff-viewer.tsx",
  kind: "composed",
  summary: "One field's before and after, in whichever of three readings fits it.",
  whenNotToUse:
    "To show a current value. A diff answers what changed; a field that did not change is a description list, and dressing it as a diff invents an event.",
  keywords: ["diff", "before", "after", "change", "compare", "revision", "history"],
  skills: ["ux", "a11y-rtl", "user-experience", "component-standards"],
  related: ["AuditTimeline", "StatusChip"],
  variants: { kind: ["scalar", "structured", "text", "unrecorded"] },
  states: ["default", "partial", "overflow"],
  props: [
    {
      name: "change",
      type: "FieldChange",
      required: true,
      description:
        "Values arrive as `string | null` and nothing else, so which of the three readings a value gets is an inference this component makes — and the inference is visible rather than silent. `recorded: false` is its own rendering: “changed, values not kept” is a different fact from an empty-to-empty diff, and it is the one somebody comes asking about.",
    },
  ],
  example: `<DiffViewer change={{ field: "status", label: t("status"), before: "draft", after: "published", recorded: true, truncated: false }} />`,
};
