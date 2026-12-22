import type { CatalogMeta } from "../types";

export const latinTextFieldEntry: CatalogMeta = {
  name: "LatinTextField",
  importPath: "@/lib/pages/fields",
  sourcePath: "src/lib/pages/fields.tsx",
  kind: "composed",
  summary:
    "One line in Latin letters, left to right in either language: a key, a handle, an address.",
  whenNotToUse:
    "For a name or a title a person reads, which is TextField and follows the page's direction. A web address with a fixed start is SlugInput.",
  keywords: ["latin", "ltr", "key", "identifier", "handle", "page engine"],
  skills: ["schema-forms", "component-standards", "a11y-rtl", "i18n"],
  related: ["TextField", "SlugInput"],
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
  example: `registerPageFields();\n\n// A page config asks for it by kind; the engine maps the kind to "PAGE_LATIN":\n{ id: "x", kind: "text", label: "fields.x.label" }`,
};
