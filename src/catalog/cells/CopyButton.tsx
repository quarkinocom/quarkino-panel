import { CopyButton } from "@/components/ui/copy-button";
import { is, type CatalogRenderer } from "../cell-kit";

export const copyButtonCell: CatalogRenderer = ({ state, variant, t }) => (
  <CopyButton
    variant={(variant.variant ?? "ghost") as "ghost"}
    size={(variant.size ?? "md") as "md"}
    disabled={is(state, "disabled")}
    value={t("long-record")}
    copiedLabel={t("copied")}
  >
    {t("copy")}
  </CopyButton>
);
