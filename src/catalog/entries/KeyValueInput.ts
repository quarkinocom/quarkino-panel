import type { CatalogMeta } from "../types";

export const keyValueInputEntry: CatalogMeta = {
  name: "KeyValueInput",
  importPath: "@/components/ui/key-value-input",
  sourcePath: "src/components/ui/key-value-input.tsx",
  kind: "composed",
  summary: "Pairs of text: a key and its value, one row each, with optional column headings.",
  whenNotToUse:
    "Values with their own types (numbers, dates, a choice) are columns of a RepeaterInput. A fixed set of settings is a form section. Keys are free Latin identifiers: a key chosen from a list is a Select. It does not refuse a repeated key while somebody is typing; `hasDuplicateKeys` is what a submit asks, and the KEYVALUE type's own rule reports it.",
  keywords: ["pairs", "keys", "values", "headers", "metadata", "attributes", "map", "dictionary"],
  skills: ["schema-forms", "component-standards", "a11y-rtl"],
  related: ["RepeaterInput", "TagsInput", "FormField"],
  variants: {},
  states: [
    "default",
    "focus-visible",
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
      name: "value / onChange",
      type: "{ key: string; value: string }[]",
      required: true,
      description:
        "An ordered list rather than an object, because two rows with one key must be able to exist for the moment between typing the first and fixing it. `toPairs` and `fromPairs` convert from and to a server's map.",
    },
    {
      name: "keyHeader / valueHeader / headers",
      type: "string / string / boolean",
      default: "panel words, headers on",
      description: "Column headings. When hidden they are still read to a screen reader.",
    },
  ],
  example: `<FormField label={t("headers")}>\n  <KeyValueInput value={pairs} onChange={setPairs} />\n</FormField>`,
};
