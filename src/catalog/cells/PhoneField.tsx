import { FieldCell } from "@/catalog/field-cells";
import { type CatalogRenderer } from "../cell-kit";

export const phoneFieldCell: CatalogRenderer = (args) => <FieldCell {...args} type="PHONE" />;
