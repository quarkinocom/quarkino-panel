import type { CatalogMeta } from "../types";

export const referencePickerEntry: CatalogMeta = {
  name: "ReferencePicker",
  importPath: "@/components/ui/reference-picker",
  sourcePath: "src/components/ui/reference-picker.tsx",
  kind: "composed",
  summary: "A pointer at another record, shown as a record rather than an id.",
  whenNotToUse:
    "For a fixed list of options. That is NativeSelect, and a search box over eight choices is a search box over eight choices.",
  keywords: ["reference", "picker", "relation", "lookup", "async", "search", "record"],
  skills: ["schema-forms", "component-standards", "a11y-rtl", "ux"],
  related: ["Combobox", "ReferenceField", "TreeView"],
  variants: {},
  states: [
    "default",
    "filled",
    "invalid",
    "required",
    "disabled",
    "read-only",
    "empty",
    "overflow",
  ],
  overlay: {
    open: "click",
    states: ["empty"],
  },
  formControl: {},
  props: [
    {
      name: "readOnly",
      type: "boolean",
      description:
        "Passed straight to the combobox. The chosen records, their second line and the link that opens them are the value here, so read-only keeps them reachable rather than disabling them.",
    },
    {
      name: "fetcher",
      type: "ComboboxFetcher",
      required: true,
      description:
        "Combobox's contract unchanged: `limit` so the cap reaches the server rather than being applied to a full result set, and `signal` so a superseded keystroke cannot land on a fresher one.",
    },
    {
      name: "selected",
      type: "readonly ReferenceRecord[]",
      required: true,
      description:
        "A stored id is in no result set until somebody searches for it. Without these an editing form opens showing a raw id where a name should be, or shows nothing and looks empty. `href` and `badge` are what make the chosen value a record rather than a string.",
    },
  ],
  example: `<ReferencePicker\n  fetcher={search}\n  selected={known}\n  value={value}\n  onValueChange={setValue}\n/>`,
};
