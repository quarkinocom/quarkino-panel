import type { CatalogMeta } from "../types";

export const hoverCardEntry: CatalogMeta = {
  name: "HoverCard",
  importPath: "@/components/ui/hover-card",
  sourcePath: "src/components/ui/hover-card.tsx",
  kind: "primitive",
  summary: "A preview that appears when a pointer rests on a link.",
  whenNotToUse:
    "There is no hover on a phone, so anything only reachable here is unreachable there. " +
    "Treat it as an enrichment, never as the route to something. It is also not a Tooltip " +
    "with more room: this one is not reachable by keyboard at all, so a hint about a control " +
    "belongs in the one that is.",
  keywords: ["preview", "hover", "peek", "card", "profile"],
  skills: ["a11y-rtl", "responsive"],
  related: ["Tooltip", "Popover"],
  variants: {},
  states: ["default", "long"],
  /** Behind the pointer, like `Tooltip` and for the same reason. */
  overlay: { open: "hover", states: ["long"] },
  props: [
    {
      name: "openDelay",
      type: "number",
      description: "How long a pointer must rest before it opens.",
    },
  ],
  example: `<HoverCard>\n  <HoverCardTrigger asChild><a href="/u/ada">Ada</a></HoverCardTrigger>\n  <HoverCardContent>…</HoverCardContent>\n</HoverCard>`,
};
