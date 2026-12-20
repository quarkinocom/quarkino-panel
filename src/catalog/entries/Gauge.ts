import type { CatalogMeta } from "../types";

export const gaugeEntry: CatalogMeta = {
  name: "Gauge",
  importPath: "@/components/ui/gauge",
  sourcePath: "src/components/ui/gauge.tsx",
  kind: "primitive",
  summary: "One value against its range, with the target it is being judged by.",
  whenNotToUse:
    "For a number with no range behind it. A quantity that cannot be over or under anything is NumberValue, and a dial around it adds a ceiling that does not exist.",
  keywords: ["gauge", "meter", "progress", "quota", "usage", "bullet", "target", "limit"],
  skills: ["dataviz", "a11y-rtl", "component-standards"],
  related: ["ChartCanvas", "NumberValue", "StatusChip"],
  variants: { tone: ["primary", "info", "success", "warning", "danger", "neutral"] },
  states: ["default", "zero"],
  props: [
    {
      name: "value",
      type: "number",
      required: true,
      description:
        "Rendered as a number as well as a width. A bar with no figure encodes by length alone, which fails the same way colour alone does.",
    },
    {
      name: "target",
      type: "{ value: number; label: string }",
      description:
        "A marker rather than a colour change, so the threshold is visible whether or not the value has crossed it. This is what makes it a bullet instead of a dial.",
    },
    {
      name: "tone",
      type: "SeriesTone",
      default: '"primary"',
      description:
        "Meaning, not position — a gauge past its limit is danger wherever it sits on a page.",
    },
  ],
  example: `<Gauge\n  title={t("storageUsed")}\n  value={usage.used}\n  max={usage.quota}\n  target={{ value: usage.quota * 0.8, label: t("softLimit") }}\n  tone={usage.used > usage.quota * 0.8 ? "warning" : "primary"}\n/>`,
};
