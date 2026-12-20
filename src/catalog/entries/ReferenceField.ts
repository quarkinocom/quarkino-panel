import type { CatalogMeta } from "../types";

export const referenceFieldEntry: CatalogMeta = {
  name: "ReferenceField",
  importPath: "@/components/fields",
  sourcePath: "src/components/fields/ReferenceField.tsx",
  kind: "composed",
  summary: "A pointer at another record, searched on the server.",
  whenNotToUse:
    "For a fixed list of options. Those are SELECT — a reference searches a resource the base is not allowed to name.",
  keywords: ["reference", "relation", "lookup", "search", "link", "record", "foreign key"],
  skills: [
    "schema-forms",
    "security-review",
    "component-standards",
    "a11y-rtl",
    "performance-budget",
  ],
  related: ["Combobox", "SelectField"],
  variants: {},
  states: ["default", "filled", "invalid", "required", "disabled", "read-only", "overflow"],
  formControl: {},
  props: [
    {
      name: "field",
      type: "FieldMetadata",
      required: true,
      description:
        "The server's description. The upload policy, the resource to search and the vocabulary to read all come out of `config`.",
    },
  ],
  example: `<FieldServicesProvider services={{ upload, search, taxonomy }}>\n  <SchemaForm fields={metadata.fields} … />\n</FieldServicesProvider>`,
};
