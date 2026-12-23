import type { CatalogMeta } from "../types";

export const statusChipEntry: CatalogMeta = {
  name: "StatusChip",
  importPath: "@/components/ui/status-chip",
  sourcePath: "src/components/ui/status-chip.tsx",
  kind: "primitive",
  summary: "One state of a record, as a tone, a word and a shape.",
  whenNotToUse:
    "For a count or a category. A Badge labels a thing; a chip says where a record has got to, which is why its tones are a state machine's and not a palette's.",
  keywords: ["status", "state", "chip", "pill", "badge", "tone", "lifecycle", "stage"],
  skills: ["ux", "component-standards", "a11y-rtl", "design-system"],
  related: ["Badge", "StatusSteps", "Alert"],
  variants: {
    tone: ["neutral", "info", "progress", "success", "warning", "danger"],
    size: ["sm", "md"],
    // `animated` draws a button that advances the chip to the next tone, so
    // the cross-fade can be tried: it happens between two renders, and a still
    // has only one.
    changes: ["static", "animated"],
  },
  states: ["default", "long"],
  props: [
    {
      name: "tone",
      type: '"neutral" | "info" | "progress" | "success" | "warning" | "danger"',
      required: true,
      description:
        "Semantic, never a domain word — the same six carry a build, a case and a payout. Required with no default, so a forgotten tone cannot render “Failed” in grey.",
    },
    {
      name: "children",
      type: "ReactNode",
      required: true,
      description: "The word, already translated. The base supplies none.",
    },
    {
      name: "animateChanges",
      type: "boolean",
      default: "false",
      description:
        "Cross-fade the word and glyph over 150ms when the status changes in place, holding the wider word's width so nothing beside it moves. Never on the first render, never announced — a chip in a table that announced itself would speak on every poll — and opacity only, so reduced motion loses nothing. The word must be text for a change of word alone to count.",
    },
    {
      name: "wrap",
      type: "boolean",
      default: "false",
      description:
        "A phrase rather than a word — a note under a figure — wraps onto a second line instead of being cut with an ellipsis. Not with animateChanges.",
    },
  ],
  example: `<StatusChip tone="progress">{t("status.running")}</StatusChip>`,
};
