import type { CatalogMeta } from "../types";

export const selectEntry: CatalogMeta = {
  name: "Select",
  importPath: "@/components/ui/select",
  sourcePath: "src/components/ui/select.tsx",
  kind: "primitive",
  summary: "A themeable select, for options the OS popup cannot draw.",
  whenNotToUse:
    "A list of words does not need this — NativeSelect brings semantics, typeahead and the platform picker on a phone for free. Searching or loading from a server is Combobox, and so is choosing more than one: its multiple mode already has the chips and the Backspace, and a third picker is what this field exists to prevent. An adornment is decoration and never the message — it is hidden from a screen reader by construction and from a colour-blind reader by hue, so the option's own words have to carry the meaning.",
  keywords: [
    "dropdown",
    "options",
    "styled",
    "custom",
    "pick one",
    "icon",
    "status dot",
    "avatar",
    "grouped options",
  ],
  skills: ["component-standards", "a11y-rtl", "design-system"],
  related: ["NativeSelect", "Combobox", "StatusChip"],
  variants: { option: ["text", "dot", "icon"] },
  states: [
    "default",
    "focus-visible",
    "filled",
    "invalid",
    "required",
    "disabled",
    "overflow",
    "long",
  ],
  overlay: {
    open: "click",
    states: ["long"],
  },
  formControl: {},
  props: [
    { name: "value", type: "string", description: "Controlled value." },
    {
      name: "adornment",
      type: "React.ReactNode",
      description:
        "On SelectItem: a dot, an icon or an avatar at the start of the option. It appears in the closed trigger too — Radix portals the item's content there, so nothing has to be drawn twice. Hidden from the accessible name, so the label still says everything.",
    },
    {
      name: "tone",
      type: "StatusTone",
      description:
        "On SelectDot: the same six tones as StatusChip, so one status does not get two palettes.",
    },
    {
      name: "disabled",
      type: "boolean",
      description: "On SelectItem, removes it from arrow-key navigation.",
    },
  ],
  example: `<Select value={value} onValueChange={setValue}>\n  <SelectTrigger><SelectValue placeholder={t("choose")} /></SelectTrigger>\n  <SelectContent>\n    <SelectGroup>\n      <SelectLabel>{t("group")}</SelectLabel>\n      <SelectItem value="a" adornment={<SelectDot tone="success" />}>\n        {t("running")}\n      </SelectItem>\n      <SelectItem value="b" adornment={<Globe className="size-4" />}>\n        {t("public")}\n      </SelectItem>\n    </SelectGroup>\n  </SelectContent>\n</Select>`,
};
