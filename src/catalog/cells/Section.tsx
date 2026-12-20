import { sampleRequestId } from "@/catalog/fixtures";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { NumberValue } from "@/components/ui/number-value";
import { Section } from "@/components/ui/section";
import { SkeletonText } from "@/components/ui/skeleton";
import { is, type CatalogRenderer } from "../cell-kit";

export const sectionCell: CatalogRenderer = ({ state, t }) => (
  <Section
    status={
      is(state, "loading")
        ? "loading"
        : is(state, "error")
          ? "error"
          : is(state, "empty")
            ? "empty"
            : // `zero` renders through the same `empty` slot with a different
              // body, and it had no branch here at all — so the cell below was
              // written, complete, and unreachable, and the `zero` cell drew
              // the ready content. The whole point in one ternary.
              is(state, "zero")
              ? "empty"
              : is(state, "partial")
                ? "partial"
                : "ready"
    }
    skeleton={<SkeletonText lines={2} />}
    errorMessage={t("panel-body")}
    requestId={sampleRequestId}
    onRetry={() => {}}
    empty={
      is(state, "zero") ? (
        <EmptyState
          variant="zero"
          value={<NumberValue value={0} compact={false} />}
          title={t("zero-title")}
          action={
            <Button size="sm" variant="outline">
              {t("zero-action")}
            </Button>
          }
        />
      ) : (
        <EmptyState
          title={t("empty-title")}
          action={<Button size="sm">{t("empty-action")}</Button>}
        />
      )
    }
    partial={
      <p className="text-theme-sm text-foreground-muted">
        <NumberValue value={2} /> / <NumberValue value={3} />
      </p>
    }
    className="min-h-16 w-full"
  >
    <p className="text-theme-sm text-foreground-muted">{t("panel-body")}</p>
  </Section>
);
