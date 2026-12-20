import { FieldCell } from "@/catalog/field-cells";
import { type CatalogRenderer } from "../cell-kit";

export const referenceFieldCell: CatalogRenderer = (args) => (
  <FieldCell {...args} type="REFERENCE" />
);
