import { CheckboxGroup } from "@/components/ui/checkbox-group";
import { FormField } from "@/components/ui/form-field";
import { asField, is, options, type CatalogRenderer } from "../cell-kit";

export const checkboxGroupCell: CatalogRenderer = ({ state, variant, t }) => {
  const shown = options.map((option, index) => ({
    ...option,
    // The first carries a description, so the line under a label is on the
    // page; under `overflow` it also carries the label that outruns its row.
    ...(index === 0 ? { description: t("option-description") } : {}),
    ...(index === 0 && is(state, "overflow") ? { label: t("long-option") } : {}),
  }));

  return (
    <FormField label={t("choose-several")} {...asField(state, t)}>
      <CheckboxGroup
        options={shown}
        // Nothing ticked is the honest default; `filled` is the one with a
        // choice in it, and `read-only` shows a value that cannot move.
        defaultValue={is(state, "filled", "read-only") ? ["a", "c"] : undefined}
        orientation={(variant.orientation ?? "vertical") as "vertical"}
        disabled={is(state, "disabled")}
        readOnly={is(state, "read-only")}
      />
    </FormField>
  );
};
