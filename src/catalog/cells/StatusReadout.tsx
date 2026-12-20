import { sampleReadout, sampleReadoutLong } from "@/catalog/fixtures";
import { StatusReadout } from "@/components/ui/status-readout";
import type { StatusReadoutSide } from "@/components/ui/status-readout";
import { is, type CatalogRenderer } from "../cell-kit";

export const statusReadoutCell: CatalogRenderer = ({ state, variant, t }) => (
  <StatusReadout
    label={t("readout-label")}
    tone="success"
    side={(variant.side ?? "block-start") as StatusReadoutSide}
    items={is(state, "long") ? sampleReadoutLong : sampleReadout}
  />
);
