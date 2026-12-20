import type { CatalogMeta } from "../types";

export const menubarEntry: CatalogMeta = {
  name: "Menubar",
  importPath: "@/components/ui/menubar",
  sourcePath: "src/components/ui/menubar.tsx",
  kind: "primitive",
  summary: "A persistent bar of menus, as an application window carries.",
  whenNotToUse:
    "A page does not need one. This is for a windowed surface with many commands; a page with three actions wants three buttons.",
  keywords: ["menu bar", "file edit view", "window", "application menu", "menus", "commands"],
  skills: ["component-standards", "a11y-rtl", "window-manager"],
  related: ["DropdownMenu", "ContextMenu"],
  variants: {},
  states: ["default", "hover", "focus-visible", "disabled"],
  overlay: {
    open: "click",
    states: ["disabled"],
  },
  props: [
    {
      name: "variant",
      type: '"default" | "destructive"',
      default: '"default"',
      description:
        "On an item. `destructive` is for a command that removes something — Delete, Revoke, Sign out — which used to read exactly like Rename. The colour is on the text rather than the fill, because an item is dangerous when chosen, not while sitting there: a red row among four reads as an error state. On highlight it takes the subtle fill and the strong text. The class is shared by DropdownMenu, ContextMenu and Menubar, because a row's Delete is reached by right-click as often as by a kebab.",
    },
  ],
  example: `<Menubar>\n  <MenubarMenu>\n    <MenubarTrigger>File</MenubarTrigger>\n    <MenubarContent><MenubarItem>New</MenubarItem></MenubarContent>\n  </MenubarMenu>\n</Menubar>`,
};
