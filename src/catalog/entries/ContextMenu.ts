import type { CatalogMeta } from "../types";

export const contextMenuEntry: CatalogMeta = {
  name: "ContextMenu",
  importPath: "@/components/ui/context-menu",
  sourcePath: "src/components/ui/context-menu.tsx",
  kind: "primitive",
  summary: "The same menu, opened by right-click on a region.",
  whenNotToUse:
    "Never as the only route to a command — but not for the reason this said before. It is reachable on touch: @radix-ui/react-context-menu 2.3.7 opens on a 700ms long-press, measured on this page at 375px with a coarse pointer, and all three items were there. The real reason is discoverability. Nothing on screen says the gesture exists, which is why the cell below has to print the instruction before anybody can find it, and no real screen prints that. So it duplicates a route that is visible — a kebab, a toolbar, a link — and adds speed for the operator who already knows.",
  keywords: ["right click", "context", "menu", "secondary", "long press"],
  skills: ["component-standards", "a11y-rtl", "responsive"],
  related: ["DropdownMenu", "Menubar"],
  variants: {},
  states: ["default", "hover", "focus-visible", "disabled"],
  overlay: {
    open: "right-click",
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
    {
      name: "tabIndex",
      type: "number",
      description:
        "Put 0 on the trigger, or the menu is pointer-only — Shift+F10 and the context-menu key need something focusable.",
    },
  ],
  example: `<ContextMenu>\n  <ContextMenuTrigger tabIndex={0} role="region" aria-label={t("files")}>\n    {t("files-hint")}\n  </ContextMenuTrigger>\n  <ContextMenuContent>\n    <ContextMenuItem>Rename</ContextMenuItem>\n  </ContextMenuContent>\n</ContextMenu>`,
};
