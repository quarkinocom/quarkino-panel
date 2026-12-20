import type { CatalogMeta } from "../types";

export const sectionEntry: CatalogMeta = {
  name: "Section",
  importPath: "@/components/ui/section",
  sourcePath: "src/components/ui/section.tsx",
  kind: "layout",
  summary: "One region and every state it can be in, with aria-busy.",
  whenNotToUse:
    "Per page, never. Its whole reason is that one slow region must not hold the rest of the screen.",
  keywords: ["states", "loading", "empty", "error", "region", "five states"],
  skills: ["loading-and-feedback", "component-standards", "data-layer"],
  related: ["Skeleton", "Alert"],
  variants: {},
  states: ["loading", "empty", "zero", "error", "partial", "default"],
  props: [
    {
      name: "status",
      type: '"loading" | "error" | "empty" | "partial" | "ready"',
      required: true,
      description:
        "The five states component-standards requires. What replaces a skeleton that was on screen fades in over 150ms; an answer quicker than the 200ms threshold never drew one and arrives at once.",
    },
    {
      name: "requestId",
      type: "string",
      description: "A backend may return one; quoting it is how a user gets helped.",
    },
    { name: "onRetry", type: "() => void", description: "Offered on the error state." },
  ],
  example: `<Section status={status} skeleton={<SkeletonText />} onRetry={refetch}>\n  {children}\n</Section>`,
};
