import type { CatalogMeta } from "../types";

export const radioFieldEntry: CatalogMeta = {
  name: "RadioField",
  importPath: "@/components/fields",
  sourcePath: "src/components/fields/RadioField.tsx",
  kind: "composed",
  summary: "One of a few, all visible at once.",
  whenNotToUse:
    "Past about five options. Beyond that it stops being a comparison and becomes a long list, which is SELECT.",
  keywords: ["radio", "choice", "one of", "options", "visible", "compare"],
  skills: ["schema-forms", "component-standards", "a11y-rtl", "i18n"],
  related: ["SelectField", "RadioGroup"],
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
  example: `registerBasicFields();\n\n// Then it is reached through the metadata, never imported directly:\n<SchemaForm fields={[{ key: "x", type: "RADIO", label, required: false }]} … />`,
};
