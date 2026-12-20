import type { CatalogMeta } from "../types";

export const skeletonEntry: CatalogMeta = {
  name: "Skeleton",
  importPath: "@/components/ui/skeleton",
  sourcePath: "src/components/ui/skeleton.tsx",
  kind: "primitive",
  summary: "A placeholder shaped like the content that is coming.",
  whenNotToUse:
    "For a region already showing a value that is refreshing — replacing it destroys the information the operator came for. That is InlineRefresh. It renders a <span> drawn as a block rather than a <div>, so it may stand anywhere text is coming — a crumb, a label, a heading — without putting a block element in a phrasing parent; size it with the same classes as before.",
  keywords: ["loading", "placeholder", "shimmer", "first load", "ghost"],
  skills: ["loading-and-feedback", "component-standards"],
  related: ["Spinner", "Section", "InlineRefresh"],
  // Two ways of saying "coming". The shimmer's band runs in the reading
  // direction, so the rtl half of the matrix sweeps from the right.
  variants: { animation: ["pulse", "shimmer"] },
  states: ["default"],
  props: [
    {
      name: "className",
      type: "string",
      description: "Shape it like the content: copy the real markup and swap the text for this.",
    },
    {
      name: "animation",
      type: '"pulse" | "shimmer"',
      default: '"pulse"',
      description:
        "One per screen — a pulse beside a shimmer reads as two different kinds of wait. Both stop under reduced motion and leave the placeholder standing.",
    },
  ],
  example: `<div className="flex gap-3">\n  <Skeleton className="h-11 w-11 rounded-control" />\n  <Skeleton className="h-4 w-32" />\n</div>`,
};
