import type { CatalogMeta } from "../types";

export const multiSelectFieldEntry: CatalogMeta = {
  name: "MultiSelectField",
  importPath: "@/components/fields",
  sourcePath: "src/components/fields/MultiSelectField.tsx",
  kind: "composed",
  summary: "Several of a list.",
  whenNotToUse:
    "For a single choice. A multi-select that only ever holds one value asks the operator to understand a capability they will not use.",
  keywords: ["multiselect", "multiple", "tags", "several", "combobox", "many"],
  skills: ["schema-forms", "component-standards", "a11y-rtl", "i18n"],
  related: ["SelectField", "Combobox"],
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
  example: `registerBasicFields();\n\n// Then it is reached through the metadata, never imported directly:\n<SchemaForm fields={[{ key: "x", type: "MULTISELECT", label, required: false }]} … />`,
};
