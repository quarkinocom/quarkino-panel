import type { CatalogMeta } from "../types";

export const inputEntry: CatalogMeta = {
  name: "Input",
  importPath: "@/components/ui/input",
  sourcePath: "src/components/ui/input.tsx",
  kind: "primitive",
  summary: "A single-line text field.",
  whenNotToUse:
    "More than a line of prose is a Textarea. A value chosen from a known set is a Select or a Combobox, not a field someone can mistype. A value with a fixed shape (a serial, an account number) is a MaskedInput, and a number somebody steps is a NumberInput. Both take the same adornments.",
  keywords: [
    "text",
    "field",
    "entry",
    "type",
    "form",
    "adornment",
    "unit",
    "prefix",
    "suffix",
    "icon in field",
    "input group",
  ],
  skills: ["schema-forms", "a11y-rtl"],
  related: ["Textarea", "NativeSelect", "Combobox"],
  variants: {
    /**
     * The three kinds of adornment, and none. `text` is last because the
     * screenshot half of the visual gate shoots the last grid, and a unit is
     * the adornment with the most to get wrong: it is announced, and it has a
     * side in both directions.
     */
    adornment: ["none", "icon", "action", "text"],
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
      name: "invalid",
      type: "boolean",
      description: "Forces the error border. Usually comes from FormField instead.",
    },
    {
      name: "type",
      type: "string",
      default: '"text"',
      description: "Any native input type. Passed straight through.",
    },
    {
      name: "start / end",
      type: "{ text: string } | { icon: ReactNode } | { action: ReactNode }",
      description:
        'Something inside the box at either inline edge. `text` is a unit or a fixed prefix and joins the input\'s `aria-describedby`, `icon` is a glyph and is `aria-hidden`, and `action` is a control of its own that keeps its name and its tab stop. With either one set, the box is drawn around the input and `className` styles the box. `dir` stays on the input and the group takes the direction around it. A prefix that belongs to a left-to-right value, such as `https://`, wants its group wrapped in `dir="ltr"`.',
    },
  ],
  example: `<FormField label="Name">\n  <Input placeholder="Ada Lovelace" />\n</FormField>\n\n<FormField label={t("size")}>\n  <Input inputMode="numeric" end={{ text: t("megabytes") }} />\n</FormField>`,
};
