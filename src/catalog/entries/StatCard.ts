import type { CatalogMeta } from "../types";

export const statCardEntry: CatalogMeta = {
  name: "StatCard",
  importPath: "@/components/ui/stat-card",
  sourcePath: "src/components/ui/stat-card.tsx",
  kind: "primitive",
  summary:
    "One figure in a card — money in minor units, a compact number with the exact one for a screen reader, and a neutral change beside it.",
  whenNotToUse:
    "A grid of figures is DashboardGrid, which owns the layout, the sizes, per-widget failure and refresh; it draws its stats through this card's StatFigure. The change is deliberately not coloured: up is not good for latency, refunds or churn, and nothing here knows which metric it holds — a fork that wants colour needs a server that says which way is good. A figure somebody will act on to the cent belongs in a table or a field, not a compact card.",
  keywords: ["stat", "metric", "kpi", "figure", "number card", "statistic", "delta"],
  skills: ["dataviz", "analytics", "component-catalog"],
  related: ["DashboardGrid", "NumberValue", "Card", "SummaryStrip"],
  variants: { format: ["count", "money", "percent"] },
  states: ["default", "loading", "empty", "zero", "long"],
  props: [
    {
      name: "value",
      type: "number | null",
      required: true,
      description:
        "Money is in the currency's smallest unit, as both backends send it. null is no figure — a dash with a spoken reason — which is not zero and does not look like it.",
    },
    {
      name: "delta · deltaLabel",
      type: "number · string",
      description:
        'The change in the same unit, and the server\'s word for it. deltaLabel "new" makes it a count of new things, signed and with no arrow. Never coloured by sign.',
    },
    {
      name: "second",
      type: "number | null",
      description:
        "A second count drawn after the first as value / second, left to right in either direction so the first stays first: two halves of one total. null is a dash.",
    },
    {
      name: "chip",
      type: "{ label: string; tone: StatusTone }",
      description:
        "A word under the figure as a StatusChip: what it means, or why it wants a look. Show it when it says something; a warning chip over a zero is a false alarm.",
    },
    {
      name: "figure",
      type: "ReactNode",
      description:
        "A figure that is not a number — a time, a name — drawn instead of value, which then only sizes the row.",
    },
    {
      name: "deltaPercent · deltaTone",
      type: "number · StatusTone",
      description:
        "The change as a fraction the server sent (0.124 is +12.4%), drawn as a signed chip in place of delta. Never derived from delta and value. The tone is neutral unless the caller knows from the server which way is good.",
    },
    {
      name: "StatFigure",
      type: "component",
      description: "The same body without the card, for a box that already has one.",
    },
  ],
  example: `<StatCard label={t("balance")} value={balanceMinor} currency="USD" delta={-12000} deltaLabel={t("vs-last-week")} />`,
};
