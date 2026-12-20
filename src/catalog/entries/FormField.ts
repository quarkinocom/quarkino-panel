import type { CatalogMeta } from "../types";

export const formFieldEntry: CatalogMeta = {
  name: "FormField",
  importPath: "@/components/ui/form-field",
  sourcePath: "src/components/ui/form-field.tsx",
  kind: "primitive",
  summary: "Owns the label, description and error association for one control.",
  whenNotToUse:
    "Never skip it for a form control. A control assembled by hand can forget an association; one wrapped here cannot, because it never writes the wiring itself.",
  keywords: [
    "label",
    "error",
    "description",
    "field",
    "association",
    "aria-describedby",
    "checkbox row",
    "label beside the control",
    "horizontal field",
  ],
  skills: ["schema-forms", "a11y-rtl", "component-standards"],
  related: ["Input", "Textarea", "Combobox", "FieldSet"],
  variants: {
    orientation: ["vertical", "horizontal"],
    status: ["none", "shown"],
  },
  states: ["default", "invalid", "required", "disabled", "overflow"],
  formControl: {
    notApplicable: {
      filled:
        "FormField holds no value of its own. Filled belongs to whichever control it wraps, and every one of those declares it separately.",
    },
  },
  props: [
    {
      name: "status",
      type: "React.ReactNode",
      description:
        "A standing fact shown beside the field's name — Active, Beta, Deprecated, a count. Rendered *beside* the `<label>` rather than inside it and joined into the aria-describedby this component already assembles, because a label's text content is the accessible name of its control: measured with Playwright's own name computation, the source block's badge inside the label gave its input the name \"Endpoint URL Active\". Beside plus described keeps the name clean and still announces the status.",
    },
    {
      name: "label",
      type: "ReactNode",
      required: true,
      description: "Associated with the control through a generated id.",
    },
    {
      name: "description",
      type: "ReactNode",
      description: "Helper text, announced with the control.",
    },
    {
      name: "error",
      type: "ReactNode",
      description: "When present the field is invalid and the message is announced.",
    },
    { name: "required", type: "boolean", description: "Sets aria-required on the control." },
    {
      name: "orientation",
      type: '"vertical" | "horizontal"',
      default: '"vertical"',
      description:
        "Where the control sits relative to its label. horizontal is for a control that is a mark rather than a box — a checkbox, a switch, a radio — where a 20px square under a full-width label is a layout nobody chose. The control is wrapped shrink-0, so a w-full input handed to a horizontal field cannot squeeze its own label out of the row: if the control wants the whole width, the field is vertical.",
    },
  ],
  example: `<FormField label="Email" description="We never share it." required>
  <Input type="email" />
</FormField>

<FormField label={t("send-a-copy")} orientation="horizontal">
  <Checkbox />
</FormField>`,
};
