import { FieldCell } from "@/catalog/field-cells";
import { type CatalogRenderer } from "../cell-kit";

export const richTextFieldCell: CatalogRenderer = (args) => <FieldCell {...args} type="RICHTEXT" />;
