import { Button } from "@/components/ui/button";
import { DropZone } from "@/components/ui/drop-zone";
import { is, type CatalogRenderer } from "../cell-kit";

export const dropZoneCell: CatalogRenderer = ({ state, t }) => {
  const long = is(state, "long");
  const disabled = is(state, "disabled");
  return (
    <DropZone
      className="w-full"
      label={long ? t("drop-long-label") : t("drop-label")}
      activeLabel={t("drop-active")}
      description={long ? t("drop-long-hint") : t("drop-hint")}
      disabled={disabled}
      disabledLabel={t("drop-full")}
      onFiles={() => {}}
    >
      <Button size="sm" variant="outline" disabled={disabled}>
        {t("choose")}
      </Button>
    </DropZone>
  );
};
