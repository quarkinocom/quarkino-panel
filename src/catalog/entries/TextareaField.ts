import type { CatalogMeta } from "../types";

export const textareaFieldEntry: CatalogMeta = {
  name: "TextareaField",
  importPath: "@/components/fields",
  sourcePath: "src/components/fields/TextareaField.tsx",
  kind: "composed",
  summary: "Several lines of plain text.",
  whenNotToUse:
    "For formatted content. A textarea stores exactly what was typed; RICHTEXT is where markup belongs, and it brings sanitisation with it.",
  keywords: ["textarea", "multiline", "notes", "summary", "description", "paragraph"],
  skills: ["schema-forms", "component-standards", "a11y-rtl", "i18n"],
  related: ["TextField"],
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
  example: `registerBasicFields();\n\n// Then it is reached through the metadata, never imported directly:\n<SchemaForm fields={[{ key: "x", type: "TEXTAREA", label, required: false }]} … />`,
};
