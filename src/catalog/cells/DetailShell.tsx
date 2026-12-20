import { sampleDetail, sampleRequestId } from "@/catalog/fixtures";
import { Button } from "@/components/ui/button";
import { DetailShell } from "@/components/ui/detail-shell";
import { is, type CatalogRenderer } from "../cell-kit";

export const detailShellCell: CatalogRenderer = ({ state, t }) => {
  const many = is(state, "long");
  const tabs = (many ? sampleDetail.manyTabs : sampleDetail.tabs).map((tab) => ({
    ...tab,
    content: <p className="text-theme-sm text-foreground-muted">{t("panel-body")}</p>,
  }));
  return (
    <DetailShell
      status={
        is(state, "loading")
          ? "loading"
          : is(state, "error")
            ? "error"
            : is(state, "empty")
              ? "not-found"
              : is(state, "disabled")
                ? "forbidden"
                : "ready"
      }
      title={many ? sampleDetail.longTitle : sampleDetail.title}
      subtitle={is(state, "minimal") ? undefined : sampleDetail.subtitle}
      state={{ tone: "success", label: t("tone-success") }}
      breadcrumb={sampleDetail.breadcrumb}
      actions={
        <>
          <Button size="sm" variant="outline">
            {t("save")}
          </Button>
          <Button size="sm" variant="danger">
            {t("delete")}
          </Button>
        </>
      }
      tabs={tabs}
      metadata={
        is(state, "minimal") ? undefined : (
          <>
            <p className="text-theme-xs text-foreground-subtle">{t("notes")}</p>
            <p className="text-theme-sm text-foreground-muted">{t("panel-body")}</p>
          </>
        )
      }
      error={{
        code: "UNKNOWN_ERROR",
        message: t("error-body"),
        requestId: sampleRequestId,
        status: 500,
      }}
      onRetry={() => {}}
      recovery={
        <Button size="sm" variant="outline">
          {t("go-back")}
        </Button>
      }
      // A distinct param per cell, because six shells share one page here and
      // one `?tab=` between them would make every cell follow every click.
      tabParam={`tab-${state}`}
      className="w-full"
    />
  );
};
