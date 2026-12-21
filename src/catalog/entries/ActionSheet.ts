import type { CatalogMeta } from "../types";

export const actionSheetEntry: CatalogMeta = {
  name: "ActionSheet",
  importPath: "@/components/ui/action-sheet",
  sourcePath: "src/components/ui/action-sheet.tsx",
  kind: "composed",
  summary: "A menu drawn for a thumb: the actions on one thing, in a sheet from the bottom.",
  whenNotToUse:
    "For a row in a table, RecordActions already opens this on a phone and a menu elsewhere, and carries the confirmation as well. On a desktop a menu beside its trigger is closer than the foot of the window, so use DropdownMenu. For anything with a field in it, use a Sheet.",
  keywords: [
    "actions",
    "options",
    "commands",
    "action sheet",
    "bottom menu",
    "mobile menu",
    "phone menu",
    "thumb",
  ],
  skills: ["responsive", "a11y-rtl", "ux"],
  related: ["RecordActions", "Sheet", "DropdownMenu"],
  variants: {},
  states: ["default", "long"],
  overlay: { open: "click", states: ["long"] },
  props: [
    {
      name: "title",
      type: "string",
      required: true,
      description: "What the actions act on, in its own words. It names the dialog.",
    },
    {
      name: "items",
      type: "readonly ActionSheetItem[]",
      required: true,
      description:
        "An id, a translated verb, an optional glyph and a tone each. The first danger item gets a rule above it, so red is not the only sign of it.",
    },
    {
      name: "onSelect",
      type: "(id: string) => void",
      required: true,
      description: "Called with the chosen id, after the sheet has been told to close.",
    },
  ],
  example: `<ActionSheet open={open} onOpenChange={setOpen} title={row.name}\n  items={[{ id: "edit", label: t("edit") }]} onSelect={run} />`,
};
