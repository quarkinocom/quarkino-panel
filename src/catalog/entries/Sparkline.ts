import type { CatalogMeta } from "../types";

export const sparklineEntry: CatalogMeta = {
  name: "Sparkline",
  importPath: "@/components/ui/sparkline",
  sourcePath: "src/components/ui/sparkline.tsx",
  kind: "primitive",
  summary: "A trend in the space of a table cell, drawn without a chart library.",
  whenNotToUse:
    "Anywhere a reader will interrogate the series rather than glance at it, ChartCanvas is the answer and its sparkline kind is the same form with a hover tooltip, an entry animation, several series and a full hidden data table. The reason there are two is measured: ApexCharts is 149.8 KB gzipped in the largest chunk this repo has, dynamic()-imported so a chart-free route pays nothing, and a list route with a trend column would pay it for every page and then run one chart instance per row. For a value against a target rather than a series over time, that is Gauge; for how far a task has got, Progress.",
  keywords: [
    "sparkline",
    "trend in a cell",
    "tiny chart",
    "line without axes",
    "series in a table",
    "mini graph",
    "over time",
    "direction of travel",
    "trend",
    "chart",
    "graph",
  ],
  skills: ["dataviz", "performance-budget", "a11y-rtl", "i18n"],
  related: ["ChartCanvas", "Gauge", "Progress", "NumberValue", "MissingValue"],
  variants: {
    tone: ["primary", "info", "success", "warning", "danger", "neutral"],
  },
  states: ["default", "zero", "empty"],
  props: [
    {
      name: "label",
      type: "string",
      required: true,
      description:
        "What is being plotted, already translated. It is not drawn — it is the subject of the reading a screen reader gets, because a picture of a line is not readable and dataviz names the missing alternative as the most common finding in a real audit.",
    },
    {
      name: "points",
      type: "readonly number[]",
      required: true,
      description:
        "The series, oldest first. An empty array is a record with nothing recorded yet and renders as a stated absence rather than an empty box. The vertical scale is the series' own range rather than zero to its maximum: a line may do that where the variation is the subject, on condition the axis says so, and a sparkline has no axis — so the condition is met by printing the first and last values instead.",
    },
    {
      name: "tone",
      type: '"primary" | "info" | "success" | "warning" | "danger" | "neutral"',
      default: '"primary"',
      description:
        "Meaning, not position. A trend the reader is being warned about is danger whatever column it is in — never a palette index deciding what a series means.",
    },
    {
      name: "unit",
      type: "string",
      description:
        "An ISO currency code for the reading. The numbers go through src/lib/format.ts either way.",
    },
  ],
  example: `<Sparkline label={t("column.trend")} points={row.weekly} tone="success" />`,
};
