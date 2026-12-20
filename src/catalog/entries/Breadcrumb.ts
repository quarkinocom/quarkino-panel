import type { CatalogMeta } from "../types";

export const breadcrumbEntry: CatalogMeta = {
  name: "Breadcrumb",
  importPath: "@/components/ui/breadcrumb",
  sourcePath: "src/components/ui/breadcrumb.tsx",
  kind: "primitive",
  summary: "Where you are in the hierarchy, and the way back up.",
  whenNotToUse:
    "It is not a wizard. A horizontal chevron-separated sequence is exactly what a stepper looks like, and the one that reports progress through stages is StatusSteps — a trail says where you are, a stepper says how far you have got. It is not a way around the hierarchy either: a trail people navigate sideways in is a menu wearing a trail, and moving through a structure is TreeView or the sidebar. Sections of one record are Tabs. And on a record page the trail belongs to DetailShell, which renders through this — calling it directly there gives the page two.",
  keywords: [
    "breadcrumb",
    "trail",
    "where am i",
    "path to this page",
    "parent pages",
    "ancestors",
    "navigate back up",
    "hierarchy path",
    "crumbs",
  ],
  skills: ["a11y-rtl", "i18n", "responsive", "ux", "component-standards", "design-system"],
  related: ["DetailShell", "StatusSteps", "TreeView", "Tabs", "DropdownMenu"],
  variants: {
    variant: ["plain", "pill", "chips"],
    separator: ["chevron", "slash", "dot"],
  },
  states: ["default", "hover", "focus-visible", "loading", "empty", "overflow", "long"],
  props: [
    {
      name: "items",
      type: "BreadcrumbCrumb[]",
      required: true,
      description:
        "The trail, root first. A crumb carries a key, an already-translated label, an optional href, an optional icon, iconOnly to draw the glyph alone while still naming the crumb to a screen reader, and optional siblings — other pages at the same level, which appear behind a disclosure button beside the crumb rather than replacing its link. The last crumb is the page you are on and never links, whatever href it carries.",
    },
    {
      name: "variant",
      type: '"plain" | "pill" | "chips"',
      default: '"plain"',
      description:
        "The chrome. plain is a bare trail for a page header; pill puts the whole trail in one bordered capsule, which reads as a control and suits a trail sitting on a busy surface; chips boxes each crumb on its own, which is the loudest of the three and the only one that survives a coloured background.",
    },
    {
      name: "separator",
      type: '"chevron" | "slash" | "dot"',
      default: '"chevron"',
      description:
        "The mark between crumbs. Only the chevron mirrors in a right-to-left trail, because only the chevron is an arrow — a slash and a dot are punctuation and look the same from either side. That fact is declared in breadcrumb-trail.ts rather than written into a class string.",
    },
    {
      name: "maxItems",
      type: "number",
      default: "4",
      description:
        "How many crumbs stay on screen before the middle collapses behind a menu. The root and the last maxItems − 1 are kept, because those are the two questions a trail answers. A count rather than a measurement: width cannot be known before layout, and a trail that reflowed after paint would move the page under the operator. An ellipsis hiding a single crumb is skipped — it costs a click and saves nothing — so the cap may be exceeded by one. 0 opts out.",
    },
    {
      name: "loading",
      type: "boolean",
      default: "false",
      description:
        "The trail is still arriving. Draws three placeholder crumbs at the real height with the real separators, so the header below does not jump when the ancestors land — a record page knows its id before it knows its parents.",
    },
    {
      name: "label",
      type: "string",
      default: 'the "breadcrumb" namespace\'s own word',
      description:
        "The landmark's accessible name. It has a default where Toolbar's is required, because a breadcrumb's name is conventional and a toolbar's is not — override it only on a page carrying two trails.",
    },
  ],
  example: `<Breadcrumb\n  items={[\n    { key: "root", label: t("workspace"), href: "/", icon: <Home className="size-4" />, iconOnly: true },\n    { key: "settings", label: t("settings"), href: "/settings" },\n    { key: "roles", label: t("roles") },\n  ]}\n/>`,
};
