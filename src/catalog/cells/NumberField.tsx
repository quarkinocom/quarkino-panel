import { FieldCell } from "@/catalog/field-cells";
import { type CatalogRenderer } from "../cell-kit";

export const numberFieldCell: CatalogRenderer = (args) => <FieldCell {...args} type="NUMBER" />;
