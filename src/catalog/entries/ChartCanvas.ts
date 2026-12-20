import type { CatalogMeta } from "../types";

export const chartCanvasEntry: CatalogMeta = {
  name: "ChartCanvas",
  importPath: "@/components/ui/chart-canvas",
  sourcePath: "src/components/ui/chart-canvas.tsx",
  kind: "composed",
  summary: "A line, area, bar or sparkline drawn entirely from the token layer.",
  whenNotToUse:
    "For a handful of numbers a table shows better, and for a single value against its range — that is Gauge. A chart with three points is a table somebody drew.",
  keywords: ["chart", "graph", "line", "bar", "area", "sparkline", "trend", "series", "plot"],
  skills: ["dataviz", "performance-budget", "a11y-rtl", "i18n"],
  related: ["Gauge", "DashboardGrid", "NumberValue", "EmptyState"],
  variants: { kind: ["line", "area", "bar", "sparkline"] },
  states: ["default", "loading", "empty"],
  props: [
    {
      name: "highlight",
      type: "{ index: number; label: string }",
      description:
        "One category drawn distinctly — a dashed guide carrying the label as text, so never colour alone — and named the same way in the hidden table. Ignored on a sparkline. The value axis is compact on its own; the tooltip and the table keep full figures.",
    },
    {
      name: "series",
      type: "readonly (ChartSeries & { tone?: SeriesTone })[]",
      required: true,
      description:
        "Six is the ceiling and the seventh throws rather than wrapping the palette, because two series in one colour is a chart that lies. `tone` names meaning — a danger series is red wherever it sits in the array, and it does not consume a categorical slot.",
    },
    {
      name: "categories",
      type: "readonly string[]",
      required: true,
      description:
        "Already formatted for the axis. The chart never touches Intl itself; format.ts owns every number and date on screen.",
    },
    {
      name: "baseline",
      type: "{ min: number; label: string }",
      description:
        "A truncated axis needs saying so, which is why the label travels with the number. Bars ignore it: the ratio is the only thing a bar communicates and truncating it misrepresents that.",
    },
    {
      name: "empty",
      type: "boolean",
      description:
        "Chart-shaped rather than a spinner in a rectangle — the frame stays and the plot is missing, which reads as nothing to draw rather than something broke.",
    },
  ],
  example: `<ChartCanvas\n  kind="line"\n  title={t("requestsPerWeek")}\n  series={[{ name: t("requests"), data }, { name: t("errors"), data: errors, tone: "danger" }]}\n  categories={weeks.map((week) => formatDay(week, { locale, style: "short" }))}\n/>`,
};
