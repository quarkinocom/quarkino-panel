"use client";

import * as React from "react";

import {
  sampleRouteColumns,
  sampleRouteRefusal,
  sampleRouteRows,
  sampleRoutes,
} from "@/catalog/fixtures";
import { Button } from "@/components/ui/button";
import { RoutingGrid, type RouteChange } from "@/components/ui/routing-grid";
import type { CatalogState } from "@/catalog/types";
import type { AppError } from "@/lib/api/app-error";
import { is, type CatalogRenderer } from "../cell-kit";

const FAILED_LOAD: AppError = { code: "INTERNAL", message: "", status: 500 };
const nothing = () => {};

function RoutingGridCell({
  state,
  columnCount,
  t,
}: {
  state: CatalogState;
  columnCount: string;
  t: (key: string) => string;
}) {
  // Quarkino's grid is one column wide today, and that is its shape rather
  // than a lesser version of the other: `one` is that product's grid.
  const columns = columnCount === "one" ? sampleRouteColumns.slice(0, 1) : sampleRouteColumns;
  const [routes, setRoutes] = React.useState(sampleRoutes);
  // Refuses the team room for new-device sign-ins once, so pressing it shows
  // the partial state: that cell back as it was, marked, with a retry.
  const [refused] = React.useState(() => new Set<string>());
  const setRoute = (change: RouteChange, signal: AbortSignal) =>
    new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        const key = `${change.row}/${change.column}`;
        if (change.row === "sign-in-new-device" && !refused.has(key)) {
          refused.add(key);
          reject({ code: "CONFLICT", message: sampleRouteRefusal, status: 409 } satisfies AppError);
          return;
        }
        setRoutes((before) =>
          change.on
            ? [...before, { row: change.row, column: change.column }]
            : before.filter((r) => !(r.row === change.row && r.column === change.column)),
        );
        resolve();
      }, 300);
      signal.addEventListener("abort", () => clearTimeout(timer));
    });

  return (
    <RoutingGrid
      label={t("routing-label")}
      rows={is(state, "loading") ? undefined : sampleRouteRows}
      columns={is(state, "loading") ? undefined : is(state, "empty") ? [] : columns}
      routes={routes}
      error={is(state, "error") ? FAILED_LOAD : null}
      setRoute={setRoute}
      onReload={nothing}
      emptyAction={
        <Button type="button" size="sm">
          {t("routing-add-destination")}
        </Button>
      }
    />
  );
}

export const routingGridCell: CatalogRenderer = ({ state, variant, t }) => (
  <RoutingGridCell state={state} columnCount={variant.columns!} t={t} />
);
