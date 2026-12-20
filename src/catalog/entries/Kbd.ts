import type { CatalogMeta } from "../types";

export const kbdEntry: CatalogMeta = {
  name: "Kbd",
  importPath: "@/components/ui/kbd",
  sourcePath: "src/components/ui/kbd.tsx",
  kind: "primitive",
  summary: "A key, or a chord of them, isolated from the direction around it.",
  whenNotToUse:
    "It draws a shortcut; it does not register one. Binding the chord is the caller's, and the binding is what aria-keyshortcuts must carry — a key legend nobody wired up is a promise the panel does not keep. It does not know the platform either: write Mod and resolve it through src/lib/chords.ts, which answers both halves at once, because a Mac chord is set solid and its aria token is Meta rather than the glyph. A chord handed here as Ctrl+B is a promise kept on one of the two platforms.",
  keywords: ["keyboard shortcut", "hotkey", "chord", "key legend", "accelerator", "command key"],
  skills: ["a11y-rtl", "design-system", "i18n"],
  related: ["CommandPalette", "Toolbar", "Tooltip"],
  variants: { size: ["sm", "md"] },
  states: ["default", "long"],
  props: [
    {
      name: "children",
      type: "string",
      required: true,
      description:
        "The chord, written the way it is pressed — Ctrl+B, ⌘K, Esc, ↑ ↓ — split on + into one key each. It does not go through messages/*.json and must not: the legend printed on a physical key does not change when the panel's language does, which is why check-hardcoded-strings exempts it by name.",
    },
    {
      name: "size",
      type: '"sm" | "md"',
      default: '"md"',
      description: "Smaller for a chord sitting inside a line of text rather than beside one.",
    },
  ],
  example: `<span>\n  {t("press-to-search")} <Kbd>Ctrl+K</Kbd>\n</span>`,
};
