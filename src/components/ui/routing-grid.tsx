"use client";

import { useTranslations } from "next-intl";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { TableScroll } from "@/components/ui/table";
import { type AppError, isAppError } from "@/lib/api/app-error";
import { cn } from "@/lib/cn";

/** Something that happens: an event, in the fork's words. */
export interface RouteRow {
  id: string;
  label: string;
  description?: string;
}

/** Somewhere it can go: a channel, or a kind of channel. */
export interface RouteColumn {
  id: string;
  label: string;
}

export interface RouteChange {
  row: string;
  column: string;
  on: boolean;
}

export interface RoutingGridProps {
  /** Names the grid: its caption and its region. */
  label: string;
  /** `undefined` while loading. A fork whose backend lists no events declares them. */
  rows: readonly RouteRow[] | undefined;
  columns: readonly RouteColumn[] | undefined;
  /** The routes the server holds as on. */
  routes: readonly { row: string; column: string }[];
  error?: AppError | null;
  /**
   * Saves one cell. The fork's adapter turns it into what its backend does —
   * a subscription, a toggle, a removal. Resolve once saved, and have the
   * caller's `routes` follow (a refetch or a cache write).
   */
  setRoute: (change: RouteChange, signal: AbortSignal) => Promise<unknown>;
  /** The retry after the grid failed to load. */
  onReload: () => void;
  /** The next step when there is nowhere to route to yet — adding a destination. Required, as `EmptyState`'s is. */
  emptyAction: React.ReactNode;
  className?: string;
}

type Local =
  { on: boolean; status: "saving" | "saved" } | { on: boolean; status: "failed"; message: string };

const keyOf = (row: string, column: string) => `${row}\u0000${column}`;

/**
 * Things that happen against the places they can go, one cell one route.
 *
 * The part of notification routing that is common, and only that part.
 * Quarkino hangs a route off the event, and its cell also carries an audience
 * and a provider binding. So a cell here is on or off, and the
 * fork's `setRoute` decides what that means against its backend. **It fetches
 * nothing and names no channel type, no event and no provider.**
 *
 * Each cell saves on its own, which is why this is not `PermissionMatrix`:
 * that grid hands over a role's whole list because its endpoint replaces the
 * whole list, and a route that failed must show that it failed while its
 * neighbours saved. A refused cell goes back to what the server still holds,
 * is marked, and is listed above the grid with the reason and a retry.
 */
export function RoutingGrid({
  label,
  rows,
  columns,
  routes,
  error,
  setRoute,
  onReload,
  emptyAction,
  className,
}: RoutingGridProps) {
  const t = useTranslations("ui.routing");
  const failureId = React.useId();
  const [controllers] = React.useState(() => new Set<AbortController>());
  /**
   * What this screen has done since the server last answered. Kept beside the
   * `routes` it was made against: once the caller hands over a fresh answer,
   * a saved cell is the server's again, while a cell still saving or refused
   * keeps its mark.
   */
  const [local, setLocal] = React.useState<{
    against: RoutingGridProps["routes"];
    cells: ReadonlyMap<string, Local>;
  }>(() => ({ against: routes, cells: new Map() }));

  React.useEffect(
    () => () => {
      for (const controller of controllers) controller.abort();
    },
    [controllers],
  );

  const held = React.useMemo(
    () => new Set(routes.map((route) => keyOf(route.row, route.column))),
    [routes],
  );
  const cells = React.useMemo(
    () =>
      local.against === routes
        ? local.cells
        : new Map([...local.cells].filter(([, cell]) => cell.status !== "saved")),
    [local, routes],
  );

  const write = (key: string, cell: Local | null) =>
    setLocal((before) => {
      const next = new Map(
        before.against === routes
          ? before.cells
          : [...before.cells].filter(([, entry]) => entry.status !== "saved"),
      );
      if (cell) next.set(key, cell);
      else next.delete(key);
      return { against: routes, cells: next };
    });

  const save = (change: RouteChange) => {
    const key = keyOf(change.row, change.column);
    write(key, { on: change.on, status: "saving" });
    const controller = new AbortController();
    controllers.add(controller);
    setRoute(change, controller.signal)
      .then(
        () => {
          if (!controller.signal.aborted) write(key, { on: change.on, status: "saved" });
        },
        (failure: unknown) => {
          if (controller.signal.aborted) return;
          write(key, {
            on: change.on,
            status: "failed",
            message:
              isAppError(failure) && failure.message !== "" ? failure.message : t("failed-generic"),
          });
        },
      )
      .finally(() => controllers.delete(controller));
  };

  if (error) {
    return error.status === 403 || error.status === 404 ? (
      <ErrorState
        kind={error.status === 403 ? "forbidden" : "not-found"}
        message={error.message}
        requestId={error.requestId}
        className={className}
      />
    ) : (
      <ErrorState
        message={error.message}
        requestId={error.requestId}
        onRetry={onReload}
        className={className}
      />
    );
  }

  if (rows === undefined || columns === undefined) {
    return (
      <section aria-busy="true" aria-label={label} className={cn("grid w-full gap-2", className)}>
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-8 w-full" />
      </section>
    );
  }

  if (columns.length === 0) {
    // Nowhere to send anything: the next step is making somewhere.
    return (
      <EmptyState
        title={t("no-destinations-title")}
        description={t("no-destinations-body")}
        action={emptyAction}
        className={className}
      />
    );
  }

  if (rows.length === 0) {
    return (
      <EmptyState
        title={t("no-events-title")}
        description={t("no-events-body")}
        action={
          <Button type="button" variant="outline" size="sm" onClick={onReload}>
            {t("reload")}
          </Button>
        }
        className={className}
      />
    );
  }

  const rowLabel = new Map(rows.map((row) => [row.id, row.label]));
  const columnLabel = new Map(columns.map((column) => [column.id, column.label]));
  const failures = [...cells].filter(
    (entry): entry is [string, Extract<Local, { status: "failed" }>] =>
      entry[1].status === "failed",
  );
  // Numbered rather than derived from the key: row and column ids are the
  // backend's, and an id that `aria-describedby` splits on spaces must not
  // carry them.
  const describedBy = new Map(failures.map(([key], index) => [key, `${failureId}-${index}`]));

  return (
    <section aria-label={label} className={cn("flex w-full min-w-0 flex-col gap-3", className)}>
      {/* Always present, so a refusal that lands after focus moved on is heard. */}
      <p role="status" className="sr-only">
        {failures.length > 0 ? t("failed-title", { count: failures.length }) : ""}
      </p>
      {failures.length > 0 && (
        <Alert
          variant="danger"
          title={t("failed-title", { count: failures.length })}
          message={
            <ul className="grid gap-2">
              {failures.map(([key, cell]) => {
                const [row, column] = key.split("\u0000") as [string, string];
                return (
                  <li key={key} className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                    {/* The cell's description: the words, not the retry beside them. */}
                    <span id={describedBy.get(key)} className="flex min-w-0 flex-wrap gap-x-3">
                      <span className="text-foreground min-w-0 font-medium">
                        {t(cell.on ? "failed-on" : "failed-off", {
                          event: rowLabel.get(row) ?? row,
                          destination: columnLabel.get(column) ?? column,
                        })}
                      </span>
                      <span dir="auto" className="min-w-0 wrap-anywhere">
                        {cell.message}
                      </span>
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => save({ row, column, on: cell.on })}
                    >
                      {t("retry")}
                    </Button>
                  </li>
                );
              })}
            </ul>
          }
        />
      )}
      {/* The event column stays in view while the destinations scroll. */}
      <TableScroll label={label} pinFirstColumn>
        <table className="w-full border-collapse">
          <caption className="sr-only">{label}</caption>
          <thead>
            <tr className="bg-surface-raised">
              <th
                scope="col"
                // A floor for the events too. Once the grid scrolls, a column
                // with none shrinks to its longest word, labels break a word a
                // line, and where a label's script falls back to a system face
                // the line count is that face's, so two machines drew two heights.
                className="text-theme-xs text-foreground-subtle min-w-40 p-2 text-start"
              >
                {t("event")}
              </th>
              {columns.map((column) => (
                <th
                  key={column.id}
                  scope="col"
                  // A floor per destination, so a narrow grid clearly scrolls
                  // rather than sitting on the edge of fitting, where a hair of
                  // font metrics decided whether it grew a scrollbar and the
                  // same page drew two heights on two machines.
                  className="text-theme-sm text-foreground min-w-28 p-2 text-center font-medium"
                >
                  <span dir="auto">{column.label}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-border border-t">
                <th scope="row" className="p-2 text-start align-top font-normal">
                  <span dir="auto" className="text-theme-sm text-foreground block font-medium">
                    {row.label}
                  </span>
                  {row.description && (
                    <span dir="auto" className="text-theme-xs text-foreground-muted block">
                      {row.description}
                    </span>
                  )}
                </th>
                {columns.map((column) => {
                  const key = keyOf(row.id, column.id);
                  const cell = cells.get(key);
                  // A refused cell shows what the server still holds, not what was asked.
                  const on = cell && cell.status !== "failed" ? cell.on : held.has(key);
                  const saving = cell?.status === "saving";
                  return (
                    <td
                      key={column.id}
                      aria-busy={saving || undefined}
                      className="p-2 text-center align-top"
                    >
                      <span className="inline-flex">
                        <Checkbox
                          checked={on}
                          aria-label={t("route", { event: row.label, destination: column.label })}
                          aria-invalid={cell?.status === "failed" || undefined}
                          aria-describedby={describedBy.get(key)}
                          // Not `disabled` while saving: that would drop the
                          // focus of the operator who just pressed it.
                          onCheckedChange={(next) => {
                            if (saving) return;
                            save({ row: row.id, column: column.id, on: next === true });
                          }}
                        />
                      </span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </TableScroll>
    </section>
  );
}
