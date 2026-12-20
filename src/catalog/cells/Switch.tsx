import { FormField } from "@/components/ui/form-field";
import { Switch } from "@/components/ui/switch";
import { asField, is, type CatalogRenderer } from "../cell-kit";

export const switchCell: CatalogRenderer = ({ state, t }) =>
  is(state, "filled", "invalid", "required") ? (
    <FormField label={t("active")} {...asField(state, t)}>
      <Switch defaultChecked={is(state, "filled")} />
    </FormField>
  ) : (
    <div className="flex items-center gap-4">
      <Switch aria-label={t("active")} defaultChecked disabled={is(state, "disabled")} />
      <Switch aria-label={t("notes")} disabled={is(state, "disabled")} />
    </div>
  );
