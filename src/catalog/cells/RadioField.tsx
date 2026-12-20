import { FieldCell } from "@/catalog/field-cells";
import { type CatalogRenderer } from "../cell-kit";

export const radioFieldCell: CatalogRenderer = (args) => <FieldCell {...args} type="RADIO" />;
