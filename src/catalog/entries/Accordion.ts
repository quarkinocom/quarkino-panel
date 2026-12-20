import type { CatalogMeta } from "../types";

export const accordionEntry: CatalogMeta = {
  name: "Accordion",
  importPath: "@/components/ui/accordion",
  sourcePath: "src/components/ui/accordion.tsx",
  kind: "primitive",
  summary: "Sections that open one at a time or independently.",
  whenNotToUse:
    "Never to hide something the operator needs in order to decide — a collapsed section is a section most people never open.",
  keywords: ["collapse", "expand", "faq", "sections", "disclosure"],
  skills: ["component-standards", "a11y-rtl"],
  related: ["Collapsible", "Tabs"],
  variants: {
    type: ["single", "multiple"],
    appearance: ["flush", "card"],
    marker: ["chevron", "plus"],
  },
  states: ["default", "hover", "focus-visible", "disabled", "long"],
  props: [
    {
      name: "type",
      type: '"single" | "multiple"',
      required: true,
      description: "Whether opening one closes the others.",
    },
    {
      name: "appearance",
      type: '"flush" | "card"',
      default: '"flush"',
      description:
        "On the root, and it reaches the item, the trigger and the panel through context — drawing it takes agreement between all four, and a prop per part is one somebody applies to three of them. `flush` is one hairline under each item, for sections of a document. `card` gives each item a border, collapses the borders between neighbours to a single hairline and rounds the ends of the stack, for items that are peers rather than parts.",
    },
    {
      name: "marker",
      type: '"chevron" | "plus" | "none"',
      default: '"chevron"',
      description:
        "On the trigger. `plus` turns 45° into a cross rather than swapping to a minus — one geometry rotating reads as a turn, two crossfading reads as a cut. `none` is for a caller drawing its own, and it exists because the alternative is what two source blocks did: hide the component's glyph with a descendant selector.",
    },
    {
      name: "as",
      type: '"h2" | "h3" | "h4" | "h5" | "h6"',
      default: '"h3"',
      description:
        "The heading level wrapping the trigger, so an accordion does not restart a page outline.",
    },
  ],
  example: `<Accordion type="single" collapsible>\n  <AccordionItem value="a">\n    <AccordionTrigger>Section</AccordionTrigger>\n    <AccordionContent>…</AccordionContent>\n  </AccordionItem>\n</Accordion>`,
};
