import type { CatalogMeta } from "../types";

export const toolbarEntry: CatalogMeta = {
  name: "Toolbar",
  importPath: "@/components/ui/toolbar",
  sourcePath: "src/components/ui/toolbar.tsx",
  kind: "primitive",
  summary: "A row of controls with one hint that slides between them.",
  whenNotToUse:
    "The shared hint only earns its keep where the triggers are adjacent peers and their labels are one or two words — a sentence belongs to Hint, and a control standing on its own to Tooltip. It is also not a choice: a row where exactly one item is on is a ToggleGroup, which says radiogroup where this says toolbar. And the glyphs have to carry the meaning on their own, because on a touch screen there is no hover to reveal a label.",
  keywords: [
    "toolbar",
    "formatting bar",
    "icon buttons",
    "sliding tooltip",
    "shared tooltip",
    "shortcut hints",
    "row of actions",
    "actions",
    "tooltip",
    "formatting",
  ],
  skills: ["component-standards", "a11y-rtl", "ux", "responsive", "design-system"],
  related: ["ToggleGroup", "Tooltip", "Kbd", "Hint", "BulkActionBar", "Editor"],
  variants: {
    variant: ["boxed", "bare"],
    size: ["sm", "md"],
  },
  states: ["default", "hover", "focus-visible", "active", "disabled", "overflow"],
  props: [
    {
      name: "label",
      type: "string",
      required: true,
      description:
        'The row\'s own accessible name. Required with no default: an unnamed role=toolbar is announced as "toolbar" and nothing more, on a screen that may hold several.',
    },
    {
      name: "items",
      type: "ToolbarEntry[]",
      required: true,
      description:
        'Controls, and the rules and gaps between them. A control carries a key, a translated label, an icon or text, and optionally a shortcut to draw, an aria-keyshortcuts to announce, a pressed state and a disabled flag. Passing pressed is what makes it a toggle — a one-shot action carrying aria-pressed announces a state it does not have. kind: "separator" draws a rule and kind: "spacer" pushes what follows to the far end; neither is somewhere the arrow keys can land.',
    },
    {
      name: "items[].render",
      type: "(control: ReactElement) => ReactNode",
      description:
        "Put the toolbar's own button inside something else — a DropdownMenuTrigger with asChild, most of the time. The button stays the toolbar's, so it keeps its place in the arrow-key order and its wiring to the hint; render only decides what wraps it. This is why the whole row is one toolbar rather than several side by side: role=toolbar promises one tab stop, and splitting it at every menu would have cost one per group.",
    },
    {
      name: "size",
      type: '"sm" | "md"',
      default: '"md"',
      description:
        "Control size. sm is for a dense strip inside something else's chrome — the editor's toolbar — where md is the standalone default.",
    },
    {
      name: "variant",
      type: '"boxed" | "bare"',
      default: '"boxed"',
      description:
        "bare drops the border, background and rounding for a toolbar sitting on a surface that already draws its own.",
    },
    {
      name: "wrap",
      type: "boolean",
      default: "false",
      description:
        "Run onto a second line instead of scrolling. The hint is measured to its own control rather than to the row, so it follows the line that control is on — the two are the same number on one line.",
    },
    {
      name: "hint",
      type: "boolean",
      default: "true",
      description:
        "The sliding hint. Off leaves every button named for assistive technology and unlabelled on screen, which is only honest where each glyph is unmistakable.",
    },
  ],
  example: `<Toolbar\n  label={t("formatting")}\n  items={[\n    { key: "bold", label: t("bold"), icon: <BoldGlyph />, shortcut: "Ctrl+B",\n      keyshortcuts: "Control+B", pressed: isBold, onSelect: toggleBold },\n    { kind: "separator", key: "after-marks" },\n    { kind: "spacer", key: "before-history" },\n    { key: "undo", label: t("undo"), icon: <UndoGlyph />, onSelect: undo },\n  ]}\n/>`,
};
