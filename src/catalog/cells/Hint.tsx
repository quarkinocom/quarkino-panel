import { Hint } from "@/components/ui/hint";
import { type CatalogRenderer } from "../cell-kit";

export const hintCell: CatalogRenderer = () => (
  <Hint labelKey="topic.palette-title" bodyKey="topic.palette-body" />
);
