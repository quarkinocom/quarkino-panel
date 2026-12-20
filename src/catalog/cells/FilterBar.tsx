import * as React from "react";
import { sampleFilters, sampleLongFilters } from "@/catalog/fixtures";
import { FilterBar } from "@/components/ui/filter-bar";
import type { FilterDefinition } from "@/components/ui/filter-bar";
import type { ListQuery } from "@/lib/api/list-query";
import { is, type CatalogRenderer, type RenderArgs } from "../cell-kit";

/**
 * `FilterBar` in the catalogue, over a query it owns.
 *
 * The endpoint declares `searchable`, which is what decides whether a search
 * box is drawn at all — the `minimal` state turns it off, because that is the
 * case where offering one would be offering a control that cannot work.
 *
 * **`empty` and `zero` are the two things `resultCount` can be**, and
 * they were one cell until this. The datum this component reads is a count:
 * *empty* is the caller having none — no facet endpoint, no enrichment, so the
 * bar draws no readout and the sheet no footer — and *zero* is a query that
 * matched nothing, which is a number and says so. The old cell called the
 * second one `empty`, which is the conflation that makes a working system look
 * broken.
 *
 * **`long` is the mobile shape**, and the only cell that forces it. The sheet
 * is behind `sm:hidden` and every catalogue gate runs at 1280px, so a reader
 * and the gate alike meet a `display: none` trigger — `layout="sheet"` is what
 * a surface that knows it is narrow passes, and here it is what puts the panel
 * on the page at any width. Twelve filters rather than four because the state
 * has to earn its name: four fit inside the panel, and a `long` cell that does
 * not overflow is a recorded defect.
 */
function FilterBarCell({ state, t }: RenderArgs) {
  const filtered = is(state, "filled", "invalid", "zero", "long");
  const [query, setQuery] = React.useState<ListQuery>(() =>
    filtered
      ? {
          page: 1,
          pageSize: 25,
          search: "north",
          filters: { status: "active", region: ["n", "e"], featured: "true" },
          range: { from: "2026-01-01", to: "2026-02-01" },
        }
      : { page: 1, pageSize: 25 },
  );

  const filters = React.useMemo<FilterDefinition[]>(() => {
    if (is(state, "long")) return sampleLongFilters as unknown as FilterDefinition[];
    if (is(state, "minimal")) return sampleFilters.slice(0, 1) as unknown as FilterDefinition[];
    return sampleFilters as unknown as FilterDefinition[];
  }, [state]);

  return (
    <FilterBar
      filters={filters}
      endpoint={{ pagination: "page-size", searchable: !is(state, "minimal") }}
      query={query}
      onQueryChange={setQuery}
      // Absent in `empty`, `0` in `zero`, and the two are never the same
      // expression — which is the whole of what this cell had wrong.
      resultCount={is(state, "empty") ? undefined : is(state, "zero") ? 0 : 128}
      searchPlaceholder={t("search-placeholder")}
      layout={is(state, "long") ? "sheet" : "auto"}
      className="w-full"
    />
  );
}

export const filterBarCell: CatalogRenderer = (args) => <FilterBarCell {...args} />;
