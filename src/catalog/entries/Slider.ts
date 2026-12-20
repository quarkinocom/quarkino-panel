import type { CatalogMeta } from "../types";

export const sliderEntry: CatalogMeta = {
  name: "Slider",
  importPath: "@/components/ui/slider",
  sourcePath: "src/components/ui/slider.tsx",
  kind: "primitive",
  summary: "A value picked along a range.",
  whenNotToUse:
    "When the exact number matters, use an Input — or NumberInput, which formats and parses one. A slider is for a value where approximately right is right, and readout does not change that: it reports what the thumb landed on, it is not a field somebody types back into. On a coarse pointer the whole row grows to a 44px target — 19px of padding above and below a 6px track — which is real height a phone layout has to give it, and the band that refuses a vertical scroll grows with it. Nothing grows in the inline axis, so which of two thumbs a press grabs is still Radix's closest-by-value; two values a few steps apart on a narrow track are a few pixels apart and no target size fixes that, so a range slider needs width or a coarser step rather than a bigger knob. preview is a mouse-only enhancement and degrades to nothing on a keyboard and on a touch screen, so never put anything behind it that is not already reachable by pressing, dragging or arrowing — it only draws what a press would have done anyway.",
  keywords: ["range", "volume", "amount", "drag", "scale", "preview", "readout"],
  skills: ["schema-forms", "a11y-rtl", "responsive"],
  related: ["Input", "NumberInput", "Rating"],
  variants: {
    // Two thumbs is a different contract, not a treatment, and until now no
    // cell rendered one: the entry documented `value: number[]` "because a
    // range slider has two thumbs" and every grid drew a single knob. It is
    // the axis `readout` and the preview band both behave differently on — one
    // figure or two, and a band that has to choose which thumb it is
    // predicting — so it crosses with the other axis rather than replacing it.
    thumbs: ["one", "two"],
    readout: ["none", "value"],
  },
  states: ["default", "hover", "focus-visible", "filled", "invalid", "disabled"],
  formControl: {
    notApplicable: {
      required:
        "A slider always sits on a value, so there is nothing for required to demand. Marking one required would be an asterisk with no failing case behind it.",
      overflow:
        "The value is a number inside a range the caller declares. It cannot be longer than those bounds allow, whatever a person does with the thumb.",
    },
  },
  props: [
    {
      name: "value",
      type: "number[]",
      description: "An array, because a range slider has two thumbs.",
    },
    {
      name: "step",
      type: "number",
      default: "1",
      description: "Granularity, and the arrow-key increment.",
    },
    {
      name: "preview",
      type: "boolean",
      default: "false",
      description:
        "While a mouse rests on the rail, draw a band from the value a press would move to the value it would set. Mouse only — there is no keyboard gesture for pointing at a value without choosing it, and on a touch screen the first contact is already the commit — so it is an enhancement that degrades to nothing, never a route to anything.",
    },
    {
      name: "readout",
      type: '"none" | "value"',
      default: '"none"',
      description:
        "Draws the current reading above the rail, end-aligned; a range draws both figures in the order the rail runs. Visual only: it is aria-hidden, because the value is already on the thumb as aria-valuenow.",
    },
    {
      name: "formatValue",
      type: "(value: number) => string",
      description:
        "How one figure of the readout reads. The caller's, because the words belong to the question — 22 is 22 °C on a thermostat and $22 on a price filter. Absent, the value takes the locale's digits.",
    },
  ],
  example: `<Slider
  value={[volume]}
  onValueChange={([v]) => setVolume(v)}
  max={100}
  preview
  readout="value"
/>`,
};
