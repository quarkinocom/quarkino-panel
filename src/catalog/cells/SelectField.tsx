import { FieldCell } from "@/catalog/field-cells";
import { type CatalogRenderer } from "../cell-kit";

export const selectFieldCell: CatalogRenderer = (args) => <FieldCell {...args} type="SELECT" />;
