"use client";
import { useQueries, useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import {
  emptyListQuery,
  withFilter,
  type ListEndpoint,
  type ListQuery,
} from "@/lib/api/list-query";
import { queryKeys } from "@/lib/api/query-keys";
import { useApi } from "@/lib/api/react/hooks";
import { useKeyRoot } from "@/lib/api/react/useKeyRoot";
import { cn } from "@/lib/cn";
import { formatNumber, metaLine } from "@/lib/format";

import type { FigureBinding, ListBinding, RowSource } from "./binding";
import { resourceOf, usePage, useRecord } from "./PageProvider";
import { narrowed, unasked, useRows } from "./PageTable";
import { fillPath } from "./schema";

/**
 * Whether an endpoint's `total` is a total. A cursor endpoint has counted only
 * what it has handed over, and a capped one only the few it answers.
 */
const counts = (list: ListEndpoint) => list.pagination !== "cursor" && list.pagination !== "capped";

/**
 * The line under a list's title, from the server's totals: one row asked for
 * per part, so a part costs a count and not a page. Rows read all at once are
 * all there are, and are counted as they are.
 *
 * `undefined` until the first part — the whole list — is known, and for a list
 * that counts nothing.
 */
export function useCountLine(
  source: ListBinding<unknown>,
  figures?: ListFigures,
): string | undefined {
  const { config, params, reading } = usePage();
  const api = useApi();
  const root = useKeyRoot();
  const parts = source.counts ?? [];
  const { operation, pick } = source;
  const list = operation.list;
  const paged = list !== undefined && !pick;
  const asked = parts.length > 0 && !unasked(source, emptyListQuery());
  const path = fillPath(operation.path, source.params?.(params) ?? params);
  const always = source.query?.(params);

  const totals = useQueries({
    queries: parts.map((part) => {
      const query: ListQuery = {
        ...emptyListQuery(1),
        ...always,
        filters: { ...always?.filters, ...part.filters },
      };
      // The figures' own answer has the whole list's total: it is not asked twice.
      const known = figures !== undefined && !part.filters;
      return {
        queryKey: queryKeys.list(root, `${resourceOf(config, operation)}#${path}`, query),
        queryFn: ({ signal }: { signal: AbortSignal }) =>
          api.list<unknown>(path, list!, query, signal),
        enabled: asked && paged && counts(list!) && !known,
      };
    }),
  });
  // The same read the table makes of a list answered whole, so it is asked once.
  const whole = useRecord<readonly unknown[]>(
    asked && !paged
      ? {
          operation,
          params: source.params,
          pick,
          query: always
            ? (page) =>
                Object.fromEntries(
                  Object.entries(source.query!(page).filters ?? {}).map(([key, value]) => [
                    key,
                    String(value),
                  ]),
                )
            : undefined,
        }
      : undefined,
  );

  const more = useRecord(asked ? source.counted?.source : undefined);

  if (!asked) return undefined;
  const values = parts.map((part, at): number | undefined => {
    if (figures && !part.filters) return figures.total;
    if (paged) return counts(list!) ? totals[at]?.data?.total : undefined;
    if (!whole.record) return undefined;
    return narrowed(whole.record, source, { ...emptyListQuery(), filters: part.filters }, reading)
      .length;
  });
  if (values[0] === undefined) return undefined;
  return metaLine(
    [
      ...parts.map((part, at) =>
        values[at] === undefined ? null : reading.words(part.words, { count: values[at]! }),
      ),
      source.counted && more.record !== undefined
        ? source.counted.value(more.record as never, reading)
        : null,
    ],
    { locale: reading.locale },
  );
}

/** The figures over a list, as far as they are known. */
export interface ListFigures {
  bindings: readonly FigureBinding[];
  /** Rows in the whole list. */
  total?: number;
  /** By name. `null`: not counted in time. */
  counts?: Readonly<Record<string, number | null>>;
}

/** Reads a list's figures: one request, whatever page or filter is showing. */
export function useFigures(source: ListBinding<unknown>): ListFigures | undefined {
  const { config, params, offered } = usePage();
  const api = useApi();
  const root = useKeyRoot();
  const { operation, figures } = source;
  const path = fillPath(operation.path, source.params?.(params) ?? params);
  const query: ListQuery = {
    ...emptyListQuery(1),
    ...source.query?.(params),
    counts: figures?.map(({ name }) => name),
  };
  const asked = useQuery({
    queryKey: queryKeys.list(root, `${resourceOf(config, operation)}#${path}`, query),
    queryFn: ({ signal }) => api.list<unknown>(path, operation.list!, query, signal),
    enabled: figures !== undefined && operation.list !== undefined && offered(operation),
  });
  if (!figures) return undefined;
  return { bindings: figures, total: asked.data?.total, counts: asked.data?.counts };
}

/**
 * One button for each figure, with its number. Pressed, the list shows those
 * rows; pressed again, all of them. A number that is not known is left out, and
 * the button still narrows.
 */
export function Figures({
  figures,
  query,
  onQueryChange,
}: {
  figures: ListFigures;
  query: ListQuery;
  onQueryChange: (next: ListQuery) => void;
}) {
  const { reading } = usePage();
  const t = useTranslations("pages");
  const keys = [...new Set(figures.bindings.map(({ filter }) => filter.key))];
  return (
    <div
      role="group"
      aria-label={t("figures")}
      className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 md:mx-0 md:flex-wrap md:overflow-visible md:px-0"
    >
      {figures.bindings.map(({ name, words, filter, tone = "neutral" }) => {
        const count = figures.counts?.[name];
        const pressed = String(query.filters?.[filter.key] ?? "") === filter.value;
        // One figure at a time: two of them would ask for rows that are both.
        const cleared = keys.reduce((now, key) => withFilter(now, key, undefined), query);
        return (
          <Button
            key={name}
            type="button"
            size="sm"
            variant="outline"
            aria-pressed={pressed}
            className={cn("shrink-0", pressed && "border-primary bg-primary-subtle text-primary")}
            onClick={() =>
              onQueryChange(pressed ? cleared : withFilter(cleared, filter.key, filter.value))
            }
          >
            <span aria-hidden="true" className={cn("size-2 rounded-full", DOT[tone])} />
            {`${reading.words(words)} `}
            {typeof count === "number" && (
              <span className="font-semibold tabular-nums">
                {formatNumber(count, { locale: reading.locale })}
              </span>
            )}
          </Button>
        );
      })}
    </div>
  );
}

const DOT: Record<NonNullable<FigureBinding["tone"]>, string> = {
  progress: "bg-primary",
  neutral: "bg-foreground-subtle",
  info: "bg-info",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
};

/** How many rows a tab's one table holds, beside the tab's name. */
export function TabCount({ source, rows }: { source: RowSource<unknown>; rows: number }) {
  const { reading } = usePage();
  const { result, endpoint } = useRows(source, emptyListQuery(rows));
  // Rows answered all at once are every row there is.
  const whole = !source.operation.list || source.pick !== undefined;
  if (!result || (!whole && !counts(endpoint))) return null;
  // Seen and not read out: the tab keeps its name while the count arrives, and
  // the table it opens says how many rows it has.
  return <span aria-hidden="true">{formatNumber(result.total, { locale: reading.locale })}</span>;
}
