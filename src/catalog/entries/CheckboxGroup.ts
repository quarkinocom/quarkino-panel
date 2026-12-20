import type { CatalogMeta } from "../types";

export const checkboxGroupEntry: CatalogMeta = {
  name: "CheckboxGroup",
  importPath: "@/components/ui/checkbox-group",
  sourcePath: "src/components/ui/checkbox-group.tsx",
  kind: "primitive",
  summary:
    "Several choices from a small, visible set, each with a line saying what it means — a named fieldset of checkboxes.",
  whenNotToUse:
    "Past about five options a column of boxes is a list somebody has to scroll to read — that is a Combobox with multiple, and MultiSelectField switches at exactly that line. Exactly one of a few is a RadioGroup. A single yes-or-no is one Checkbox or a Switch, not a group of one. Standing alone it takes a legend; inside a FormField the field's label names it, and a legend as well would be a second name for the same group.",
  keywords: [
    "checkbox group",
    "several of",
    "multiple choice",
    "pick several",
    "options",
    "multi select",
    "fieldset",
    "checkboxes",
  ],
  skills: ["schema-forms", "a11y-rtl", "component-standards"],
  related: ["Checkbox", "RadioGroup", "Combobox", "FieldSet", "MultiSelectField"],
  variants: { orientation: ["vertical", "horizontal"] },
  states: ["default", "filled", "invalid", "required", "disabled", "read-only", "overflow"],
  formControl: {},
  props: [
    {
      name: "options",
      type: "{ value, label, description?, disabled? }[]",
      required: true,
      description:
        "The choices. A description is associated with its own box through aria-describedby, not merely printed under it.",
    },
    {
      name: "value · onValueChange",
      type: "string[]",
      description: "Always in the options' order, whatever order they were ticked in.",
    },
    {
      name: "legend",
      type: "ReactNode",
      description:
        "The group's name, standing alone. Inside a FormField the label names the group and this is left out.",
    },
    {
      name: "readOnly",
      type: "boolean",
      description:
        "schema-forms' second shape: every box keeps its tab stop and announces aria-readonly, and a change is refused.",
    },
  ],
  example: `<CheckboxGroup legend={t("channels")} options={channels} value={value} onValueChange={setValue} />`,
};
