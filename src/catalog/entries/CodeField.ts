import type { CatalogMeta } from "../types";

export const codeFieldEntry: CatalogMeta = {
  name: "CodeField",
  importPath: "@/lib/pages/fields",
  sourcePath: "src/lib/pages/fields.tsx",
  kind: "composed",
  summary: "Text a machine reads, such as a template, left to right in letters of one width.",
  whenNotToUse:
    "For anything a person writes for other people, which is TextareaField or RichTextField. Not for settings an operator chooses: those get their own controls, and nobody should have to type a structure by hand.",
  keywords: ["code", "template", "monospace", "ltr", "snippet", "page engine"],
  skills: ["schema-forms", "component-standards", "a11y-rtl", "i18n"],
  related: ["TextareaField", "CodeBlock"],
  variants: {},
  states: ["default", "filled", "invalid", "required", "disabled", "read-only", "overflow"],
  formControl: {},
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
  example: `registerPageFields();\n\n// A page config asks for it by kind; the engine maps the kind to "PAGE_CODE":\n{ id: "x", kind: "code", label: "fields.x.label" }`,
};
