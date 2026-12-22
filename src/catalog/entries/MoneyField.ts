import type { CatalogMeta } from "../types";

export const moneyFieldEntry: CatalogMeta = {
  name: "MoneyField",
  importPath: "@/lib/pages/fields",
  sourcePath: "src/lib/pages/rows-field.tsx",
  kind: "composed",
  summary: "An amount as a person says it, 12.50 and not 1250, with its currency beside it.",
  whenNotToUse:
    "For a count or a percentage, which is NumberField: an amount carries a unit and is read back in words. Not for converting to the smallest unit either: the binding does that once it knows the currency.",
  keywords: ["money", "amount", "price", "currency", "sum", "page engine"],
  skills: ["schema-forms", "component-standards", "a11y-rtl", "i18n"],
  related: ["NumberField", "NumberInput"],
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
  example: `registerPageFields();\n\n// A page config asks for it by kind; the engine maps the kind to "PAGE_MONEY":\n{ id: "x", kind: "money", label: "fields.x.label" }`,
};
