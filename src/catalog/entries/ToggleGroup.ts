import type { CatalogMeta } from "../types";

export const toggleGroupEntry: CatalogMeta = {
  name: "ToggleGroup",
  importPath: "@/components/ui/toggle-group",
  sourcePath: "src/components/ui/toggle-group.tsx",
  kind: "primitive",
  summary: "Toggles that belong together — one choice, or several.",
  whenNotToUse:
    "A value that gets saved belongs to RadioGroup or Checkbox inside a FormField, which own the label and error association. This is for a choice that acts immediately — the view an operator is looking at, the filter they are holding down.",
  keywords: [
    "segmented control",
    "view switcher",
    "multi select buttons",
    "reaction",
    "button group",
    "pressed",
    "choice",
    // The plainest word for what this offers, and it was missing. Found
    // through the search tool's own documented example — "a way to pick
    // one of several options" — which used to reach this entry because `to`
    // was a prefix of its name, and reached nothing here once that stopped
    // being a hit. An entry whose vocabulary omits the word a person would
    // type is the thing keywords exist to prevent.
    "options",
  ],
  skills: ["component-standards", "a11y-rtl", "design-system"],
  related: ["Toggle", "RadioGroup", "Tabs"],
  variants: {
    variant: ["plain", "segmented", "pill"],
    size: ["sm", "md"],
    emphasis: ["tint", "solid"],
  },
  states: ["default", "hover", "focus-visible", "active", "disabled"],
  props: [
    {
      name: "type",
      type: '"single" | "multiple"',
      required: true,
      description:
        "Whether one item may be on or several. It changes the semantics, not just the behaviour: single is a radiogroup of radios carrying aria-checked, multiple is a toolbar of buttons carrying aria-pressed. Both are one tab stop with the arrow keys moving inside — the type does not change that.",
    },
    {
      name: "variant",
      type: '"plain" | "segmented" | "pill"',
      default: '"plain"',
      description:
        "What draws the group. Plain draws nothing, segmented sinks one control into the page, pill raises a tray onto it.",
    },
    {
      name: "size",
      type: '"sm" | "md"',
      default: '"md"',
      description: "Height and padding, applied to every item through context.",
    },
    {
      name: "orientation",
      type: '"horizontal" | "vertical"',
      default: '"horizontal"',
      description: "Also tells Radix which arrow keys move between items.",
    },
    {
      name: "slide",
      type: "boolean",
      description:
        'Draw the chosen item\'s background once for the group and move it between items. Only honoured for type="single" — two items on would give one pill two places to be. The movement is a CSS transition, so it goes away under prefers-reduced-motion with everything else.',
    },
    {
      name: "emphasis",
      type: '"tint" | "solid"',
      default: '"tint"',
      description:
        "How loudly the chosen item is marked. Tint keeps it part of the group; solid fills it, for a switch between mutually exclusive views whose answer should read at a glance.",
    },
    {
      name: "tone",
      type: '"neutral" | "primary" | "info" | "success" | "warning" | "danger"',
      default: '"neutral"',
      description:
        "The colour taken once on, and only then — a row where every button is already coloured says nothing about what was chosen. Set on the group it is the default for every item and the colour of the sliding indicator; set on an item it overrides just that one.",
    },
    {
      name: "icon",
      type: "ReactNode",
      description:
        "On ToggleGroupItem. Glyph before the label; it pops once when the item turns on.",
    },
    {
      name: "revealLabel",
      type: "boolean",
      description:
        "On ToggleGroupItem. Keeps the label clipped until the item is hovered, focused or on. The text stays in the accessibility tree throughout.",
    },
  ],
  example: `<ToggleGroup type="single" variant="segmented" value={view} onValueChange={setView}>\n  <ToggleGroupItem value="list" icon={<ListIcon />}>{t("list")}</ToggleGroupItem>\n  <ToggleGroupItem value="grid" icon={<GridIcon />}>{t("grid")}</ToggleGroupItem>\n</ToggleGroup>`,
};
