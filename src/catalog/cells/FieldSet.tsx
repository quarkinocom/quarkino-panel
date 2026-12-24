import { FieldRow, FieldSet } from "@/components/ui/field-set";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { is, type CatalogRenderer, type RenderArgs } from "../cell-kit";

function FieldSetCell({ state, variant, t }: RenderArgs) {
  const look = variant.variant === "card" ? "card" : "plain";
  // A group with one field and nothing said about it — the floor, and the
  // thing `long` is measured against at the other end.
  if (is(state, "minimal")) {
    return (
      <FieldSet variant={look} legend={t("group-legend")}>
        <FormField label={t("email")}>
          <Input type="email" />
        </FormField>
      </FieldSet>
    );
  }

  // Three fields in one row, each with a label long enough to wrap, under a
  // legend and a description that both do the same. This is the cell that says
  // whether the row is keyed on the container or on the window: at ~296px it
  // must be a stack of three, and on a page it must be three columns.
  if (is(state, "long")) {
    return (
      <FieldSet
        variant={look}
        legend={t("group-long-legend")}
        description={t("group-long-description")}
      >
        <FieldRow>
          <FormField label={t("long-label")}>
            <Input />
          </FormField>
          <FormField label={t("long-label")}>
            <Input />
          </FormField>
          <FormField label={t("long-label")}>
            <Input />
          </FormField>
        </FieldRow>
        <FormField label={t("notes")}>
          <Input />
        </FormField>
      </FieldSet>
    );
  }

  return (
    <FieldSet
      variant={look}
      legend={t("group-legend")}
      description={t("group-description")}
      disabled={is(state, "disabled")}
    >
      <FieldRow>
        <FormField label={t("name")}>
          <Input />
        </FormField>
        <FormField label={t("email")}>
          <Input type="email" />
        </FormField>
      </FieldRow>
      {/* Not in the row, which is the whole of how a field takes the full
          width — there is no span prop to get wrong. */}
      <FormField label={t("region")}>
        <Input />
      </FormField>
    </FieldSet>
  );
}

export const fieldSetCell: CatalogRenderer = (args) => <FieldSetCell {...args} />;
