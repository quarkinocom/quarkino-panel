import type { CatalogMeta } from "../types";

export const sheetEntry: CatalogMeta = {
  name: "Sheet",
  importPath: "@/components/ui/sheet",
  sourcePath: "src/components/ui/sheet.tsx",
  kind: "primitive",
  summary: "A panel that slides in from an edge.",
  whenNotToUse:
    "A short question is a Modal. A sheet earns its edge by carrying a lot — filters, a full navigation tree, a detail form. Content longer than the panel belongs in a SheetBody with `scroll`, never straight in the panel: it caps at 90dvh and has no overflow of its own, so anything taller is drawn past the edge it slid in from. And the drag handle is an enhancement, not the way out — a keyboard cannot perform a gesture, so Escape and the close button are what actually dismiss it. SheetFooter is for actions and the figures they are about; anything a reader has to scroll through is the body's, because a footer does not scroll. The panel has no width prop: it is 320px on an inline side, capped at 85dvw, and a fork that needs another number passes a className rather than the base growing a size axis with no caller.",
  keywords: [
    "drawer",
    "panel",
    "slide",
    "filters",
    "bottom sheet",
    "side",
    "swipe",
    "drag to dismiss",
    "grab handle",
    "scroll divider",
    "footer summary",
    "totals",
  ],
  skills: ["responsive", "a11y-rtl", "component-standards"],
  related: ["Modal", "Popover"],
  variants: { side: ["bottom", "top", "start", "end"] },
  states: ["default", "long"],
  overlay: {
    open: "click",
    states: ["long"],
  },
  props: [
    {
      name: "side",
      type: '"bottom" | "top" | "start" | "end"',
      default: '"bottom"',
      description: "start and end follow reading direction; only top and bottom are physical.",
    },
    {
      name: "title",
      type: "string",
      required: true,
      description: "A sheet with no accessible name announces as “dialog”.",
    },
    {
      name: "closeLabel",
      type: "string",
      required: true,
      description: "The close button is icon-only and needs a name.",
    },
    {
      name: "SheetBody scroll",
      type: "boolean",
      default: "false",
      description:
        "Takes the leftover height and scrolls, so the handle, the header and the footer stay put. Without it a long sheet draws past its own edge — which is what filter-bar.tsx did before. With it, the body also draws a divider on whichever edge has content out of view: the block-start one whenever it has been scrolled, and the block-end one only where no footer is already drawing that line.",
    },
    {
      name: "SheetFooter layout",
      type: '"end" | "fill"',
      default: '"end"',
      description:
        "How the actions are arranged — end gathers them on the trailing edge, fill spans them equally, which is what a phone wants. It arranges the actions only, so a summary above them is not turned into a column beside them. Carries the block-end safe-area inset itself.",
    },
    {
      name: "SheetFooter summary",
      type: "ReactNode",
      description:
        "Pinned above the actions and outside whatever layout does. What the actions are about — a count, a total, what a filter would leave. Usually a SheetSummary.",
    },
    {
      name: "SheetSummary items",
      type: "{ label, value, emphasis? }[]",
      required: true,
      description:
        "Rendered as a real <dl>, with tabular-nums on the values. emphasis draws the line the others add up to above its own rule. Format the values through src/lib/format.ts — the base writes no currency symbol and no Latin digit.",
    },
  ],
  example: `<Sheet>\n  <SheetTrigger asChild><Button>Filters</Button></SheetTrigger>\n  <SheetContent side="end" title="Filters" closeLabel="Close">\n    <SheetBody scroll>…</SheetBody>\n    <SheetFooter\n      layout="fill"\n      summary={<SheetSummary items={[{ label: t("matching"), value: count, emphasis: true }]} />}\n    >\n      <Button variant="outline">Clear</Button>\n      <Button>Apply</Button>\n    </SheetFooter>\n  </SheetContent>\n</Sheet>`,
};
