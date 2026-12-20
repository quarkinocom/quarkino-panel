import type { CatalogMeta } from "../types";

export const buttonGroupEntry: CatalogMeta = {
  name: "ButtonGroup",
  importPath: "@/components/ui/button-group",
  sourcePath: "src/components/ui/button-group.tsx",
  kind: "primitive",
  summary: "Controls joined into one unit, whatever they each are.",
  whenNotToUse:
    "It is not a choice and it is not a toolbar. A row where exactly one item is on is a ToggleGroup, which says radiogroup and moves between its items with the arrow keys; a row of actions belonging to one surface is a Toolbar, which is one tab stop and carries a shared hint. This is neither: every segment keeps its own tab stop, nothing here is pressed or chosen, and the group asserts only that these controls act on the same thing. That is also what it is for — it is the only one of the three that can hold a Select, a menu trigger and a run of text in the same row, because it makes no claim about what a segment is. A segment carrying content of unpredictable length should be a ButtonGroupText, which truncates; a group of long labelled buttons will squeeze them and clip, and that is a sign the actions belong in a DropdownMenu instead.",
  keywords: [
    "joined buttons",
    "attached buttons",
    "split button",
    "button with a menu",
    "segmented actions",
    "input addon",
    "affix",
    "prefix and suffix",
    "action bar",
    "one control out of several",
    "segmented",
    "addon",
  ],
  skills: ["component-standards", "a11y-rtl", "design-system", "ui"],
  related: ["Button", "ToggleGroup", "Toolbar", "Separator", "DropdownMenu", "Select"],
  variants: {
    orientation: ["horizontal", "vertical"],
    size: ["sm", "md"],
  },
  states: [
    "default",
    "hover",
    "focus-visible",
    "active",
    "disabled",
    "minimal",
    "overflow",
    "long",
  ],
  props: [
    {
      name: "label",
      type: "string",
      required: true,
      description:
        "The group's own accessible name. Required with no default, and for a reason stronger than Toolbar's: the relationship this component asserts is drawn only in the shared edge between its segments. An unnamed role=group is walked past silently, so without a name the grouping would exist for sighted operators and for nobody else.",
    },
    {
      name: "orientation",
      type: '"horizontal" | "vertical"',
      default: '"horizontal"',
      description:
        "Which way the segments run. The corners follow the group's own axis, so a vertical group rounds its block ends rather than its inline ones — and none of that is named at a call site, which is the whole reason this component exists rather than a handful of rounded-* classes per button.",
    },
    {
      name: "size",
      type: '"sm" | "md"',
      default: '"md"',
      description:
        "The height of every segment, set once for the row. Segments of different heights are not one control, and a Button and a Select trigger do not agree on one by themselves — every source block this was ported from set it by hand on each child.",
    },
    {
      name: "children",
      type: "ReactNode",
      required: true,
      description:
        "The segments, in order. Anything that renders one element: a Button, a ButtonGroupText, a ButtonGroupSeparator, a Select or a DropdownMenuTrigger — the Radix roots render no DOM of their own, so the control inside is still the group's direct child and is joined like any other.",
    },
    {
      name: "asStatus",
      type: "boolean",
      default: "false",
      description:
        "On ButtonGroupText. Announces the segment as a live region rather than as loose text — for a value that changes in place, a count or a state word. Off by default, because a currency symbol or a unit is a label on the control beside it and should be read as one.",
    },
  ],
  example: `<ButtonGroup label={t("actions")}>\n  <Button>{t("edit")}</Button>\n  <ButtonGroupSeparator />\n  <DropdownMenu>\n    <DropdownMenuTrigger asChild>\n      <Button aria-label={t("more")}><ChevronDown /></Button>\n    </DropdownMenuTrigger>\n    <DropdownMenuContent>{/* the alternates */}</DropdownMenuContent>\n  </DropdownMenu>\n</ButtonGroup>`,
};
