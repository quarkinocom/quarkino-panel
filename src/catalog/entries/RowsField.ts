import type { CatalogMeta } from "../types";

export const rowsFieldEntry: CatalogMeta = {
  name: "RowsField",
  importPath: "@/lib/pages/fields",
  sourcePath: "src/lib/pages/rows-field.tsx",
  kind: "composed",
  summary: "A list of small records edited as rows, each cell a text, number, tick or choice.",
  whenNotToUse:
    "For a list of single words, which is TagsInput, or pairs of text, which is KeyValueInput. A row that needs more than four cells, or a rich editor, is a section of its own and not a cell.",
  keywords: ["rows", "repeater", "table", "lines", "tiers", "list", "page engine"],
  skills: ["schema-forms", "component-standards", "a11y-rtl", "i18n"],
  related: ["RepeaterInput", "KeyValueInput", "TagsInput"],
  variants: {},
  states: [
    "default",
    "filled",
    "empty",
    "invalid",
    "required",
    "disabled",
    "read-only",
    "overflow",
  ],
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
  example: `registerPageFields();\n\n// A page config asks for it by kind; the engine maps the kind to "PAGE_ROWS":\n{ id: "x", kind: "repeater", label: "fields.x.label" }`,
};
