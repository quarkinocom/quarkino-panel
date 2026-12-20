import type { CatalogMeta } from "../types";

export const emailFieldEntry: CatalogMeta = {
  name: "EmailField",
  importPath: "@/components/fields",
  sourcePath: "src/components/fields/EmailField.tsx",
  kind: "composed",
  summary: "An email address, with the keyboard and autofill to match.",
  whenNotToUse:
    "For a username that happens to look like an address. Autofill will offer the wrong thing, and the validation will reject a username that is valid.",
  keywords: ["email", "address", "mail", "contact", "autofill"],
  skills: ["schema-forms", "component-standards", "a11y-rtl", "i18n"],
  related: ["TextField", "PhoneField"],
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
  example: `registerBasicFields();\n\n// Then it is reached through the metadata, never imported directly:\n<SchemaForm fields={[{ key: "x", type: "EMAIL", label, required: false }]} … />`,
};
