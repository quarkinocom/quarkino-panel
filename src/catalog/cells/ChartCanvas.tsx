import { sampleCategories, sampleErrorSeries, sampleRequestSeries } from "@/catalog/fixtures";
import { ChartCanvas } from "@/components/ui/chart-canvas";
import type { ChartKind } from "@/components/ui/chart-canvas";
import { is, type CatalogRenderer, type RenderArgs } from "../cell-kit";

function ChartCanvasCell({ state, variant, t }: RenderArgs) {
  const kind = (variant.kind ?? "line") as ChartKind;
  return (
    <ChartCanvas
      kind={kind}
      title={t("requests")}
      series={
        is(state, "empty")
          ? []
          : [
              { name: t("requests"), data: sampleRequestSeries.data },
              // A tone, not a slot: the errors series is red because it is
              // errors, not because it happens to be second.
              { name: t("errors"), data: sampleErrorSeries.data, tone: "danger" as const },
            ]
      }
      categories={sampleCategories}
      // Bars carry the emphasis, the kind a weekly chart is usually opened to
      // read one bar of.
      highlight={kind === "bar" ? { index: 5, label: t("this-week") } : undefined}
      loading={is(state, "loading")}
      empty={is(state, "empty")}
      height={kind === "sparkline" ? 80 : 200}
      className="w-full"
    />
  );
}

export const chartCanvasCell: CatalogRenderer = (args) => <ChartCanvasCell {...args} />;
