import type { CatalogMeta } from "../types";

export const schemaFormEntry: CatalogMeta = {
  name: "SchemaForm",
  importPath: "@/components/ui/schema-form",
  sourcePath: "src/components/ui/schema-form.tsx",
  kind: "composed",
  summary: "A form rendered from field metadata, with validation derived from it.",
  whenNotToUse:
    "For a form whose fields you know at build time — sign-in, a search bar. Describing three inputs as JSON to render them back is work for no reader.",
  keywords: ["form", "schema", "metadata", "json", "fields", "validation", "dynamic", "registry"],
  skills: ["schema-forms", "component-standards", "a11y-rtl", "data-layer", "i18n"],
  related: ["FormField", "Input", "Textarea", "Combobox"],
  variants: {},
  // `required` is not here, and its absence is a decision: the metadata this
  // form renders already has required fields in it, so a `required` cell was
  // byte-for-byte the `default` one — a state that could never differ, which
  // was counted among the 37.
  states: ["default", "minimal", "filled", "invalid", "disabled"],
  undemonstrated: {
    invalid:
      "The errors arrive as a server rejection thrown from onSubmit, so the form is untouched until somebody presses Save.",
  },
  props: [
    {
      name: "errorSummary",
      type: "boolean",
      description:
        "A list of what is wrong above the form on a failed submit, each entry a link that puts the cursor in its field. Announced once, by taking focus — never a live region per blur. For a long form; a short one has its errors in view.",
    },
    {
      name: "config.equals",
      type: "string",
      description:
        "On a field's metadata: the key of a sibling this value must equal — confirm password, repeat the email. Reports must-match, naming the other field by its label.",
    },
    {
      name: "fields[].width",
      type: '"half"',
      description: "Two neighbouring halves share a row where the form has room for both.",
    },
    {
      name: "fields",
      type: "readonly FieldMetadata[]",
      required: true,
      description:
        "As the server described them. `type` is a plain string on that surface, not an enum — which is what lets a fork register one the base has never heard of.",
    },
    {
      name: "onSubmit",
      type: "(values) => Promise<void>",
      required: true,
      description:
        "Throw an AppError with `fields` to reject: the adapter has already flattened it to the same dotted paths the client rules use, so both land on the same input. Anything else thrown, or a path no input has, is said above the fields.",
    },
    {
      name: "successMessage",
      type: "string",
      required: true,
      description:
        "Required, because a form cannot know the word and “Success” says nothing. A form that submits without saying what happened does not compile.",
    },
    {
      name: "defaultValues",
      type: "FormValues",
      description:
        "In server shape. Each registered type's `parse` converts it in, and `serialise` converts it back out on submit.",
    },
    {
      name: "onChange",
      type: "(values) => void",
      description:
        "Optional. The form holds its own values — a controlled long form re-renders every field on every keystroke.",
    },
  ],
  example: `registerField<string>("PHONE", { control: PhoneField, empty: () => "" });\n\n<SchemaForm\n  fields={metadata.fields}\n  defaultValues={record}\n  submitLabel={t("save")}\n  successMessage={t("saved")}\n  onSubmit={(values) => api.update(id, values)}\n/>`,
};
