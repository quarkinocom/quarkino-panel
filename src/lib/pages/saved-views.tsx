"use client";
import { useQueries } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import * as React from "react";

import { SavedViews, defaultViewFor } from "@/components/ui/saved-views";
import {
  isFiltered,
  isListQueryParam,
  listQueryToParams,
  type ListQuery,
} from "@/lib/api/list-query";
import { queryKeys } from "@/lib/api/query-keys";
import { useApi } from "@/lib/api/react/ApiProvider";
import { useSession } from "@/lib/api/react/SessionProvider";
import { useKeyRoot } from "@/lib/api/react/useKeyRoot";
import { restoreView, type SavedView } from "@/lib/views/saved-view";

import type { SavedViewsBinding } from "./binding";
import { resourceOf, usePage, useRecord } from "./PageProvider";
import { fillPath } from "./schema";

/** The address's name for the chosen view, so a view can be linked to. */
export const VIEW_PARAM = "view";
/** "Every record", chosen on purpose over a default view. Never a view's id. */
const NO_VIEW = "none";

/**
 * A list's saved views, as tabs above it, and the question the list asks.
 *
 * An address that names no view and asks nothing of the list opens on the
 * default view, worked out here rather than written into the address, so the
 * Back button still leaves the page. Waiting for the views, or failing to get
 * them, never holds the list up: it asks its own question meanwhile.
 */
export function usePageSavedViews(
  binding: SavedViewsBinding | undefined,
  query: ListQuery,
  setQuery: (next: ListQuery) => void,
  defaults: { pageSize: number },
): {
  query: ListQuery;
  setQuery: (next: ListQuery) => void;
  /** The tabs, given how many rows the whole list has, when that is known. */
  bar: ((total?: number) => React.ReactNode) | null;
  /** No view is chosen and nothing narrows the list: its count is the whole list's. */
  everything: boolean;
} {
  const { perform, reading, config, params: page } = usePage();
  const { session } = useSession();
  const api = useApi();
  const root = useKeyRoot();
  const read = useRecord(binding?.source);
  // Asked only once the views are drawn: counting runs each view's list, and
  // the tabs do not wait for it.
  const counted = useRecord(read.record ? binding?.counts : undefined);
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  // A view saved without a page size asks for the list's own: said here, so
  // choosing it does not read as a change to it.
  // The screen's own views, first: a preset is nobody's, so it is never saved over.
  const counting = binding?.presets?.operation;
  const presets = (binding?.presets?.items ?? []).flatMap((preset) => {
    const filters = preset.filters(session?.id);
    return filters ? [{ preset, filters }] : [];
  });
  const shipped: SavedView[] = presets.map(({ preset, filters }) => ({
    id: `preset:${preset.id}`,
    resource: binding!.resource,
    name: reading.words(preset.label),
    state: { filters, pageSize: defaults.pageSize },
    scope: preset.scope ?? "ALL",
    isDefault: false,
    mine: false,
  }));
  // Each counted on the list's own key, so a write that changes the list
  // counts them again with it.
  const path = counting ? fillPath(counting.path, page) : "";
  const always = binding?.presets?.query?.(page).filters;
  const tallies = useQueries({
    queries: presets.map(({ filters }) => {
      const asked: ListQuery = { page: 1, pageSize: 1, filters: { ...filters, ...always } };
      return {
        queryKey: queryKeys.list(
          root,
          `${counting ? resourceOf(config, counting) : ""}#${path}`,
          asked,
        ),
        queryFn: ({ signal }: { signal: AbortSignal }) =>
          api.list<unknown>(path, counting!.list!, asked, signal),
        enabled: Boolean(counting?.list),
      };
    }),
  });
  const saved: readonly SavedView[] = (read.record ?? []).map((view) =>
    view.state.pageSize === undefined
      ? { ...view, state: { ...view.state, pageSize: defaults.pageSize } }
      : view,
  );
  const views: readonly SavedView[] = [...shipped, ...saved];
  const counts: Record<string, number | null> = { ...counted.record };
  shipped.forEach(({ id }, at) => {
    const total = tallies[at]?.data?.total;
    if (total !== undefined) counts[id] = total;
  });
  const named = params.get(VIEW_PARAM);
  const untouched = named === null && ![...params.keys()].some(isListQueryParam);
  const fallback = untouched ? defaultViewFor(saved) : null;
  const active =
    named === null
      ? fallback
      : named === NO_VIEW
        ? null
        : (views.find((view) => view.id === named) ?? null);
  const asked = fallback ? restoreView(fallback, defaults).query : query;
  const everything = active === null && !isFiltered(asked);

  /** The list's question and the chosen view, in one change of address. */
  const write = (next: ListQuery, view: string | null) => {
    const written = listQueryToParams(next, defaults);
    for (const [key, value] of params) {
      if (!isListQueryParam(key) && key !== VIEW_PARAM) written.append(key, value);
    }
    if (view !== null) written.set(VIEW_PARAM, view);
    const search = written.toString();
    router.replace(search ? `${pathname}?${search}` : pathname, { scroll: false });
  };

  if (!binding) return { query, setQuery, bar: null, everything };
  // A default view the address did not name stays chosen once the list is changed.
  const ask = fallback ? (next: ListQuery) => write(next, fallback.id) : setQuery;

  // Not this operator's to see: the list is, so it goes on without them.
  if (read.error?.status === 403) return { query: asked, setQuery: ask, bar: null, everything };
  // Without a source there is nothing to wait for: the tabs are the screen's.
  const status = !binding.source || read.record ? "ready" : read.error ? "error" : "loading";
  return {
    query: asked,
    setQuery: ask,
    everything,
    bar: (total) => (
      <SavedViews
        layout="tabs"
        resource={binding.resource}
        views={views}
        activeId={active?.id ?? null}
        query={asked}
        onApply={(view) =>
          write(
            view ? restoreView(view, defaults).query : { page: 1, pageSize: defaults.pageSize },
            view ? view.id : NO_VIEW,
          )
        }
        store={binding.store?.(perform)}
        counts={counts}
        allLabel={binding.everything && reading.words(binding.everything)}
        total={total}
        onChanged={() => {
          void read.refetch();
          if (binding.counts) void counted.refetch();
        }}
        status={status}
        onRetry={() => void read.refetch()}
      />
    ),
  };
}
