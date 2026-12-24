import type { CatalogMeta } from "../types";

export const saveBarEntry: CatalogMeta = {
  name: "SaveBar",
  importPath: "@/components/ui/save-bar",
  sourcePath: "src/components/ui/save-bar.tsx",
  kind: "composed",
  summary: "The foot of a form page: Cancel and one main action, always in view.",
  whenNotToUse:
    "A form in a dialog or a sheet uses that surface's own footer. A page has one of these, so anything else it can do to the record belongs in its overflow menu and not beside Save.",
  keywords: ["save", "sticky footer", "form actions", "submit", "unsaved changes", "conflict"],
  skills: ["schema-forms", "responsive", "ux"],
  related: ["SchemaForm", "FormField", "Modal"],
  variants: {},
  states: ["default", "loading", "disabled", "error"],
  props: [
    {
      name: "submitLabel",
      type: "string",
      required: true,
      description: "The one main action. It submits the form around it, or the one named by form.",
    },
    {
      name: "onCancel",
      type: "() => void",
      description: "Draws Cancel before the main action. Without it there is one button.",
    },
    {
      name: "saving",
      type: "boolean",
      default: "false",
      description: "The save is in flight: the main action is busy and Cancel waits.",
    },
    {
      name: "dirty",
      type: "boolean",
      default: "false",
      description:
        "Says there are unsaved changes, with a marker dot, unless status has something else to say. From md the bar is an inset card over the end of the form; on a phone a strip.",
    },
    {
      name: "conflict",
      type: "{ onReload: () => void }",
      description:
        "Somebody else saved first and the server refused. The bar says the changes are still here and offers the newer version.",
    },
  ],
  example: `<SaveBar submitLabel={t("save")} onCancel={leave} saving={pending} dirty={dirty} />`,
};
