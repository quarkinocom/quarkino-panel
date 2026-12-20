import type { CatalogMeta } from "../types";

export const nativeSelectEntry: CatalogMeta = {
  name: "NativeSelect",
  importPath: "@/components/ui/native-select",
  sourcePath: "src/components/ui/native-select.tsx",
  kind: "primitive",
  summary: "The platform select. The default for a plain list of options.",
  whenNotToUse:
    "When an option needs more than text — a swatch, a second line — the OS draws the popup and the design system cannot reach it. That is Select.",
  keywords: ["dropdown", "options", "choose", "pick one", "native"],
  skills: ["component-standards", "a11y-rtl"],
  related: ["Select", "Combobox", "RadioGroup"],
  variants: {},
  states: ["default", "focus-visible", "filled", "invalid", "required", "disabled", "overflow"],
  undemonstrated: {
    overflow:
      "A closed native select shows the option that is selected. The long one is drawn by the operating system's own popup, which the page can neither style nor measure.",
  },
  formControl: {},
  props: [{ name: "invalid", type: "boolean", description: "Forces the error border." }],
  example: `<FormField label="Plan">\n  <NativeSelect defaultValue="">\n    <option value="" disabled>Choose one</option>\n    <option value="pro">Pro</option>\n  </NativeSelect>\n</FormField>`,
};
