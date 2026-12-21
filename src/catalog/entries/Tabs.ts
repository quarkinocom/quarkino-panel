import type { CatalogMeta } from "../types";

export const tabsEntry: CatalogMeta = {
  name: "Tabs",
  importPath: "@/components/ui/tabs",
  sourcePath: "src/components/ui/tabs.tsx",
  kind: "primitive",
  summary:
    "Sibling views, one at a time. The chosen tab's underline or pill slides to the next one, so the eye can follow a change it did not cause.",
  whenNotToUse:
    "When the operator needs to compare across them, or when there are more than about seven. Tabs hide everything but one panel, and that is only a feature when the panels are alternatives.",
  keywords: ["tabs", "views", "switch", "panels", "detail page", "sliding indicator"],
  skills: ["component-standards", "a11y-rtl", "responsive"],
  related: ["Accordion", "Menubar"],
  variants: { variant: ["line", "segmented", "page"], orientation: ["horizontal", "vertical"] },
  states: ["default", "hover", "focus-visible", "disabled", "long"],
  props: [
    {
      name: "activationMode",
      type: '"automatic" | "manual"',
      default: '"automatic"',
      description:
        "Manual where selecting costs a fetch, so arrowing across five tabs does not fire five requests.",
    },
    {
      name: "variant",
      type: '"line" | "segmented" | "page"',
      default: '"line"',
      description:
        "Chosen on the list and read by the triggers. `page` is `line` from md and a row of pills below it; ListShell and DetailShell use it.",
    },
  ],
  example: `<Tabs defaultValue="overview" activationMode="manual">\n  <TabsList><TabsTrigger value="overview">Overview</TabsTrigger></TabsList>\n  <TabsContent value="overview">…</TabsContent>\n</Tabs>`,
};
