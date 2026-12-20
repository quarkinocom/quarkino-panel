import { FieldCell } from "@/catalog/field-cells";
import { type CatalogRenderer } from "../cell-kit";

export const mediaFieldCell: CatalogRenderer = (args) => <FieldCell {...args} type="GALLERY" />;
