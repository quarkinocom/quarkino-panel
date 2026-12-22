import { FieldCell } from "@/catalog/field-cells";
import { registerPageFields } from "@/lib/pages/fields";
import { type CatalogRenderer } from "../cell-kit";

export const latinTextFieldCell: CatalogRenderer = (args) => {
  registerPageFields();
  return <FieldCell {...args} type="PAGE_LATIN" />;
};
