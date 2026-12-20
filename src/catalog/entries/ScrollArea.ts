import type { CatalogMeta } from "../types";

export const scrollAreaEntry: CatalogMeta = {
  name: "ScrollArea",
  importPath: "@/components/ui/scroll-area",
  sourcePath: "src/components/ui/scroll-area.tsx",
  kind: "primitive",
  summary: "A scrolling region whose scrollbar the design system can reach.",
  whenNotToUse:
    "Not the default. `overflow-y-auto` with the custom-scrollbar utility is lighter, and native scrolling is always the safest scrolling. Use this where the bar is part of the composition.",
  keywords: ["scroll", "overflow", "scrollbar", "pane", "log"],
  skills: ["component-standards", "a11y-rtl", "window-manager"],
  related: ["Table"],
  variants: {
    orientation: ["vertical", "horizontal", "both"],
    type: ["auto", "always", "scroll", "hover"],
    edges: ["plain", "ruled"],
  },
  states: ["default", "long"],
  props: [
    {
      name: "type",
      type: '"auto" | "always" | "scroll" | "hover"',
      default: '"auto"',
      description:
        "Not Radix's hover default: on hover the bar does not exist in the DOM until a pointer arrives, so touch and keyboard users get no affordance.",
    },
    {
      name: "edges",
      type: "boolean",
      default: "false",
      description:
        "Draws a rule on whichever edge has content behind it, from the same module SheetBody has used. A scrollbar says how much there is; it does not say *there is more, right here*, which at the top of a log or the first row of a table is the question. Off by default, because most scrolling regions are a list in a box that already has a border. Deliberately not a fade: a mask fades the content rather than marking the boundary, and it cannot know whether anything is hidden, so a region that fits is faded at both ends for nothing.",
    },
    {
      name: "label",
      type: "string",
      required: true,
      description:
        "What is being scrolled. The viewport is a tab stop so the region is keyboard-scrollable, and a stop is a named region: a `<div>` with a tab stop and no name is announced as nothing. The name is the thing's own, because two regions with one name on a page are two landmarks nobody can tell apart.",
    },
    {
      name: "viewportProps",
      type: "object",
      description: "Anything else for the viewport.",
    },
  ],
  // A sticky heading inside the region needs no API and is worth saying so:
  // the viewport is a real scroll container, so `sticky` resolves against it.
  example: `<ScrollArea edges className="h-48" label={t("log")}>\n  <div className="bg-surface sticky top-0">Name</div>\n  …\n</ScrollArea>`,
};
