import { Gauge } from "@/components/ui/gauge";
import { is, type CatalogRenderer, type RenderArgs } from "../cell-kit";

function GaugeCell({ state, variant, t }: RenderArgs) {
  const tone = (variant.tone ?? "primary") as "primary";
  return (
    <Gauge
      title={t("requests")}
      value={is(state, "zero") ? 0 : 62}
      max={100}
      target={{ value: 80, label: t("soft-limit") }}
      tone={tone}
      className="w-full"
    />
  );
}

export const gaugeCell: CatalogRenderer = (args) => <GaugeCell {...args} />;
