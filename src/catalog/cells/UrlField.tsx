import { FieldCell } from "@/catalog/field-cells";
import { type CatalogRenderer } from "../cell-kit";

export const urlFieldCell: CatalogRenderer = (args) => <FieldCell {...args} type="URL" />;
