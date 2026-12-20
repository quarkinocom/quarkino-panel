import type { CatalogMeta } from "../types";

export const carouselEntry: CatalogMeta = {
  name: "Carousel",
  importPath: "@/components/ui/carousel",
  sourcePath: "src/components/ui/carousel.tsx",
  kind: "primitive",
  summary: "A strip of peers, one in view at a time, stepped through rather than scanned.",
  whenNotToUse:
    "Never the only route to anything. A carousel shows one item and puts the rest behind a gesture, so a destination, a required field, or a fact somebody has to act on must not live in one. Items that are compared against each other are a Table or a DataTable; sections of one record are Tabs; a strip that is scanned rather than stepped through is a ScrollArea, which makes no claim about order and needs no controls. It is not a slideshow either — there is no autoplay and no loop, deliberately — and an empty gallery is an EmptyState, which carries the action that would fill it, not a Carousel with nothing in it. Past about six slides the dots stop being countable: that is what the count treatment is for.",
  keywords: [
    "carousel",
    "slider",
    "gallery",
    "slideshow",
    "swipe",
    "next previous",
    "dots",
    "scroll snap",
    "images one at a time",
    "step through pictures",
  ],
  skills: ["responsive", "a11y-rtl", "component-standards", "ui"],
  related: ["ScrollArea", "Tabs", "AspectRatio", "EmptyState", "DataTable"],
  variants: {
    indicator: ["none", "count", "dots"],
  },
  states: ["default", "loading", "empty", "minimal", "long", "focus-visible"],
  props: [
    {
      name: "label",
      type: "string",
      required: true,
      description:
        'What this deck is, in words, already translated. It names the group a screen reader lands in — without it the announcement is "group", which tells nobody what they are in. The slides label themselves from their position, so this is the only name a caller writes.',
    },
    {
      name: "indicator",
      type: '"none" | "count" | "dots"',
      default: '"none"',
      description:
        "Which of the three treatments says where you are. none for a deck whose position does not matter; count for one with more slides than anybody would count dots for; dots where the number is small and jumping straight to one is worth a control. The position is announced to a screen reader in all three — the treatment decides what is drawn, never what is said.",
    },
    {
      name: "children",
      type: "ReactNode",
      description:
        'CarouselSlide elements, as direct children. Each is given its index and the total, so a slide cannot be labelled "2 of 3" while sitting third. Anything that is not an element is dropped, so a conditional slide is written the ordinary way.',
    },
    {
      name: "className",
      type: "string",
      description:
        "The outer column — the track and the controls together. The width is deliberately the caller's: this renders in a 300px catalogue cell and across a full detail page from the same declaration.",
    },
  ],
  example: `<Carousel label={t("screenshots")} indicator="dots">\n  {shots.map((shot) => (\n    <CarouselSlide key={shot.id}>\n      <AspectRatio ratio="16:9" className="rounded-control">\n        <Image src={shot.src} alt={shot.alt} fill className="object-cover" />\n      </AspectRatio>\n    </CarouselSlide>\n  ))}\n</Carousel>`,
};
