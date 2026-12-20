import type { CatalogMeta } from "../types";

export const textareaEntry: CatalogMeta = {
  name: "Textarea",
  importPath: "@/components/ui/textarea",
  sourcePath: "src/components/ui/textarea.tsx",
  kind: "primitive",
  summary: "A multi-line text field.",
  whenNotToUse:
    "Rich content with formatting is a RICHTEXT field, which sanitises on render. This is plain text. And it never submits on Enter: a box where Enter sends rather than breaks a line is a composer, which the base does not have.",
  keywords: ["text", "multiline", "notes", "message", "comment"],
  skills: ["schema-forms", "a11y-rtl"],
  related: ["Input"],
  // Both change the box a reader sees: a height that follows the text up to
  // a ceiling, and a count under it.
  variants: { grow: ["fixed", "auto"], count: ["hidden", "shown"] },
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
      name: "rows",
      type: "number",
      default: "4",
      description: "Initial visible height, and the floor when it grows.",
    },
    {
      name: "autoGrow",
      type: "boolean",
      description:
        "Grow with the text from rows to maxRows, then scroll. The height is measured, so it grows alike in every engine.",
    },
    { name: "maxRows", type: "number", default: "10", description: "The ceiling for autoGrow." },
    {
      name: "showCount",
      type: "boolean",
      description:
        "With maxLength: ۲۴ / ۱۲۰ under the box, in the field's description. The remainder is said aloud only within the last tenth of the limit.",
    },
  ],
  example: `<FormField label="Notes" error={error}>\n  <Textarea rows={5} />\n</FormField>`,
};
