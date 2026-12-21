import type { CatalogMeta } from "../types";

export const blockGridEntry: CatalogMeta = {
  name: "BlockGrid",
  importPath: "@/components/ui/block-grid",
  sourcePath: "src/components/ui/block-grid.tsx",
  kind: "layout",
  summary:
    "A twelve-column grid whose blocks take a span of 4, 6, 8 or 12, and stack at full width below lg.",
  whenNotToUse:
    "Not for a screen the operator arranges: DashboardGrid reorders, resizes and persists a layout, and the spans here are fixed by whoever wrote the screen. Not for a row of equal figures either — StatRow keeps its cards two to a row on a phone and never narrower than 150px, which a span cannot promise. And not for a page with one main column and one side column that is really a record: DetailShell owns that anatomy.",
  keywords: [
    "grid",
    "layout",
    "columns",
    "blocks",
    "span",
    "twelve columns",
    "page body",
    "dashboard layout",
    "two column",
    "sidebar column",
  ],
  skills: ["responsive", "component-standards", "ui"],
  related: ["DashboardGrid", "DetailShell", "StatRow", "SplitView", "Card"],
  variants: { arrangement: ["eight-four", "six-six", "four-four-four"] },
  states: ["default", "minimal", "long"],
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      required: true,
      description:
        "BlockGridItem children, one per block. The grid is one column below lg whatever the spans say.",
    },
    {
      name: "span (BlockGridItem)",
      type: "4 | 6 | 8 | 12",
      required: false,
      default: "12",
      description:
        "Twelfths of the row from lg up. Anything else is a type error rather than a guess.",
    },
  ],
  example: `<BlockGrid>
  <BlockGridItem span={8}>{/* the main block */}</BlockGridItem>
  <BlockGridItem span={4}>{/* the aside */}</BlockGridItem>
</BlockGrid>`,
};
