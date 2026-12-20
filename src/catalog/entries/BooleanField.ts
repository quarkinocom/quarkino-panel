import type { CatalogMeta } from "../types";

export const booleanFieldEntry: CatalogMeta = {
  name: "BooleanField",
  importPath: "@/components/fields",
  sourcePath: "src/components/fields/BooleanField.tsx",
  kind: "composed",
  summary: "A setting that is on or off.",
  whenNotToUse:
    "For an item in a set, or a consent box. A switch is a state that takes effect; CHECKBOX is the one somebody ticks.",
  keywords: ["boolean", "switch", "toggle", "on off", "enabled", "flag"],
  skills: ["schema-forms", "component-standards", "a11y-rtl", "i18n"],
  related: ["CheckboxField", "Switch"],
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
  example: `registerBasicFields();\n\n// Then it is reached through the metadata, never imported directly:\n<SchemaForm fields={[{ key: "x", type: "BOOLEAN", label, required: false }]} … />`,
};
