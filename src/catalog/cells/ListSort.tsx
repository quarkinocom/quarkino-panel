import * as React from "react";
import { ListSort } from "@/components/ui/list-sort";
import type { ListQuery } from "@/lib/api/list-query";
import { is, type CatalogRenderer, type RenderArgs } from "../cell-kit";

/** `ListSort` over a query it owns: the list's own order, or one chosen from it. */
function ListSortCell({ state, variant, t }: RenderArgs) {
  const [query, setQuery] = React.useState<ListQuery>(() =>
    is(state, "filled")
      ? { page: 1, pageSize: 25, sort: [{ field: "createdAt", dir: "desc" }] }
      : { page: 1, pageSize: 25 },
  );
  return (
    <ListSort
      look={(variant.look ?? "button") as "button"}
      fields={[
        { field: "name", label: t("name") },
        { field: "createdAt", label: t("created") },
      ]}
      query={query}
      onQueryChange={setQuery}
      disabled={is(state, "disabled")}
    />
  );
}

export const listSortCell: CatalogRenderer = (args) => <ListSortCell {...args} />;
