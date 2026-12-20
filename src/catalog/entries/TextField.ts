import type { CatalogMeta } from "../types";

export const textFieldEntry: CatalogMeta = {
  name: "TextField",
  importPath: "@/components/fields",
  sourcePath: "src/components/fields/TextField.tsx",
  kind: "composed",
  summary: "A single line of text.",
  whenNotToUse:
    "For anything longer than a line — a summary, a note. That is TEXTAREA, and a single-line input for a paragraph hides most of what somebody wrote.",
  keywords: ["text", "string", "input", "name", "title", "single line"],
  skills: ["schema-forms", "component-standards", "a11y-rtl", "i18n"],
  related: ["TextareaField", "EmailField", "UrlField"],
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
  example: `registerBasicFields();\n\n// Then it is reached through the metadata, never imported directly:\n<SchemaForm fields={[{ key: "x", type: "TEXT", label, required: false }]} … />`,
};
