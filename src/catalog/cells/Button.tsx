import { Save } from "lucide-react";

import { Button } from "@/components/ui/button";
import { is, type CatalogRenderer } from "../cell-kit";

export const buttonCell: CatalogRenderer = ({ state, variant, t }) => {
  const size = (variant.size ?? "md") as "sm" | "md" | "icon";

  /*
   * The square reads the axis by changing what is *in* it, not only how it is
   * padded. A word in a 36px box is the clipping the size exists to
   * avoid, so the icon grid is drawn with a glyph and named with the same
   * string the worded grids print — which is also the demonstration that an
   * icon-only button still has a name.
   */
  const icon = size === "icon";

  return (
    <Button
      variant={(variant.variant ?? "primary") as "primary"}
      size={size}
      aria-label={icon ? t("save") : undefined}
      disabled={is(state, "disabled")}
      loading={is(state, "loading")}
      confirmed={is(state, "confirmed")}
      confirmedLabel={t("saved")}
    >
      {icon ? <Save aria-hidden="true" className="size-4" /> : t("save")}
    </Button>
  );
};
