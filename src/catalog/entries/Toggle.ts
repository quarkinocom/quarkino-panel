import type { CatalogMeta } from "../types";

export const toggleEntry: CatalogMeta = {
  name: "Toggle",
  importPath: "@/components/ui/toggle",
  sourcePath: "src/components/ui/toggle.tsx",
  kind: "primitive",
  summary: "A button that stays pressed — bold, mute, pin.",
  whenNotToUse:
    "Turning a setting on or off is a Switch. A Toggle is a formatting control whose effect is visible immediately; a Switch is a value that gets saved.",
  keywords: ["pressed", "on off", "formatting", "pin", "bold"],
  skills: ["component-standards", "a11y-rtl"],
  related: ["Switch", "Button"],
  variants: { variant: ["default", "outline"], size: ["sm", "md"] },
  states: ["default", "hover", "focus-visible", "active", "disabled"],
  props: [
    {
      name: "pressed",
      type: "boolean",
      description: "Controlled pressed state. Announced through aria-pressed.",
    },
    {
      name: "variant",
      type: '"default" | "outline"',
      default: '"default"',
      description: "Whether it carries a border when unpressed.",
    },
  ],
  example: `<Toggle variant="outline" pressed={bold} onPressedChange={setBold}>\n  B\n</Toggle>`,
};
