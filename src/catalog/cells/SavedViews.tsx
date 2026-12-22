import * as React from "react";
import { sampleSavedViews } from "@/catalog/fixtures";
import { SavedViews } from "@/components/ui/saved-views";
import type { ListQuery } from "@/lib/api/list-query";
import { restoreView } from "@/lib/views/saved-view";
import type { SavedView, SavedViewStore } from "@/lib/views/saved-view";
import { is, type CatalogRenderer, type RenderArgs } from "../cell-kit";

/**
 * `SavedViews` in the catalogue, over a store that lives in memory.
 *
 * `shared` is a variant rather than a state, because it is the one place the
 * two stores are deliberately *not* interchangeable: a local store says so,
 * and a scope selector that offered "Everyone" for a view living on one laptop
 * would be the lie AC 4 exists to avoid.
 */
function SavedViewsCell({ state, variant }: RenderArgs) {
  const [views, setViews] = React.useState(() => sampleSavedViews as unknown as SavedView[]);
  const [activeId, setActiveId] = React.useState<string | null>("view_1");
  // `filled` is the dirty case: the same view asking a different question.
  const [query, setQuery] = React.useState<ListQuery>(() => ({
    page: 1,
    pageSize: 25,
    search: is(state, "filled") ? "south" : "north",
    filters: { status: "pending" },
  }));

  const store = React.useMemo<SavedViewStore>(
    () => ({
      shared: variant.shared !== "local",
      list: async () => views,
      create: async (view) => {
        const created = { ...view, id: `view_${views.length + 1}`, mine: true };
        setViews((current) => [...current, created]);
        return created;
      },
      update: async (id, patch) => {
        const updated = { ...views.find((view) => view.id === id)!, ...patch };
        setViews((current) => current.map((view) => (view.id === id ? updated : view)));
        return updated;
      },
      remove: async (id) => setViews((current) => current.filter((view) => view.id !== id)),
      setDefault: async (id) =>
        setViews((current) => current.map((view) => ({ ...view, isDefault: view.id === id }))),
    }),
    [views, variant.shared],
  );

  return (
    <SavedViews
      resource="records"
      views={is(state, "empty") ? [] : views}
      activeId={is(state, "empty") ? null : activeId}
      query={query}
      onApply={(view) => {
        setActiveId(view?.id ?? null);
        if (view) setQuery(restoreView(view, { pageSize: 25 }).query);
      }}
      store={store}
      onChanged={() => {}}
      layout={variant.layout === "tabs" ? "tabs" : "menu"}
      status={is(state, "loading") ? "loading" : is(state, "error") ? "error" : "ready"}
      onRetry={() => {}}
      // One view counted and one not: the second shows no number rather than 0.
      counts={{ view_1: 1284, view_2: null }}
      className="w-full"
    />
  );
}

export const savedViewsCell: CatalogRenderer = (args) => <SavedViewsCell {...args} />;
