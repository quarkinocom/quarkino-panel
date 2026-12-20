import { Toggle } from "@/components/ui/toggle";
import { is, type CatalogRenderer } from "../cell-kit";

export const toggleCell: CatalogRenderer = ({ state, variant, t }) => (
  <Toggle
    variant={(variant.variant ?? "default") as "default"}
    size={(variant.size ?? "md") as "md"}
    disabled={is(state, "disabled")}
    defaultPressed={is(state, "active")}
  >
    {t("bold")}
  </Toggle>
);
