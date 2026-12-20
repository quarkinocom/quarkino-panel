import type { CatalogMeta } from "../types";

export const radioGroupEntry: CatalogMeta = {
  name: "RadioGroup",
  importPath: "@/components/ui/radio-group",
  sourcePath: "src/components/ui/radio-group.tsx",
  kind: "primitive",
  summary: "Exactly one choice from a small, visible set — as a circle, or as a whole card.",
  whenNotToUse:
    "More than about six options belongs in a Select — a radio group's advantage is that every option is visible at once, and past that it stops being one. Several choices out of a set is a Checkbox, whose card appearance this one mirrors. Nothing interactive may go inside a card: the card is the radio, and a button inside a button is neither, so a badge or a figure in one is drawn and never a control. And a card carries no tone, deliberately — Checkbox's six exist for a set where every box is independent, and in a group where exactly one item is chosen a per-option colour is a legend rather than emphasis, saying nothing about which one is selected.",
  keywords: [
    "choice",
    "one of",
    "option",
    "pick",
    "single select",
    "radio card",
    "option card",
    "selectable card",
  ],
  skills: ["schema-forms", "a11y-rtl", "component-standards"],
  related: ["NativeSelect", "Select", "Checkbox", "FieldSet"],
  variants: { orientation: ["horizontal", "vertical"], appearance: ["box", "card", "swatch"] },
  states: [
    "default",
    "hover",
    "focus-visible",
    "filled",
    "invalid",
    "required",
    "disabled",
    "read-only",
    "overflow",
  ],
  formControl: {},
  props: [
    {
      name: "orientation",
      type: '"horizontal" | "vertical"',
      default: '"horizontal"',
      description:
        "Must be stated: arrow-key navigation depends on knowing the axis, and an unset orientation leaves every arrow key inert.",
    },
    {
      name: "appearance",
      type: '"box" | "card"',
      default: '"box"',
      description:
        "On the item, not the group, so it reads the way Checkbox's does. box is the 20px circle. card makes the whole surface the target with the circle at the inline-end, for choosing among a handful of rich things. Checkbox's icon has no counterpart here: a glyph pair works for a box that is on or off by itself, and one radio out of several is read by comparison with its siblings.",
    },
    {
      name: "children",
      type: "ReactNode",
      description:
        "Required by card and a type error on box. The content is inside the radio, so it is the accessible name — which is why a card needs no label beside it, and why wrapping one in a label announces it twice. Secondary text in here takes foreground-muted rather than foreground-subtle: a chosen card paints bg-primary-subtle, and the third text step on that surface is 4.46:1, which axe reports and the second step clears at 7.4:1.",
    },
  ],
  example: `<RadioGroup value={value} onValueChange={setValue} orientation="vertical">
  <RadioGroupItem value="a" />
</RadioGroup>

<RadioGroup value={tier} onValueChange={setTier} orientation="vertical">
  {tiers.map((tier) => (
    <RadioGroupItem key={tier.id} value={tier.id} appearance="card">
      <span className="text-theme-sm text-foreground font-medium">{tier.name}</span>
      <span className="text-theme-xs text-foreground-muted block">{tier.summary}</span>
    </RadioGroupItem>
  ))}
</RadioGroup>`,
};
