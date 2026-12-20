import type { CatalogMeta } from "../types";

export const dateFieldEntry: CatalogMeta = {
  name: "DateField",
  importPath: "@/components/fields",
  sourcePath: "src/components/fields/DateField.tsx",
  kind: "composed",
  summary: "A day, in whatever calendar the locale implies.",
  whenNotToUse:
    "For a moment in time. This stores an ISO day and no clock, which is right for a deadline and wrong for an audit entry.",
  keywords: ["date", "day", "calendar", "jalali", "gregorian", "picker", "deadline"],
  skills: ["schema-forms", "component-standards", "a11y-rtl", "i18n"],
  related: ["DatePicker"],
  variants: {},
  states: ["default", "filled", "invalid", "required", "disabled", "read-only"],
  formControl: {
    notApplicable: {
      overflow:
        "A formatted date is bounded by the locale's longest month name. No length here comes from what a person typed, in either calendar.",
    },
  },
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
  example: `registerBasicFields();\n\n// Then it is reached through the metadata, never imported directly:\n<SchemaForm fields={[{ key: "x", type: "DATE", label, required: false }]} … />`,
};
