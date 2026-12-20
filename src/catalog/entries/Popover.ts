import type { CatalogMeta } from "../types";

export const popoverEntry: CatalogMeta = {
  name: "Popover",
  importPath: "@/components/ui/popover",
  sourcePath: "src/components/ui/popover.tsx",
  kind: "primitive",
  summary: "A floating panel anchored to a trigger, for content rather than commands.",
  whenNotToUse:
    "A list of commands is a DropdownMenu. A short hint is a Tooltip. Something that must be dealt with before continuing is a Modal. An inbox behind a bell is NotificationCentre, which already builds this shape over a real source and renders nothing where a backend has no inbox. A preview that needs no actions is a HoverCard — but hover does not exist on a phone, so anything acted on belongs here. A glyph that expands into its own readings is StatusReadout.",
  keywords: [
    "popup",
    "panel",
    "float",
    "anchored",
    "detail",
    "card",
    "header",
    "footer",
    "sections",
    "scrolling panel",
  ],
  skills: ["component-standards", "a11y-rtl", "window-manager"],
  related: ["DropdownMenu", "HoverCard", "Tooltip", "Sheet", "NotificationCentre", "StatusReadout"],
  variants: {
    layout: ["padded", "sections"],
    size: ["sm", "md", "lg"],
  },
  states: ["default", "minimal", "long", "empty"],
  overlay: {
    open: "click",
    states: ["minimal", "long", "empty"],
  },
  props: [
    {
      name: "layout",
      type: '"padded" | "sections"',
      default: '"padded"',
      description:
        "padded is one region with uniform padding. sections is a flex column for PopoverMedia, PopoverHeader, PopoverBody and PopoverFooter, which own their own spacing.",
    },
    {
      name: "size",
      type: '"sm" | "md" | "lg"',
      default: '"md"',
      description:
        "A fixed width, capped by the room left beside the trigger on a narrow viewport.",
    },
    {
      name: "align",
      type: '"start" | "center" | "end"',
      default: '"center"',
      description: "Mirrors under DirectionProvider.",
    },
    {
      name: "sideOffset",
      type: "number",
      default: "8",
      description: "Gap between trigger and panel.",
    },
    {
      name: "collisionPadding",
      type: "number",
      default: "8",
      description: "Room kept between the panel and the viewport edge, rather than Radix's 0.",
    },
    {
      name: "label",
      type: "string",
      description:
        "The panel's name when it has no PopoverHeader — a picker's calendar, a list of columns. Opened from inside a FormField, the panel is named after the field first, so two date fields open two panels a screen reader can tell apart. An unnamed panel logs an error in development.",
    },
    {
      name: "title",
      type: "React.ReactNode",
      required: true,
      description:
        "On PopoverHeader. The panel's heading, and what names it — Radix gives the panel role=dialog, so without one it announces as bare dialog.",
    },
    {
      name: "description",
      type: "React.ReactNode",
      description: "On PopoverHeader. Associated as the panel's description.",
    },
    {
      name: "closeLabel",
      type: "string",
      description:
        "On PopoverHeader. Renders a close button with this as its name. Optional — Escape and a click outside already close the panel.",
    },
    {
      name: "scroll",
      type: "boolean",
      default: "false",
      description:
        "On PopoverBody. Takes the leftover height and scrolls, so the header and footer stay pinned.",
    },
  ],
  example: `<Popover>
  <PopoverTrigger asChild><Button>Details</Button></PopoverTrigger>
  <PopoverContent layout="sections" size="lg">
    <PopoverHeader title={t("title")} closeLabel={t("close")} />
    <PopoverBody scroll>…</PopoverBody>
    <PopoverFooter><Button size="sm">{t("save")}</Button></PopoverFooter>
  </PopoverContent>
</Popover>`,
};
