import type { CatalogMeta } from "../types";

export const rangeInputEntry: CatalogMeta = {
  name: "RangeInput",
  importPath: "@/components/ui/range-input",
  sourcePath: "src/components/ui/range-input.tsx",
  kind: "composed",
  summary: "A from/to pair of numbers: two boxes, either of which may stay open.",
  whenNotToUse:
    "Not a slider: a Slider picks one value or a rough span by dragging, and a range someone has to type exactly is two boxes. A span of days is DatePicker in range mode. A single bound is a NumberInput. It marks a start past the end and says so, but whether that blocks a save is the form's decision, through `isRangeReversed` and the RANGE type's own rule.",
  keywords: ["range", "from", "between", "minimum", "maximum", "bounds", "interval", "limits"],
  skills: ["schema-forms", "component-standards", "a11y-rtl"],
  related: ["NumberInput", "Slider", "DatePicker", "FormField"],
  variants: {},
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
      name: "value / onChange",
      type: "{ from: number | null; to: number | null }",
      required: true,
      description:
        "`null` is an open end and not zero. Both boxes are NumberInputs without step buttons.",
    },
    {
      name: "unit / min / max / step",
      type: "string / number",
      description: "Passed to both boxes. The unit is a caller string drawn inside each box.",
    },
  ],
  example: `<FormField label={t("order-size")}>\n  <RangeInput value={range} onChange={setRange} min={0} />\n</FormField>`,
};
