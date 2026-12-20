import type { CatalogMeta } from "../types";

export const decisionQueueEntry: CatalogMeta = {
  name: "DecisionQueue",
  importPath: "@/components/ui/decision-queue",
  sourcePath: "src/components/ui/decision-queue.tsx",
  kind: "composed",
  summary:
    "A worklist of decisions taken one item at a time: the context to decide on, a reason where the outcome needs one, and the queue moving on while each decision is sent. What failed stays listed first, with a retry.",
  whenNotToUse:
    "Not BulkActionBar, which runs one action over a selection and takes no decision per record. Not RecordActions, a menu on one row, and not ConfirmDialog, which asks before something irreversible. Not an inbox where items change status, reply and stay: a decision takes an item out of the queue. It fetches nothing and hides nothing by capability: the server scoped the list to what this operator may decide, and a refused decision is that item's failure.",
  keywords: [
    "approval queue",
    "moderation",
    "review queue",
    "approve reject",
    "worklist",
    "decide",
    "approve",
    "reject",
    "moderate",
    "review",
    "recertify",
  ],
  skills: ["ux", "operator-experience", "component-standards", "a11y-rtl", "loading-and-feedback"],
  related: ["BulkActionBar", "ConfirmDialog", "Progress", "EmptyState", "ErrorState"],
  variants: {
    outcomes: ["two", "three"],
  },
  states: ["default", "loading", "empty", "error", "confirmed", "partial"],
  undemonstrated: {
    partial:
      "Reached only by deciding: a decision the server refused while others went through. The default cell refuses its second item once, so pressing through it shows the failure listed first with a retry, and e2e/decision-queue.spec.ts drives exactly that.",
  },
  props: [
    {
      name: "outcomes",
      type: "readonly DecisionOutcome[]",
      description:
        'Declared with `defineOutcomes`: value, label, tone (`accept`, `refuse`, `neutral`), `reason: "required" | "optional"` and an optional `maxLength`. A required reason is a `string` in the resolver\'s `Decision` type.',
    },
    {
      name: "items",
      type: "readonly DecisionItem[] | undefined",
      description:
        "The page the server answered, `undefined` while loading. An item may arrive `decided`, and is counted rather than offered again.",
    },
    {
      name: "decide",
      type: "(decision: Decision<Os>, signal: AbortSignal) => Promise<unknown>",
      description:
        "Sends one decision. A rejection is that item's failure, shown with the error's own message and a retry that sends the same outcome and reason.",
    },
    {
      name: "renderItem",
      type: "(item) => ReactNode",
      description:
        "The context to decide on, drawn by the caller, so a decision needs no other page.",
    },
    {
      name: "total",
      type: "number",
      description:
        "The server's count of the whole worklist, where it sends one. The progress bar measures against it.",
    },
    {
      name: "error",
      type: "AppError | null",
      description: "The list itself failed. A 403 or 404 is drawn as what it is, with no retry.",
    },
    {
      name: "onReload",
      type: "() => void",
      description:
        "Asks the server again: the retry after an error, and checking for more once the page is done.",
    },
    { name: "label", type: "string", description: "Names the queue and its progress bar." },
  ],
  example: `const outcomes = defineOutcomes([
  { value: "approve", label: t("approve"), tone: "accept", reason: "optional" },
  { value: "reject", label: t("reject"), tone: "refuse", reason: "required", maxLength: 1000 },
] as const);

<DecisionQueue
  label={t("queue")}
  items={query.data?.items}
  total={query.data?.total}
  error={query.error}
  outcomes={outcomes}
  decide={({ itemId, outcome, reason }, signal) => api.decide(itemId, outcome, reason, signal)}
  renderItem={(item) => <ItemSummary item={item} />}
  onReload={() => query.refetch()}
/>`,
};
