"use client";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { FilterBar } from "@/components/ui/filter-bar";
import { useListQueryUrl } from "@/hooks/useListQueryUrl";
import { clearedQuery } from "@/lib/api/list-query";
import type { ColumnBindings, RowSource } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";
import { PageTable, useRows } from "@/lib/pages/PageTable";

import {
  EVENT_ACTIONS,
  EVENT_CARD,
  EVENT_COLUMNS,
  eventColumns,
  eventGroups,
  eventRows,
  flatten,
  type EventGroup,
} from "./notifications";

const PAGE = { pageSize: 25 };

/** The server answers groups of events, and an operator looks for an event. */
export function Events() {
  const { reading, t } = usePage();
  const { words } = reading;
  const [query, setQuery] = useListQueryUrl(PAGE);
  const rows = useRows(eventGroups as RowSource<unknown>, query);
  const { result, error, endpoint } = rows;
  const events = React.useMemo(
    () => result && { ...result, items: flatten(result.items as readonly EventGroup[]) },
    [result],
  );

  if (!result && error?.status === 403) {
    return <ErrorState kind="forbidden" message={error.message} />;
  }
  return (
    <div className="flex flex-col gap-4">
      <FilterBar
        filters={[]}
        endpoint={endpoint}
        query={query}
        onQueryChange={setQuery}
        searchPlaceholder={words("events-search")}
        searching={rows.isFetching}
      />
      <PageTable
        source={eventRows as RowSource<unknown>}
        columns={EVENT_COLUMNS}
        card={EVENT_CARD}
        bindings={eventColumns as ColumnBindings<unknown>}
        rowActions={EVENT_ACTIONS}
        open="view:event"
        label={t("views.events.title")}
        rows={{ ...rows, result: events }}
        query={query}
        onQueryChange={setQuery}
        empty={
          <EmptyState
            title={words("no-events")}
            description={words("no-events-body")}
            action={null}
          />
        }
        emptyFiltered={
          <EmptyState
            title={words("no-event-found")}
            description={words("no-event-found-body")}
            action={
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setQuery(clearedQuery(query))}
              >
                {words("clear-search")}
              </Button>
            }
          />
        }
      />
    </div>
  );
}
