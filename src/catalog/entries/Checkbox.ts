import type { CatalogMeta } from "../types";

export const checkboxEntry: CatalogMeta = {
  name: "Checkbox",
  importPath: "@/components/ui/checkbox",
  sourcePath: "src/components/ui/checkbox.tsx",
  kind: "primitive",
  summary: "A box that is on, off, or indeterminate — as a square, a glyph, or a whole card.",
  whenNotToUse:
    "One choice out of several is a RadioGroup. A setting that applies immediately is a Switch, and a control that acts the moment it is pressed is a Toggle — a heart that favourites something is aria-pressed, not a value waiting to be saved. The tone is emphasis, never the message: a checkbox has no room for six distinguishable shapes the way StatusChip does, so the word beside it has to carry the meaning on its own. And nothing interactive may go inside a card — the card is the button, and a button inside a button is neither. On a coarse pointer the box and the glyph grow an invisible 44px target, 12px past their own edge on every side, so a row of them needs at least 32px between controls or two adjacent targets overlap and a tap lands on the wrong one.",
  keywords: [
    "check",
    "tick",
    "boolean",
    "select all",
    "indeterminate",
    "multiple",
    "checkbox card",
    "selectable card",
    "selectable row",
    "icon checkbox",
    "coloured checkbox",
    "severity",
  ],
  skills: ["schema-forms", "a11y-rtl", "component-standards", "responsive"],
  related: ["Switch", "RadioGroup", "Toggle", "ToggleGroup", "StatusChip", "BulkActionBar"],
  variants: {
    appearance: ["box", "icon", "card"],
  },
  states: [
    "default",
    "hover",
    "focus-visible",
    "filled",
    "invalid",
    "required",
    "overflow",
    "disabled",
  ],
  formControl: {},
  props: [
    {
      name: "checked",
      type: 'boolean | "indeterminate"',
      description:
        "Indeterminate is a first-class value — a table's select-all needs it and a hand-rolled checkbox cannot express it. The glyph is chosen from the state Radix resolved, so an uncontrolled control opened at indeterminate draws the dash rather than a tick.",
    },
    {
      name: "appearance",
      type: '"box" | "icon" | "card"',
      default: '"box"',
      description:
        "box is the 20px square. icon replaces it with a glyph the caller supplies — for a row of days, channels or severities that reads faster than a row of identical squares. card makes the whole surface the target, square tucked at the inline-end, for choosing among a handful of rich things.",
    },
    {
      name: "tone",
      type: '"primary" | "neutral" | "info" | "success" | "warning" | "danger"',
      default: '"primary"',
      description:
        "Which of the six semantic roles the control takes once it is on — the same six ToggleGroupItem and StatusChip use, so a fork re-brands them by editing the token block and nothing here. All six are shown together in each cell below rather than as six sections of the matrix, because a tone is a colour picked per item rather than a second shape of the control.",
    },
    {
      name: "icon",
      type: "ReactNode",
      description:
        'Required by appearance="icon", and so is checkedIcon. Two glyphs rather than one recoloured: outline-heart and red-heart differ only in hue, and a control whose entire on/off signal is a hue is the thing a11y-rtl names.',
    },
    {
      name: "checkedIcon",
      type: "ReactNode",
      description:
        "The glyph while the control is on. Give it a filled shape, not just a colour — the tone then reinforces the difference instead of being it.",
    },
    {
      name: "children",
      type: "ReactNode",
      description:
        "Required by card, optional beside an icon, and a type error on box. The content is inside the control, so it is the accessible name — which is why neither needs a FormField label to be announced. Where one is given anyway, the label wins and the contents are not read twice.",
    },
  ],
  example: `<Checkbox tone="danger" checked={checked} onCheckedChange={setChecked} />

<Checkbox
  appearance="icon"
  tone="warning"
  icon={<Star />}
  checkedIcon={<Star fill="currentColor" />}
>
  {t("starred")}
</Checkbox>

<Checkbox appearance="card" checked={picked} onCheckedChange={setPicked}>
  <Avatar name={person.name} src={person.avatar} size="small" />
  <span>{person.name}</span>
</Checkbox>`,
};
