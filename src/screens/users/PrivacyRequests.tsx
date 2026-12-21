"use client";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { emptyListQuery } from "@/lib/api/list-query";
import type { ColumnBindings, RowSource } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";
import { PageTable, useRows } from "@/lib/pages/PageTable";

import { CELLS, COLUMNS, REQUESTS } from "./privacy";

/** Who asked for a copy of their data, and the erasures that are waiting. Read only. */
export function PrivacyRequests() {
  const { reading, t } = usePage();
  const [query, setQuery] = React.useState(() => emptyListQuery(20));
  const source = REQUESTS as RowSource<unknown>;
  const rows = useRows(source, query);
  return (
    <PageTable
      source={source}
      columns={COLUMNS}
      bindings={CELLS as ColumnBindings<unknown>}
      label={t("views.privacy.title")}
      rows={rows}
      query={query}
      onQueryChange={setQuery}
      empty={
        <EmptyState
          title={reading.words("no-privacy")}
          action={
            <Button type="button" size="sm" variant="outline" onClick={() => void rows.refetch()}>
              {reading.words("refresh")}
            </Button>
          }
        />
      }
    />
  );
}
