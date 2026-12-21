import type { CatalogMeta } from "../types";

export const translationsInputEntry: CatalogMeta = {
  name: "TranslationsInput",
  importPath: "@/components/ui/translations-input",
  sourcePath: "src/components/ui/translations-input.tsx",
  kind: "composed",
  summary: "One value written once per language: a box for each, all on screen at once.",
  whenNotToUse:
    "A value in one language is an Input or a Textarea. A long document per language belongs in the editor per locale, on its own tab. It does not translate anything and does not say which languages a record needs: the locales are the caller's, and a value for a code that is not offered is kept untouched rather than dropped. Whether every language is required is a rule the server owns.",
  keywords: [
    "translations",
    "locale",
    "language",
    "multilingual",
    "localisable",
    "i18n",
    "persian",
  ],
  skills: ["schema-forms", "component-standards", "a11y-rtl", "i18n"],
  related: ["Input", "Textarea", "FormField"],
  variants: {},
  states: [
    "default",
    "focus-visible",
    "filled",
    "invalid",
    "required",
    "disabled",
    "read-only",
    "overflow",
  ],
  formControl: {},
  props: [
    {
      name: "locales",
      type: "{ code, label, dir? }[]",
      required: true,
      description:
        "The languages offered, each named in its own words and laid out in its own direction. The field's label names the group; each box is named by its language.",
    },
    {
      name: "multiline / flagMissing",
      type: "boolean",
      default: "false",
      description:
        "A paragraph per language rather than a line, and a word beside each language that has nothing in it yet.",
    },
  ],
  example: `<FormField label={t("title")}>\n  <TranslationsInput locales={locales} value={title} onChange={setTitle} flagMissing />\n</FormField>`,
};
