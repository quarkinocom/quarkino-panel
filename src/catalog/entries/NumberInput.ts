import type { CatalogMeta } from "../types";

export const numberInputEntry: CatalogMeta = {
  name: "NumberInput",
  importPath: "@/components/ui/number-input",
  sourcePath: "src/components/ui/number-input.tsx",
  kind: "primitive",
  summary: "A number with two step controls beside it, in the reader's own digits.",
  whenNotToUse:
    "Not for an identifier that happens to be digits — an order code, a postcode, a serial. Those have leading zeros and arithmetic on them is meaningless, so they are an Input or a MaskedInput. Not with `controls` on for an amount somebody types in full: two buttons that would have to be pressed four hundred times are furniture, and the field without them is an Input. Inside a SchemaForm, nowhere: the NUMBER type already renders this through NumberField, which reads `min`, `max`, `step` and `controls` out of the field's metadata — importing it beside the registry is how a second number control happens. And it does not validate: it clamps a press, never a keystroke, because snapping under the caret edits a value nobody asked it to edit. Whether the finished number is in range is the form's report.",
  keywords: [
    "number",
    "quantity",
    "stepper",
    "spinner",
    "increment",
    "decrement",
    "plus",
    "minus",
    "amount",
    "count",
    "hand-written form",
  ],
  skills: ["component-standards", "schema-forms", "a11y-rtl", "i18n"],
  related: ["NumberField", "Input", "PhoneInput", "MaskedInput", "Slider", "FormField"],
  variants: {
    /**
     * An amount's aids: the unit in the box, the figure in words under
     * it, and preset chips. First, so the last grid — the one the screenshot
     * half shoots — is the stepper with its words.
     */
    aid: ["none", "words"],
    /**
     * With the two controls, and without them — because "without them" is a
     * real way to render this and the boundary is worth drawing: it is where
     * this component becomes an `Input` with a parser behind it.
     *
     * `stepper` is listed **last**, against the order a reader would guess,
     * and the reason is `e2e/visual.spec.ts`: the screenshot half shoots the
     * last section holding figures, so the combination that is only an `Input`
     * would have been the one with a picture. The computed-style half covers
     * both, so this costs a reader nothing and buys the pixels of
     * the grid the entry is actually named for.
     */
    controls: ["none", "stepper"],
  },
  states: [
    "default",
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
      name: "unit",
      type: "string",
      description:
        "What the number counts — MB, %, a currency code, تومان — inside the box at its end, and read with the field. A caller string.",
    },
    {
      name: "words",
      type: "boolean",
      description:
        "The figure in words under the field, «دوازده میلیون و پانصد هزار تومان», in its description and spoken once typing pauses. A min or max the value has left is said there instead, in words, once editing stops.",
    },
    {
      name: "presets",
      type: "number[]",
      description:
        "One-press values under the field, labelled as compact figures; the matching one is pressed.",
    },
    {
      name: "value",
      type: "number | null",
      required: true,
      description:
        "The canonical value. `null` is an empty field and `0` is an answer — the two are not the same, and the registry's `isEmpty` for NUMBER says so.",
    },
    {
      name: "onChange",
      type: "(value: number | null) => void",
      required: true,
      description:
        "Called with the number the field now holds, or `null` while it holds nothing readable. Persian and Arabic-Indic digits and both of their separators are converted on the way in, through `parseNumber`.",
    },
    {
      name: "min",
      type: "number",
      description:
        "The floor a press cannot go under, and the point at which the decrement disables itself. It does not clamp a keystroke: typing `1` on the way to `15` in a field whose floor is 10 must not snap under the caret.",
    },
    { name: "max", type: "number", description: "The ceiling, on the same terms as `min`." },
    {
      name: "step",
      type: "number",
      default: "1",
      description:
        "How far one press moves. Stepped as scaled integers rather than `value + step`, so a `0.1` field does not write 0.30000000000000004 into a payload. Zero or negative throws.",
    },
    {
      name: "controls",
      type: "boolean",
      default: "true",
      description:
        "Draw the two buttons. Off makes this a locale-aware number field and nothing else — which is what NumberField passes unless the metadata asks otherwise.",
    },
    {
      name: "readOnly",
      type: "boolean",
      description:
        "Takes the platform's own `readonly`, and removes the two controls rather than disabling them: a value being shown rather than collected should not carry an offer the field is not making. Falls back to FormField's `readOnly` when unset.",
    },
    {
      name: "disabled",
      type: "boolean",
      description: "The form's claim, not the server's — see `readOnly` for the other one.",
    },
  ],
  example: `const [quantity, setQuantity] = React.useState<number | null>(1);

<FormField label={t("quantity")}>
  <NumberInput value={quantity} onChange={setQuantity} min={1} max={99} />
</FormField>`,
};
