import type { CatalogMeta } from "../types";

export const colorInputEntry: CatalogMeta = {
  name: "ColorInput",
  importPath: "@/components/ui/color-input",
  sourcePath: "src/components/ui/color-input.tsx",
  kind: "primitive",
  summary: "A colour as a swatch that opens the platform's picker, and its hex beside it.",
  whenNotToUse:
    "A choice among a fixed palette is a RadioGroup in its swatch appearance, not a free colour. Not for a theme: the brand tokens are set once, in the branding settings, and every screen reads them. Inside a SchemaForm the COLOR type already renders this through ColorField; import it directly only in a hand-written form. It does not decide whether a colour is allowed (contrast, brand rules): that is the form's report.",
  keywords: ["color", "colour", "swatch", "picker", "hex", "palette", "brand", "theme"],
  skills: ["schema-forms", "component-standards", "a11y-rtl"],
  related: ["Input", "RadioGroup", "FormField"],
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
      name: "value",
      type: "string",
      required: true,
      description:
        "`#RRGGBB`, or whatever is being typed. The empty string is no colour. Three-digit shorthand is accepted and settles into six digits on blur.",
    },
    {
      name: "onChange",
      type: "(value: string) => void",
      required: true,
      description:
        "Called with the text as typed, and with `#RRGGBB` when the picker is used or a finished colour settles. Persian digits are folded to Latin as they are typed.",
    },
  ],
  example: `<FormField label={t("brand")}>\n  <ColorInput value={colour} onChange={setColour} />\n</FormField>`,
};
