import type { CatalogMeta } from "../types";

export const phoneFieldEntry: CatalogMeta = {
  name: "PhoneField",
  importPath: "@/components/fields",
  sourcePath: "src/components/fields/PhoneField.tsx",
  kind: "composed",
  summary: "A phone number, assembled from a country code and a national number.",
  whenNotToUse:
    "For an extension or a short code. Those have no country and the canonical form would invent one. And not in a hand-written form: this is the metadata adapter, and the control it renders is PhoneInput, which takes plain props.",
  keywords: ["phone", "telephone", "mobile", "number", "country code", "e164"],
  skills: ["schema-forms", "component-standards", "a11y-rtl", "i18n"],
  related: ["PhoneInput", "TextField", "EmailField"],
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
  example: `registerBasicFields();\n\n// Then it is reached through the metadata, never imported directly:\n<SchemaForm fields={[{ key: "x", type: "PHONE", label, required: false }]} … />`,
};
