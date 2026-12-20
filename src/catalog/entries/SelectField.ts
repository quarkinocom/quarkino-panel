import type { CatalogMeta } from "../types";

export const selectFieldEntry: CatalogMeta = {
  name: "SelectField",
  importPath: "@/components/fields",
  sourcePath: "src/components/fields/SelectField.tsx",
  kind: "composed",
  summary: "One of a list, through the native control.",
  whenNotToUse:
    "For a list somebody has to search, or one loaded from a server. That is what Combobox exists for; a native select with four hundred options is not usable.",
  keywords: ["select", "dropdown", "choose", "option", "picker", "one of"],
  skills: ["schema-forms", "component-standards", "a11y-rtl", "i18n"],
  related: ["MultiSelectField", "RadioField", "NativeSelect"],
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
  example: `registerBasicFields();\n\n// Then it is reached through the metadata, never imported directly:\n<SchemaForm fields={[{ key: "x", type: "SELECT", label, required: false }]} … />`,
};
