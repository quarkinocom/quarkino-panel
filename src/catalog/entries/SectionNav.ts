import type { CatalogMeta } from "../types";

export const sectionNavEntry: CatalogMeta = {
  name: "SectionNav",
  importPath: "@/components/ui/section-nav",
  sourcePath: "src/components/ui/section-nav.tsx",
  kind: "primitive",
  summary:
    "The sections of one long page as in-page links, the one being read marked aria-current — sticky beside the page from lg, a select below it.",
  whenNotToUse:
    "Not for switching between views of which only one is on screen — that is Tabs, which hides the others and says so. Not for moving between pages; the sidebar and Breadcrumb do that. Every section it names must be on the page with the id it names, and a page short enough to read at once does not need one. It jumps; it does not load anything.",
  keywords: [
    "section navigation",
    "table of contents",
    "in-page links",
    "anchor nav",
    "settings sections",
    "scroll spy",
    "contents",
    "anchors",
    "sections",
  ],
  skills: ["ux", "responsive", "a11y-rtl"],
  related: ["Tabs", "Breadcrumb", "Card"],
  variants: {},
  states: ["default", "long"],
  props: [
    {
      name: "sections",
      type: "{ id: string; label: string }[]",
      required: true,
      description:
        "Each id is an element on the page. The current one is measured — the last whose top has passed the upper third of the viewport, or the last at the page's end — not tracked from clicks.",
    },
    {
      name: "label",
      type: "string",
      required: true,
      description: "The navigation's name, translated; two on one page must differ.",
    },
  ],
  example: `<SectionNav label={t("sections")} sections={[{ id: "profile", label: t("profile") }]} />`,
};
