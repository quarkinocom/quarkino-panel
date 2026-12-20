import type { CatalogMeta } from "../types";

export const errorStateEntry: CatalogMeta = {
  name: "ErrorState",
  importPath: "@/components/ui/error-state",
  sourcePath: "src/components/ui/error-state.tsx",
  kind: "primitive",
  summary: "A failed, missing or refused request, kept distinct from each other.",
  whenNotToUse:
    "For a field a person typed wrong. That belongs beside the field, through FormField — a page-level panel makes the user hunt for which input it meant.",
  keywords: ["error", "404", "403", "not found", "forbidden", "denied", "retry", "failed"],
  skills: ["ux", "component-standards", "data-layer", "security-review", "a11y-rtl"],
  related: ["EmptyState", "Section", "Alert", "Toast"],
  variants: { kind: ["error", "not-found", "forbidden"] },
  states: ["default", "minimal", "long"],
  props: [
    {
      name: "kind",
      type: '"error" | "not-found" | "forbidden"',
      default: '"error"',
      description:
        "Three statuses meaning three things. Only the first is worth retrying, which is why the other two make onRetry a type error.",
    },
    {
      name: "message",
      type: "ReactNode",
      description:
        "The normalised AppError.message. The adapter has already stripped the backend's stack trace; putting a raw exception here puts it back.",
    },
    {
      name: "requestId",
      type: "string",
      description:
        "Shown isolated and left-to-right, because it is a Latin identifier someone will paste into a support thread.",
    },
    {
      name: "onRetry",
      type: "() => void",
      description:
        "Generic errors only. A retry on a 403 asks the same question and gets the same answer.",
    },
  ],
  example: `<ErrorState message={error.message} requestId={error.requestId} onRetry={refetch} />`,
};
