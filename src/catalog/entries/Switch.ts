import type { CatalogMeta } from "../types";

export const switchEntry: CatalogMeta = {
  name: "Switch",
  importPath: "@/components/ui/switch",
  sourcePath: "src/components/ui/switch.tsx",
  kind: "primitive",
  summary: "A setting that takes effect when flipped.",
  whenNotToUse:
    "A value that only applies when a form is submitted should be a Checkbox — a Switch promises the change already happened.",
  keywords: ["on off", "setting", "enable", "disable", "boolean"],
  skills: ["schema-forms", "a11y-rtl", "ux"],
  related: ["Checkbox", "Toggle"],
  variants: {},
  states: ["default", "hover", "focus-visible", "filled", "invalid", "required", "disabled"],
  formControl: {
    notApplicable: {
      overflow:
        "A switch is on or off. Nothing here grows with what a person typed; the label that can is FormField's, and FormField declares overflow.",
    },
  },
  props: [{ name: "checked", type: "boolean", description: "Controlled state." }],
  example: `<FormField label="Notifications">\n  <Switch checked={on} onCheckedChange={setOn} />\n</FormField>`,
};
