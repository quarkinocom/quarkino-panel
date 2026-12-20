import * as React from "react";

import type { CatalogState } from "@/catalog/types";
import { Pagination, type PaginationVariant } from "@/components/ui/pagination";
import { is, type CatalogRenderer } from "../cell-kit";

/**
 * The page count is the axis that matters here: one page, a count the row fits
 * whole, and one it has to window. `long` is 48 because that is the size the
 * source's own demo used and the size at which its version drew forty-eight
 * pills.
 */
function PaginationCell({ state, variant }: { state: CatalogState; variant: PaginationVariant }) {
  const pageCount = is(state, "minimal") ? 1 : is(state, "long") ? 48 : 7;
  const [page, setPage] = React.useState(is(state, "long") ? 12 : Math.min(3, pageCount));

  return (
    <Pagination
      variant={variant}
      page={page}
      pageCount={pageCount}
      busy={is(state, "disabled")}
      onPageChange={setPage}
    />
  );
}

export const paginationCell: CatalogRenderer = ({ state, variant }) => (
  <PaginationCell state={state} variant={(variant.variant ?? "pill") as PaginationVariant} />
);
