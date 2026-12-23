import type { CatalogMeta } from "../types";

export const fieldSetEntry: CatalogMeta = {
  name: "FieldSet",
  importPath: "@/components/ui/field-set",
  sourcePath: "src/components/ui/field-set.tsx",
  kind: "layout",
  summary:
    "Several fields that belong together, named once — and the row that puts them side by side.",
  whenNotToUse:
    "It groups fields and nothing else. A bounded box around one subject's content is a Card, which paints a surface and carries no semantics; a region that loads, fails or comes back empty is a Section, which owns the five states this has none of. One control's label, description and error is still FormField, and a legend is not a substitute for one — it names the group and says nothing about any field inside it. It is also not a heading: a legend is not in the document outline, so a group the page's structure should list wants a real heading above the fieldset rather than the fieldset instead of one. And FieldRow is for fields that are peers — a run of controls acting on one thing is a ButtonGroup, and a table of values is a Table.",
  keywords: [
    "fieldset",
    "legend",
    "group",
    "field group",
    "form section",
    "side by side",
    "two columns",
    "form layout",
    "section",
  ],
  skills: ["schema-forms", "a11y-rtl", "component-standards", "responsive"],
  related: ["FormField", "SchemaForm", "Card", "Section"],
  variants: { variant: ["plain", "card"] },
  states: ["default", "minimal", "long", "disabled"],
  props: [
    {
      name: "legend",
      type: "ReactNode",
      required: true,
      description:
        "Rendered as the <legend>, which is what gives the whole group its accessible name. It is the first child of the fieldset because that is the only position in which a legend is one — anywhere else it is a legend-shaped block with no relation to the group.",
    },
    {
      name: "description",
      type: "ReactNode",
      description:
        "One line about the group, associated through aria-describedby rather than merely printed under the legend. A fieldset takes its name from the legend and nothing at all from the paragraph below it.",
    },
    {
      name: "variant",
      type: '"plain" | "card"',
      default: '"plain"',
      description:
        "plain is a legend over a stack, for a group inside something that already draws a box. card is a form's section: the group is the card and the legend is its header, inside the border. SchemaForm draws its top-level groups as cards.",
    },
    {
      name: "disabled",
      type: "boolean",
      description:
        "The native attribute, so every control inside is switched off by the platform. FormField reads it too, because a <label> is not a form control and takes no :disabled — without that the group draws full-strength labels over faded inputs.",
    },
    {
      name: "children",
      type: "ReactNode",
      required: true,
      description:
        "Stacked. A run of fields that belongs side by side goes in a FieldRow; a field that must have the whole width is simply not in one.",
    },
  ],
  example: `<FieldSet legend={t("contact")} description={t("contact-help")}>
  <FieldRow>
    <FormField label={t("given-name")}>
      <Input />
    </FormField>
    <FormField label={t("family-name")}>
      <Input />
    </FormField>
  </FieldRow>
  <FormField label={t("email")}>
    <Input type="email" />
  </FormField>
</FieldSet>`,
};
