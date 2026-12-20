import type { CatalogMeta } from "../types";

export const tooltipEntry: CatalogMeta = {
  name: "Tooltip",
  importPath: "@/components/ui/tooltip",
  sourcePath: "src/components/ui/tooltip.tsx",
  kind: "primitive",
  summary: "A short hint on hover, focus, or tap.",
  whenNotToUse:
    "Never for information the operator needs. It is optional by construction — brief, easy " +
    "to miss, and on a phone it exists only because this one also opens on tap. The tone is " +
    "the same bargain one step further in: a fill is invisible to a screen reader and " +
    "ambiguous to a colour-blind reader, so a danger tooltip whose words do not say what is " +
    "wrong has said nothing at all. And a hint that needs a heading and a paragraph has " +
    "stopped being a hint — that is Hint beside the control, or a Popover the operator can " +
    "keep open and read at their own pace.",
  keywords: ["hint", "hover", "help", "label", "explain", "warning", "danger"],
  skills: ["a11y-rtl", "responsive", "ux"],
  related: ["HoverCard", "Popover", "Hint"],
  variants: { tone: ["neutral", "warning", "danger"] },
  states: ["default", "long"],
  /**
   * The whole component is behind the pointer, which is why the gesture had to
   * exist.
   *
   * `overlay` reached every surface a *press* opens and none that a pointer
   * resting opens, so `/catalog/Tooltip` was one button under one heading and
   * nothing in this repository had ever rendered what is inside the bubble.
   * Both axes are declared because this entry varies on both: `long` is a
   * second layout that lives in the surface, and the three tones are three
   * fills of the same surface — the shape `Toast` has and the reason
   * `variantBorne` exists.
   */
  overlay: { open: "hover", states: ["long"], variantBorne: "default" },
  props: [
    {
      name: "side",
      type: '"block-start" | "block-end" | "inline-start" | "inline-end"',
      default: '"block-start"',
      description:
        "Which edge of the trigger the bubble sits on, logically. Radix mirrors align under " +
        "DirectionProvider and leaves side alone, so a physical side handed straight through " +
        "opens off the wrong edge of its trigger in Persian, silently. The direction is read " +
        "from the trigger's own computed style rather than from the provider, so a preview " +
        "that flips one cell flips with it.",
    },
    {
      name: "tone",
      type: '"neutral" | "warning" | "danger"',
      default: '"neutral"',
      description:
        "How much weight the hint carries. Three rather than the six StatusChip declares: a " +
        "tone earns its place only by changing what the hint is for — a caution about what " +
        "the control will do, or why it will refuse — and an outcome is a Toast. The fill " +
        "and its arrow move together, and the ink is --color-on-* rather than white, because " +
        "no step of any status family carries both white and near-black.",
    },
    {
      name: "title",
      type: "React.ReactNode",
      description:
        "A first line above the sentence. Its presence is what switches the bubble to the " +
        "wider layout. Nothing in the bubble is ever drawn at partial opacity — the " +
        "hierarchy is weight and the glyph, because 80% of --color-on-danger is under AA.",
    },
    {
      name: "icon",
      type: "React.ReactNode",
      description:
        "A glyph beside the title, and the only part of a tone a colour-blind reader gets. " +
        "Absent without a title — it has nothing to sit by.",
    },
    {
      name: "sideOffset",
      type: "number",
      default: "6",
      description: "Gap between trigger and bubble.",
    },
    {
      name: "collisionPadding",
      type: "number",
      default: "8",
      description:
        "How close to the viewport edge the bubble may come — the same 8 every menu here " +
        "stops at. It is half the answer: a popper shifts along its alignment axis only, so " +
        "an inline side on a narrow screen is neither shifted back nor flipped, and the " +
        "bubble is capped to --radix-popper-available-width instead. Measured at 375px " +
        "before the cap: 190px of a 320px bubble off the edge, and the sideways-scroll gate " +
        "could not see it, because a fixed box does not lengthen the document.",
    },
  ],
  example: `<Tooltip>\n  <TooltipTrigger asChild><Button aria-label="Archive">…</Button></TooltipTrigger>\n  <TooltipContent tone="danger" side="inline-end">Archived items cannot be restored</TooltipContent>\n</Tooltip>`,
};
