import type { CatalogMeta } from "../types";

export const urlFieldEntry: CatalogMeta = {
  name: "UrlField",
  importPath: "@/components/fields",
  sourcePath: "src/components/fields/UrlField.tsx",
  kind: "composed",
  summary: "A web address, checked against an allowlist of schemes.",
  whenNotToUse:
    "For a path inside this product. A relative route is not a URL, and this will reject it.",
  keywords: ["url", "link", "website", "address", "href", "scheme"],
  skills: ["schema-forms", "component-standards", "a11y-rtl", "i18n"],
  related: ["TextField", "EmailField"],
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
  example: `registerBasicFields();\n\n// Then it is reached through the metadata, never imported directly:\n<SchemaForm fields={[{ key: "x", type: "URL", label, required: false }]} … />`,
};
