import { FieldCell } from "@/catalog/field-cells";
import { type CatalogRenderer } from "../cell-kit";

export const textFieldCell: CatalogRenderer = (args) => <FieldCell {...args} type="TEXT" />;
