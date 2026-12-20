import { FieldCell } from "@/catalog/field-cells";
import { type CatalogRenderer } from "../cell-kit";

export const checkboxFieldCell: CatalogRenderer = (args) => <FieldCell {...args} type="CHECKBOX" />;
