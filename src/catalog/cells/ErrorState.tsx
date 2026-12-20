import { sampleRequestId } from "@/catalog/fixtures";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import type { ErrorStateKind } from "@/components/ui/error-state";
import { is, type CatalogRenderer } from "../cell-kit";

export const errorStateCell: CatalogRenderer = ({ state, variant, t }) => {
  const kind = (variant.kind ?? "error") as ErrorStateKind;
  const minimal = is(state, "minimal");
  const message = minimal
    ? undefined
    : is(state, "long")
      ? new Array(5).fill(t("error-body")).join(" ")
      : t("error-body");
  const requestId = minimal ? undefined : sampleRequestId;

  // The union is doing its job here: the two kinds that cannot be retried
  // will not typecheck with an onRetry, so the catalogue cannot show one.
  return kind === "error" ? (
    <ErrorState message={message} requestId={requestId} onRetry={() => {}} className="w-full" />
  ) : (
    <ErrorState
      kind={kind}
      message={message}
      requestId={requestId}
      action={
        <Button size="sm" variant="outline">
          {t("go-back")}
        </Button>
      }
      className="w-full"
    />
  );
};
