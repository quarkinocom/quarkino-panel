import type { CatalogMeta } from "../types";

export const richTextFieldEntry: CatalogMeta = {
  name: "RichTextField",
  importPath: "@/components/fields",
  sourcePath: "src/components/fields/RichTextField.tsx",
  kind: "composed",
  summary: "Formatted text, sanitised with an allowlist on render.",
  whenNotToUse:
    "For plain prose. A textarea stores exactly what was typed and needs no sanitiser; this brings an editor and an allowlist that a summary field has no use for.",
  keywords: ["richtext", "html", "wysiwyg", "editor", "formatted", "content", "body"],
  skills: [
    "schema-forms",
    "security-review",
    "component-standards",
    "a11y-rtl",
    "performance-budget",
  ],
  related: ["TextareaField", "SchemaForm"],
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
