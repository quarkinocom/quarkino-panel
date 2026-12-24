import type { CatalogMeta } from "../types";

export const tagsInputEntry: CatalogMeta = {
  name: "TagsInput",
  importPath: "@/components/ui/tags-input",
  sourcePath: "src/components/ui/tags-input.tsx",
  kind: "primitive",
  summary:
    "Words somebody types, kept as a list: Enter or a comma commits, a pasted list splits, duplicates fold, and each tag has a named remove.",
  whenNotToUse:
    "For choosing out of a list somebody else wrote, Combobox multiple — it draws the same chips, from a listbox rather than a text box. For a tree of terms, TaxonomyField. It is not a search box, and it does not validate what a tag may be: that is the form's rule, reported through FormField. In SchemaForm it is MULTISELECT with config.freeEntry, not a type of its own — neither backend's type enum has one.",
  keywords: [
    "tags",
    "tag input",
    "keywords",
    "labels",
    "free text list",
    "chips",
    "comma separated",
  ],
  skills: ["schema-forms", "component-standards", "a11y-rtl", "i18n"],
  related: ["Combobox", "TaxonomyField", "Badge", "FormField"],
  // `capped` sets max to five, which draws the count and refuses the sixth.
  variants: { limit: ["open", "capped"] },
  states: ["default", "filled", "overflow", "invalid", "required", "disabled", "read-only"],
  formControl: {},
  props: [
    {
      name: "value · onValueChange",
      type: "string[] · (next: string[]) => void",
      required: true,
      description:
        "Controlled. Tags keep the spelling they were typed in; duplicates are compared through normaliseForSearch, so ۱۴۰۵ and 1405 are one tag.",
    },
    {
      name: "max",
      type: "number",
      description:
        "At most this many. A count under the field, described on the input rather than live; a tag past it is refused and the refusal announced.",
    },
    {
      name: "addButton",
      type: "boolean",
      description:
        "A + Add button at the end of the box that takes what is typed, for a list of addresses and anyone who has never met a chip input. Enter and a comma still work.",
    },
    {
      name: "readOnly · disabled",
      type: "boolean",
      description:
        "Read from FormField when not passed. Read-only draws the chips with no remove buttons, and the input stays focusable.",
    },
  ],
  example: `<FormField label={t("keywords")}>\n  <TagsInput value={keywords} onValueChange={setKeywords} max={10} />\n</FormField>`,
};
