import { FieldCell } from "@/catalog/field-cells";
import { type CatalogRenderer } from "../cell-kit";

export const multiSelectFieldCell: CatalogRenderer = (args) => (
  <FieldCell {...args} type="MULTISELECT" />
);
