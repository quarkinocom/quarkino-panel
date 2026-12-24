"use client";

import { useTranslations } from "next-intl";
import * as React from "react";

import { Checkbox } from "@/components/ui/checkbox";
import type { DataColumn } from "@/components/ui/data-table";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";

/**
 * Which column goes where on a phone's card, by column id.
 *
 * Without one, the card carries every shown column under its own heading:
 * long, and nothing is lost. A list worth scanning names the few that matter.
 */
export interface DataTableCard {
  /** The record's name. Defaults to the row header. */
  title?: string;
  /** Under the name. */
  sub?: string;
  /** Status, on a line of its own with `meta`. */
  chips?: readonly string[];
  /** Short facts, on one line and separated. */
  meta?: readonly string[];
  /** The one figure at the end, drawn over its column's heading. */
  end?: string;
}

interface DataTableCardsProps<T> {
  columns: readonly DataColumn<T>[];
  headerIndex: number;
  rows: readonly T[];
  rowKey: (row: T) => string;
  label: string;
  card?: DataTableCard;
  loading: boolean;
  placeholders: number;
  dimmed: boolean;
  selection?: {
    selected: ReadonlySet<string>;
    selectable: (id: string, row: T) => boolean;
    onToggle: (id: string, checked: boolean) => void;
    label: string;
  };
  expansion?: {
    expanded: ReadonlySet<string>;
    expandable: (id: string, row: T) => boolean;
    panelId: (id: string) => string;
    render: (row: T, id: string) => React.ReactNode;
    /** The table's own disclosure button, so both renderings share it. */
    control: (id: string, open: boolean) => React.ReactNode;
  };
  /** Its own border and corners; off where the list already sits in a card. */
  framed?: boolean;
}

/** The table's rows as a phone reads them: one card each, down the page. */
export function DataTableCards<T>({
  columns,
  headerIndex,
  rows,
  rowKey,
  label,
  card,
  loading,
  placeholders,
  dimmed,
  selection,
  expansion,
  framed = true,
}: DataTableCardsProps<T>) {
  const t = useTranslations("tables.data");
  const byId = (id: string | undefined) =>
    id === undefined ? undefined : columns.find((column) => column.id === id);
  const listed = (ids: readonly string[] | undefined) =>
    (ids ?? []).flatMap((id) => byId(id) ?? []);

  const title = byId(card?.title) ?? columns[headerIndex];
  // A column whose heading is only for a screen reader is the actions column.
  const actions = columns.filter((column) => column.headerHidden && column !== title);
  // The same column is not said twice: a card whose title is left to the first column
  // and whose line under it names that column too would draw one link as two.
  const named = byId(card?.sub);
  const sub = named === title ? undefined : named;
  const chips = listed(card?.chips);
  const meta = listed(card?.meta);
  const end = byId(card?.end);
  const facts = card ? [] : columns.filter((column) => column !== title && !column.headerHidden);

  return (
    <ul
      aria-label={label}
      className={cn(
        "divide-border divide-y transition-opacity",
        framed && "border-border bg-surface rounded-surface overflow-hidden border",
        dimmed && "opacity-60",
      )}
    >
      {loading
        ? Array.from({ length: placeholders }, (_, index) => (
            <li key={index} className="flex flex-col gap-2 p-4">
              <Skeleton className="h-5 w-40 max-w-full" />
              <Skeleton className="h-4 w-24" />
            </li>
          ))
        : rows.map((row) => {
            const id = rowKey(row);
            // An empty value says nothing on a line of short facts: left out, not «· —».
            const said = meta.filter((column) => !column.blank?.(row));
            const selected = selection?.selected.has(id) ?? false;
            const canExpand = expansion?.expandable(id, row) ?? false;
            const open = canExpand && (expansion?.expanded.has(id) ?? false);
            const nameId = expansion ? `${expansion.panelId(id)}-name` : undefined;
            return (
              <li
                key={id}
                data-selected={selected || undefined}
                className={cn("flex flex-col gap-2 p-4", selected && "bg-primary-subtle")}
              >
                <div className="flex items-start gap-3">
                  {selection && (
                    <Checkbox
                      checked={selected}
                      disabled={!selection.selectable(id, row)}
                      onCheckedChange={(checked) => selection.onToggle(id, checked === true)}
                      aria-label={selection.label}
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div
                      id={nameId}
                      className="text-foreground text-theme-sm font-semibold break-words"
                    >
                      {title?.cell(row)}
                    </div>
                    {sub && (
                      <div className="text-theme-xs text-foreground-subtle break-words">
                        {sub.cell(row)}
                      </div>
                    )}
                  </div>
                  {end && (
                    <dl className="flex shrink-0 flex-col-reverse items-end">
                      <dt className="text-theme-xs text-foreground-subtle">{end.header}</dt>
                      <dd className="text-theme-sm text-foreground font-semibold tabular-nums">
                        {end.cell(row)}
                      </dd>
                    </dl>
                  )}
                  {canExpand && expansion?.control(id, open)}
                  {actions.map((column) => (
                    <div key={column.id} className="-me-2 -mt-1 shrink-0">
                      {column.cell(row)}
                    </div>
                  ))}
                </div>

                {(chips.length > 0 || said.length > 0) && (
                  <div className="text-theme-xs text-foreground-muted flex flex-wrap items-center gap-x-2 gap-y-1.5">
                    {chips.map((column) => (
                      <React.Fragment key={column.id}>{column.cell(row)}</React.Fragment>
                    ))}
                    {said.map((column, index) => (
                      <React.Fragment key={column.id}>
                        {index > 0 && <span aria-hidden="true">{t("card-separator")}</span>}
                        <span className="min-w-0 break-words">
                          <span className="sr-only">{column.header} </span>
                          {column.cell(row)}
                        </span>
                      </React.Fragment>
                    ))}
                  </div>
                )}

                {facts.length > 0 && (
                  <dl className="text-theme-sm flex flex-col gap-1.5">
                    {facts.map((column) => (
                      <div key={column.id} className="flex items-baseline justify-between gap-4">
                        <dt className="text-theme-xs text-foreground-subtle shrink-0">
                          {column.header}
                        </dt>
                        <dd
                          className={cn(
                            "text-foreground-muted min-w-0 text-end break-words",
                            column.numeric && "tabular-nums",
                          )}
                        >
                          {column.cell(row)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}

                {open && expansion && (
                  <div
                    id={expansion.panelId(id)}
                    role="group"
                    aria-labelledby={nameId}
                    className="bg-surface-raised rounded-panel p-3"
                  >
                    {expansion.render(row, id)}
                  </div>
                )}
              </li>
            );
          })}
    </ul>
  );
}
