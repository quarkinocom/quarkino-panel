import type { CatalogMeta } from "../types";

export const numberFieldEntry: CatalogMeta = {
  name: "NumberField",
  importPath: "@/components/fields",
  sourcePath: "src/components/fields/NumberField.tsx",
  kind: "composed",
  summary: "A number, shown in the reader's digits and stored as a number.",
  whenNotToUse:
    "For an identifier that happens to be digits — an order code, a postcode. Those are text: they have leading zeros, and arithmetic on them is meaningless.",
  keywords: ["number", "numeric", "quantity", "amount", "integer", "decimal", "digits"],
  skills: ["schema-forms", "component-standards", "a11y-rtl", "i18n"],
  related: ["TextField", "NumberValue"],
  variants: {},
  states: ["default", "filled", "invalid", "required", "disabled", "read-only", "overflow"],
  formControl: {},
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
  example: `registerBasicFields();\n\n// Then it is reached through the metadata, never imported directly:\n<SchemaForm fields={[{ key: "x", type: "NUMBER", label, required: false }]} … />`,
};
