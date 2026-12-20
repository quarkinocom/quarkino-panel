import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { NumberValue } from "@/components/ui/number-value";
import { is, type CatalogRenderer } from "../cell-kit";

export const emptyStateCell: CatalogRenderer = ({ state, t }) => {
  if (is(state, "zero")) {
    return (
      <EmptyState
        variant="zero"
        value={<NumberValue value={0} compact={false} />}
        title={t("zero-title")}
        description={t("zero-body")}
        action={
          <Button size="sm" variant="outline">
            {t("zero-action")}
          </Button>
        }
        className="w-full"
      />
    );
  }
  const long = is(state, "long");
  return (
    <EmptyState
      title={t("empty-title")}
      description={
        is(state, "minimal")
          ? undefined
          : long
            ? new Array(6).fill(t("empty-body")).join(" ")
            : t("empty-body")
      }
      action={<Button size="sm">{t("empty-action")}</Button>}
      className="w-full"
    />
  );
};
