"use client";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { SkeletonText } from "@/components/ui/skeleton";
import { emptyListQuery, pageCount } from "@/lib/api/list-query";
import type { RowSource } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { usePage } from "@/lib/pages/PageProvider";
import { useRows } from "@/lib/pages/PageTable";

const ROWS = 20;

/** The pages of one of a record's lists, however its rows are drawn. */
export function Paged<Row>({
  source,
  empty,
  children,
}: {
  source: RowSource<Row>;
  empty: string;
  children: (rows: readonly Row[]) => React.ReactNode;
}) {
  const { words } = usePage().reading;
  const [query, setQuery] = React.useState(() => emptyListQuery(ROWS));
  const { result, error, refetch, isFetching } = useRows(source as RowSource<unknown>, query);
  if (!result) {
    return error ? (
      <ReadFailure error={error} onRetry={() => void refetch()} />
    ) : (
      <SkeletonText lines={5} />
    );
  }
  const pages = pageCount(result.total ?? 0, ROWS);
  return (
    <div className="flex flex-col gap-4">
      {result.items.length === 0 ? (
        <EmptyState
          title={words(empty)}
          action={
            <Button type="button" size="sm" variant="outline" onClick={() => void refetch()}>
              {words("refresh")}
            </Button>
          }
        />
      ) : (
        children(result.items as readonly Row[])
      )}
      {pages > 1 && (
        <Pagination
          page={query.page}
          pageCount={pages}
          busy={isFetching}
          onPageChange={(page) => setQuery((current) => ({ ...current, page }))}
        />
      )}
    </div>
  );
}
