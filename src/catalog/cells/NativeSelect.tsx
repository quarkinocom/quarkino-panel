import { FormField } from "@/components/ui/form-field";
import { NativeSelect } from "@/components/ui/native-select";
import { asField, is, options, type CatalogRenderer } from "../cell-kit";

export const nativeSelectCell: CatalogRenderer = ({ state, t }) => (
  <FormField label={t("region")} {...asField(state, t)}>
    <NativeSelect
      defaultValue={is(state, "filled", "overflow") ? "b" : ""}
      disabled={is(state, "disabled")}
    >
      <option value="" disabled>
        {t("choose")}
      </option>
      {/* The OS draws the popup, but the *closed* control is ours, and a
          selected label longer than it is where the layout gives. */}
      {(is(state, "overflow")
        ? options.map((option, index) =>
            index === 1 ? { ...option, label: t("long-option") } : option,
          )
        : options
      ).map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </NativeSelect>
  </FormField>
);
