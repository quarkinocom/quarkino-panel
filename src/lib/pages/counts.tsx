"use client";
import { useQueries } from "@tanstack/react-query";
import * as React from "react";

import { emptyListQuery, type ListEndpoint, type ListQuery } from "@/lib/api/list-query";
import { queryKeys } from "@/lib/api/query-keys";
import { useApi } from "@/lib/api/react/hooks";
import { useKeyRoot } from "@/lib/api/react/useKeyRoot";
import { formatNumber, metaLine } from "@/lib/format";

import type { ListBinding, RowSource } from "./binding";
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
export function useCountLine(source: ListBinding<unknown>): string | undefined {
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
      return {
        queryKey: queryKeys.list(root, `${resourceOf(config, operation)}#${path}`, query),
        queryFn: ({ signal }: { signal: AbortSignal }) =>
          api.list<unknown>(path, list!, query, signal),
        enabled: asked && paged && counts(list!),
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

  if (!asked) return undefined;
  const values = parts.map((part, at): number | undefined => {
    if (paged) return counts(list!) ? totals[at]?.data?.total : undefined;
    if (!whole.record) return undefined;
    return narrowed(whole.record, source, { ...emptyListQuery(), filters: part.filters }, reading)
      .length;
  });
  if (values[0] === undefined) return undefined;
  return metaLine(
    parts.map((part, at) =>
      values[at] === undefined ? null : reading.words(part.words, { count: values[at]! }),
    ),
    { locale: reading.locale },
  );
}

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
