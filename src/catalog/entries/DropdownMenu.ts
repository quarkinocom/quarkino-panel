import type { CatalogMeta } from "../types";

export const dropdownMenuEntry: CatalogMeta = {
  name: "DropdownMenu",
  importPath: "@/components/ui/dropdown-menu",
  sourcePath: "src/components/ui/dropdown-menu.tsx",
  kind: "primitive",
  summary: "A menu of commands opened from a button.",
  whenNotToUse:
    "A menu is a list of commands. A panel with a heading, a scrolling list and a footer is a Popover — put it in a menu and every part of it announces as a menu item.",
  keywords: ["menu", "actions", "row actions", "kebab", "overflow", "commands"],
  skills: ["component-standards", "a11y-rtl"],
  related: ["ContextMenu", "Menubar", "Popover", "Select"],
  variants: {},
  states: ["default", "hover", "focus-visible", "disabled", "long"],
  overlay: {
    open: "click",
    states: ["disabled", "long"],
  },
  props: [
    {
      name: "variant",
      type: '"default" | "destructive"',
      default: '"default"',
      description:
        "On an item. `destructive` is for a command that removes something — Delete, Revoke, Sign out — which used to read exactly like Rename. The colour is on the text rather than the fill, because an item is dangerous when chosen, not while sitting there: a red row among four reads as an error state. On highlight it takes the subtle fill and the strong text. The class is shared by DropdownMenu, ContextMenu and Menubar, because a row's Delete is reached by right-click as often as by a kebab.",
    },
    {
      name: "appearance",
      type: '"eyebrow" | "header"',
      default: '"eyebrow"',
      description:
        "On the label. `eyebrow` names a group of commands and is uppercased. `header` is a block at the top of the menu — a person, a title, a count — and is not, because uppercasing somebody's name is a decision about their name, and Persian has no letter case to make it with.",
    },
    {
      name: "align",
      type: '"start" | "center" | "end"',
      default: '"end"',
      description: "Which edge of the trigger the menu aligns to. Mirrors under DirectionProvider.",
    },
    {
      name: "collisionPadding",
      type: "number",
      default: "8",
      description:
        "Distance kept from the viewport edge. Radix defaults to 0, which reads as clipped.",
    },
  ],
  example: `<DropdownMenu>\n  <DropdownMenuTrigger asChild><Button>Actions</Button></DropdownMenuTrigger>\n  <DropdownMenuContent>\n    <DropdownMenuItem>Rename</DropdownMenuItem>\n  </DropdownMenuContent>\n</DropdownMenu>`,
};
