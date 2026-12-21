import type { CatalogMeta } from "../types";

export const statRowEntry: CatalogMeta = {
  name: "StatRow",
  importPath: "@/components/ui/stat-row",
  sourcePath: "src/components/ui/stat-row.tsx",
  kind: "composed",
  summary:
    "A row of stat cards: two to a row on a phone, the last one full width when the count is odd, never narrower than 150px, one figure size for the whole row.",
  whenNotToUse:
    "Not for the band of figures above a list: SummaryStrip carries the scope, the partial state and the server's own resolution of each figure. Not for a screen somebody arranges either; DashboardGrid reorders and persists. And one card on its own is a StatCard — a row of one is a card that has been given a wrapper for nothing.",
  keywords: [
    "stats",
    "stat cards",
    "kpi",
    "figures",
    "metrics",
    "two per row",
    "numbers",
    "row of cards",
    "totals",
  ],
  skills: ["analytics", "responsive", "component-standards", "a11y-rtl"],
  related: ["StatCard", "SummaryStrip", "DashboardGrid", "BlockGrid"],
  variants: { count: ["four", "five"] },
  states: ["default", "loading", "minimal", "long", "zero"],
  props: [
    {
      name: "items",
      type: "readonly StatRowItem[]",
      required: true,
      description:
        "One per card: { id, label, value, currency, percent, delta, deltaLabel, caption }. Money is in the currency's smallest unit, as it is for StatCard.",
    },
    {
      name: "loading",
      type: "boolean",
      required: false,
      default: "false",
      description: "Every card draws its loading shape, so the row holds its height.",
    },
  ],
  example: `<StatRow
  items={[
    { id: "paid", label: t("paid"), value: 120_000, currency: "USD" },
    { id: "open", label: t("open"), value: 9 },
    { id: "late", label: t("late"), value: 2 },
  ]}
/>`,
};
