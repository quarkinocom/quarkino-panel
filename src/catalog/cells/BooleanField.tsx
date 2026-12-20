import { FieldCell } from "@/catalog/field-cells";
import { type CatalogRenderer } from "../cell-kit";

export const booleanFieldCell: CatalogRenderer = (args) => <FieldCell {...args} type="BOOLEAN" />;
