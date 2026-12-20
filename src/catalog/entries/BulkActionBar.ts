import type { CatalogMeta } from "../types";

export const bulkActionBarEntry: CatalogMeta = {
  name: "BulkActionBar",
  importPath: "@/components/ui/bulk-actions",
  sourcePath: "src/components/ui/bulk-actions.tsx",
  kind: "composed",
  summary: "What to do with a selection, and which records it worked on.",
  whenNotToUse:
    "For one record. A bar that appears over a selection of one is a slower route to the button already on that row.",
  keywords: ["bulk", "batch", "selection", "multi-select", "partial success", "dry run", "actions"],
  skills: ["ux", "operator-experience", "component-standards", "data-layer", "a11y-rtl"],
  related: ["DataTable", "ConfirmDialog", "StatusChip", "Checkbox"],
  variants: {},
  states: ["default", "empty", "partial", "long"],
  props: [
    {
      name: "count",
      type: "number",
      required: true,
      description:
        "Across every page the selection came from. Zero renders nothing — the bar appearing is the feedback that a selection exists.",
    },
    {
      name: "countOnPage",
      type: "number",
      description:
        "How many are visible. When fewer than `count`, the bar says so — an operator must never believe they are acting only on what they can see.",
    },
    {
      name: "actions",
      type: "readonly BulkAction[]",
      required: true,
      description:
        "Capability-filtered by the server; `label` is server text, already localised. Empty is a state and says so, because no buttons reads as a broken page.",
    },
    {
      name: "subject",
      type: "(count: number) => string",
      required: true,
      description:
        "Names what is being acted on, in the caller's words. The one string here the base cannot supply — a subject is product vocabulary.",
    },
    {
      name: "onRun",
      type: "(action, options) => Promise<BulkResult>",
      required: true,
      description:
        "One POST for Quarkino; many requests reduced by collectBulkResults for a backend with no bulk endpoint. The bar cannot tell.",
    },
  ],
  example: `<BulkActionBar\n  count={selected.size}\n  countOnPage={onThisPage}\n  actions={actions}\n  subject={(n) => t("records", { count: n })}\n  onRun={(action, options) => runBulk(action.action, [...selected], options)}\n  onClear={() => setSelected(new Set())}\n/>`,
};
