import type { CatalogMeta } from "../types";

export const dateTimeFieldEntry: CatalogMeta = {
  name: "DateTimeField",
  importPath: "@/lib/pages/fields",
  sourcePath: "src/lib/pages/fields.tsx",
  kind: "composed",
  summary: "A day and a time on the panel's clock, kept as the instant they name.",
  whenNotToUse:
    "For a day alone, such as a deadline, which is DateField: a time nobody chose turns into midnight somewhere else. The time picker appears once a day is chosen.",
  keywords: ["datetime", "date", "time", "instant", "schedule", "page engine"],
  skills: ["schema-forms", "component-standards", "a11y-rtl", "i18n"],
  related: ["DateField", "DatePicker", "TimePicker", "DateTimeInput"],
  variants: {},
  states: ["default", "filled", "invalid", "required", "disabled", "read-only"],
  formControl: {
    notApplicable: {
      overflow:
        "A formatted day and a time are bounded by the locale's longest month name. Nothing here grows with what a person typed.",
    },
  },
  props: [
    {
      name: "field",
      type: "FieldMetadata",
      required: true,
      description:
        "Built by the page engine from a config field and its binding. Bounds, units and columns arrive in `config`.",
    },
    {
      name: "value",
      type: "the type's own",
      required: true,
      description:
        "Parsed in and serialised out by the registry entry, so the form shape and the wire shape can differ.",
    },
  ],
  example: `registerPageFields();\n\n// A page config asks for it by kind; the engine maps the kind to "PAGE_DATETIME":\n{ id: "x", kind: "datetime", label: "fields.x.label" }`,
};
