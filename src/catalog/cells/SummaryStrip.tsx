import {
  sampleSummaryFigures,
  sampleSummaryFiguresLong,
  sampleSummaryFiguresMinimal,
  sampleRequestId,
} from "@/catalog/fixtures";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { SummaryStrip, type SummaryScope } from "@/components/ui/summary-strip";
import type { SummaryFigure } from "@/components/ui/summary-figure";
import { is, type CatalogRenderer } from "../cell-kit";

export const summaryStripCell: CatalogRenderer = ({ state, variant, t }) => {
  // The axis is the whole argument of the component: the two backends sit on
  // opposite sides of it, so both readings are on the page rather than one
  // being the default nobody looks at.
  const scope: SummaryScope = variant.scope === "all" ? "all" : "query";

  const figures: SummaryFigure[] = is(state, "long")
    ? sampleSummaryFiguresLong
    : is(state, "minimal")
      ? sampleSummaryFiguresMinimal
      : is(state, "zero")
        ? // Zero is a reading, not an absence: the same four cards, every one
          // of them measured at nothing. The denominators stay, so the meters
          // draw an empty rail rather than vanishing — which is what the
          // tinted track exists for.
          sampleSummaryFigures.map((figure) => ({ ...figure, value: 0 }))
        : is(state, "partial")
          ? sampleSummaryFigures.map((figure, index) =>
              index === 1 ? { ...figure, error: true } : figure,
            )
          : sampleSummaryFigures;

  return (
    <SummaryStrip
      figures={figures}
      scope={scope}
      label={t("region")}
      status={
        is(state, "loading")
          ? "loading"
          : is(state, "error")
            ? "error"
            : is(state, "empty")
              ? "empty"
              : "ready"
      }
      errorMessage={t("panel-body")}
      requestId={sampleRequestId}
      onRetry={() => {}}
      empty={
        // Empty is the query matching nothing, so the action that belongs here
        // is the one that widens it again.
        <EmptyState
          title={t("empty-title")}
          action={
            <Button size="sm" variant="outline">
              {t("empty-action")}
            </Button>
          }
        />
      }
    />
  );
};
