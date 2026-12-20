import { FieldCell } from "@/catalog/field-cells";
import { type CatalogRenderer } from "../cell-kit";

export const textareaFieldCell: CatalogRenderer = (args) => <FieldCell {...args} type="TEXTAREA" />;
