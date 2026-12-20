import { Spinner } from "@/components/ui/spinner";
import { type CatalogRenderer } from "../cell-kit";

export const spinnerCell: CatalogRenderer = ({ variant, t }) => (
  <Spinner
    size={(variant.size ?? "md") as "md"}
    // `none` and `hidden` are pixel-identical on purpose. What differs is the
    // accessibility tree — `role="status"` and a name against nothing at all —
    // which is exactly the difference a screenshot cannot hold and the shape
    // gate can: it collects every element carrying a `role`.
    label={variant.label === "none" ? undefined : t("loading-results")}
    showLabel={variant.label === "visible"}
  />
);
