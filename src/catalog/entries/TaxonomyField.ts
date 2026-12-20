import type { CatalogMeta } from "../types";

export const taxonomyFieldEntry: CatalogMeta = {
  name: "TaxonomyField",
  importPath: "@/components/fields",
  sourcePath: "src/components/fields/TaxonomyField.tsx",
  kind: "composed",
  summary: "A vocabulary, as the tree it actually is.",
  whenNotToUse:
    "For a flat list of choices. Flattening a vocabulary throws away the nesting that gives its terms their meaning.",
  keywords: ["taxonomy", "tree", "vocabulary", "terms", "categories", "tags", "hierarchy"],
  skills: [
    "schema-forms",
    "security-review",
    "component-standards",
    "a11y-rtl",
    "performance-budget",
  ],
  related: ["MultiSelectField", "ReferenceField"],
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
