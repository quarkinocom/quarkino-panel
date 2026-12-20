import * as React from "react";
import { sampleBulkActions, samplePartialResult } from "@/catalog/fixtures";
import { BulkActionBar, BulkResults } from "@/components/ui/bulk-actions";
import { Button } from "@/components/ui/button";
import { formatNumber } from "@/lib/format";
import { useLocale } from "next-intl";
import { is, type CatalogRenderer, type RenderArgs } from "../cell-kit";

/**
 * `BulkActionBar` in the catalogue, with a stand-in server for the run.
 *
 * It answers with a partial success on purpose: the happy path is the one
 * state a bulk bar is never wrong about, and the one an operator sees least.
 */
function BulkCell({ state, t }: RenderArgs) {
  const locale = useLocale();
  const [cleared, setCleared] = React.useState(false);
  const count = cleared ? 0 : 12;

  if (is(state, "partial")) {
    return <BulkResults result={samplePartialResult} onDismiss={() => {}} className="w-full" />;
  }

  const actions = is(state, "empty")
    ? []
    : is(state, "long")
      ? sampleBulkActions.map((action) => ({
          ...action,
          label: `${action.label} ${action.label} ${action.label}`,
        }))
      : sampleBulkActions;

  return (
    <div className="w-full">
      <BulkActionBar
        count={count}
        countOnPage={5}
        actions={actions}
        subject={(n) => `${formatNumber(n, { locale })} ${t("table-label")}`}
        onRun={async (action, options) =>
          // The stand-in server. A real one is one POST for Quarkino or
          // many requests reduced by `collectBulkResults` for a backend with no bulk endpoint,
          // and this component cannot tell the difference.
          ({ ...samplePartialResult, action: action.action, dryRun: options.dryRun ?? false })
        }
        onClear={() => setCleared(true)}
      />
      {count === 0 && (
        <Button size="sm" variant="outline" onClick={() => setCleared(false)}>
          {t("open")}
        </Button>
      )}
    </div>
  );
}

export const bulkActionBarCell: CatalogRenderer = (args) => <BulkCell {...args} />;
