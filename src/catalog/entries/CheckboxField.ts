import type { CatalogMeta } from "../types";

export const checkboxFieldEntry: CatalogMeta = {
  name: "CheckboxField",
  importPath: "@/components/fields",
  sourcePath: "src/components/fields/CheckboxField.tsx",
  kind: "composed",
  summary: "One box, ticked or not.",
  whenNotToUse:
    "For a setting that takes effect. That reads as a state rather than an item, and BOOLEAN draws it as a switch.",
  keywords: ["checkbox", "tick", "agree", "consent", "opt in"],
  skills: ["schema-forms", "component-standards", "a11y-rtl", "i18n"],
  related: ["BooleanField", "Checkbox"],
  variants: {},
  states: ["default", "filled", "invalid", "required", "disabled", "read-only"],
  formControl: {
    notApplicable: {
      overflow:
        "The value is true or false. What can be too long is the label, and the label belongs to FormField, which declares overflow.",
    },
  },
  props: [
    {
      name: "field",
      type: "FieldMetadata",
      required: true,
      description:
        "The server's description. Options, bounds and placeholders are read from `config`, which the spec leaves open.",
    },
    {
      name: "value",
      type: "the type's own",
      required: true,
      description:
        "Parsed in and serialised out by the registry entry, so the form shape and the wire shape can differ.",
    },
  ],
  example: `registerBasicFields();\n\n// Then it is reached through the metadata, never imported directly:\n<SchemaForm fields={[{ key: "x", type: "CHECKBOX", label, required: false }]} … />`,
};
