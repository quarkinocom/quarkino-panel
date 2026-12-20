import type { CatalogMeta } from "../types";

export const inlineRefreshEntry: CatalogMeta = {
  name: "InlineRefresh",
  importPath: "@/components/ui/inline-refresh",
  sourcePath: "src/components/ui/inline-refresh.tsx",
  kind: "primitive",
  summary: "A value being re-fetched while it stays on screen.",
  whenNotToUse:
    "For a region loading for the first time there is no stale value to keep, so use a Skeleton.",
  keywords: ["refresh", "polling", "updating", "live", "metric"],
  skills: ["loading-and-feedback"],
  related: ["Skeleton", "Spinner"],
  variants: {},
  states: ["default", "loading"],
  props: [
    {
      name: "refreshing",
      type: "boolean",
      required: true,
      description: "The old value stays visible, dimmed, with a spinner beside it.",
    },
    {
      name: "announcement",
      type: "string",
      description: "Announced politely when the new value lands.",
    },
  ],
  example: `<InlineRefresh refreshing={refreshing}>{count}</InlineRefresh>`,
};
