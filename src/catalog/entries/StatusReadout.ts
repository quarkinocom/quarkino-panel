import type { CatalogMeta } from "../types";

export const statusReadoutEntry: CatalogMeta = {
  name: "StatusReadout",
  importPath: "@/components/ui/status-readout",
  sourcePath: "src/components/ui/status-readout.tsx",
  kind: "primitive",
  summary: "A status glyph that expands into the readings behind it.",
  whenNotToUse:
    "It does not portal — the trigger and the panel have to share one filtered layer for the expansion to work at all — so an ancestor that hides its overflow clips it. Inside a ScrollArea, a TableScroll or a Window, use HoverCard. A hint about a control is a Tooltip; a preview of a record is a HoverCard; something with a heading and its own actions is a Popover.",
  keywords: [
    "status detail",
    "health indicator",
    "at a glance",
    "expanding tooltip",
    "metrics peek",
    "key value on hover",
    "gooey",
    "morph",
    "health",
    "status",
  ],
  skills: ["component-standards", "a11y-rtl", "design-system", "loading-and-feedback"],
  related: ["StatusChip", "Tooltip", "HoverCard", "Gauge"],
  variants: {
    side: ["block-start", "block-end", "inline-start", "inline-end"],
  },
  states: ["default", "hover", "focus-visible", "long"],
  props: [
    {
      name: "items",
      type: "StatusReadoutItem[]",
      required: true,
      description:
        "The rows, as a description list. Each carries a key, a label, a value and an optional tone; the label and the value arrive already translated and already formatted, because only the caller knows whether a duration belongs in milliseconds or in a sentence.",
    },
    {
      name: "label",
      type: "string",
      required: true,
      description:
        "The trigger's accessible name. Required with no default, for the reason StatusChip's tone is: a default here ships an unlabelled control that passes every check which only counts attributes.",
    },
    {
      name: "tone",
      type: '"neutral" | "info" | "progress" | "success" | "warning" | "danger"',
      default: '"neutral"',
      description:
        "The one fact the closed state carries. It picks the trigger's glyph from StatusChip's six shapes, so the state reads while the panel is still shut and a failure here is the same shape as a failure in a table cell.",
    },
    {
      name: "side",
      type: '"block-start" | "block-end" | "inline-start" | "inline-end" | "auto"',
      default: '"block-start"',
      description:
        "Which way the panel opens, named logically: inline-start is the left in English and the right in Persian. auto measures the room around the trigger and picks; a named side that does not fit falls back to its opposite, then to whichever has the most room.",
    },
    {
      name: "icon",
      type: "ReactNode",
      description: "Replaces the tone glyph in the trigger.",
    },
  ],
  example: `<StatusReadout\n  label={t("show-status-detail")}\n  tone="success"\n  items={[{ key: "latency", label: t("latency"), value: formatNumber(24, locale) }]}\n/>`,
};
