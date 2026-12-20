import * as React from "react";
import { CATALOG_NOW, sampleWidgets } from "@/catalog/fixtures";
import { DashboardGrid, registerBaseWidgetKinds } from "@/components/ui/dashboard-grid";
import {
  DEFAULT_DASHBOARD_RANGE,
  type DashboardRange,
  type DashboardWidget,
} from "@/lib/dashboard/types";
import { ClockProvider } from "@/hooks/useNow";
import { useArrangement } from "@/hooks/useArrangement";
import { localDashboardLayoutStore } from "@/lib/dashboard/local-store";
import { is, type CatalogRenderer, type RenderArgs } from "../cell-kit";

function DashboardGridCell({ state }: RenderArgs) {
  registerBaseWidgetKinds();

  // The arrangement is optimistic and rolls back, and the cell drives the real
  // hook rather than a `useState` that cannot fail — a cell that cannot show
  // the rollback is a cell demonstrating half the component.
  const initial = React.useMemo(() => sampleWidgets as unknown as DashboardWidget[], []);
  const arrangement = useArrangement(initial, localDashboardLayoutStore);
  const [refreshing, setRefreshing] = React.useState<string | null>(null);
  const [range, setRange] = React.useState<DashboardRange>(DEFAULT_DASHBOARD_RANGE);

  const shown = is(state, "empty") ? [] : arrangement.widgets;

  // Every widget carries a `cachedAt`, and a card whose age is read from the
  // wall clock is the same drifting cell as the timeline's. See `CATALOG_NOW`.
  return (
    <ClockProvider now={CATALOG_NOW}>
      <DashboardGrid
        widgets={shown}
        loading={is(state, "loading")}
        // `read-only` is the fork with no layout endpoint: the cards render and
        // the arrange controls are absent rather than present and inert.
        onChange={is(state, "read-only") ? undefined : arrangement.apply}
        announcement={arrangement.announcement}
        range={range}
        // `read-only` is also the fork with no range parameter: the window is
        // stated and not offered, rather than offered and ignored.
        onRangeChange={is(state, "read-only") ? undefined : setRange}
        onRefresh={(key) => {
          setRefreshing(key);
          setTimeout(() => setRefreshing(null), 900);
        }}
        refreshing={refreshing}
        className="w-full"
      />
    </ClockProvider>
  );
}

export const dashboardGridCell: CatalogRenderer = (args) => <DashboardGridCell {...args} />;
