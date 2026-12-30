"use client";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { FilterBar } from "@/components/ui/filter-bar";
import { useListQueryUrl } from "@/hooks/useListQueryUrl";
import { clearedQuery, type ListQuery } from "@/lib/api/list-query";
import { listSettings } from "@/lib/api/generated/quarkino-operations";
import type { Row } from "@/lib/api/shapes";
import type { ColumnBindings, RecordSource, RowSource } from "@/lib/pages/binding";
import { usePage, useRecord } from "@/lib/pages/PageProvider";
import { PageTable, useRows } from "@/lib/pages/PageTable";

import {
  EVENT_ACTIONS,
  EVENT_CARD,
  EVENT_COLUMNS,
  EVENT_STATES,
  eventColumns,
  eventGroups,
  eventRows,
  flatten,
  type EventGroup,
} from "./notifications";

const PAGE = { pageSize: 25 };

/** As many groups as one answer holds, which is several times what there are. */
const GROUPS = { page: 1, pageSize: 100 };

/** One page of the events, out of every group's. The pages of the server are of groups. */
function pageOf(groups: readonly EventGroup[], { filters, page, pageSize, sort }: ListQuery) {
  const descending = sort?.[0]?.dir === "desc" ? -1 : 1;
  // The server has sorted each group on its own, and here they are one list.
  const { group, state } = filters ?? {};
  const wanted = flatten(groups).filter(
    (event) =>
      (!group || event.group === group) && (EVENT_STATES[String(state ?? "")]?.(event) ?? true),
  );
  const every = sort?.[0]
    ? wanted.toSorted((one, other) => one.key.localeCompare(other.key, "en") * descending)
    : wanted;
  const last = Math.max(1, Math.ceil(every.length / pageSize));
  const here = Math.min(page, last);
  return {
    items: every.slice((here - 1) * pageSize, here * pageSize),
    total: every.length,
    page: here,
    pageSize,
    hasMore: here < last,
  };
}

type Setting = Row<"listSettings", "settings">;

/** The shop's choice of what a guest is reached by, where this role may read it. */
const GUEST_CONTACT = "checkout_guest_contact";

/** Said where a customer may have a phone and no email, and so hear nothing. */
function PhoneOnly() {
  const { offered, reading } = usePage();
  const { words } = reading;
  const readable = offered(listSettings);
  const { record: contact } = useRecord<string>(
    React.useMemo<RecordSource<string> | undefined>(
      () =>
        readable
          ? {
              operation: listSettings,
              query: () => ({ q: GUEST_CONTACT, pageSize: "20" }),
              pick: ({ settings }: { settings: readonly Setting[] }) =>
                String(settings.find(({ key }) => key === GUEST_CONTACT)?.value ?? ""),
            }
          : undefined,
      [readable],
    ),
  );
  if (contact !== "phone" && contact !== "either") return null;
  return <Alert variant="info" title={words("phone-only")} message={words("phone-only-body")} />;
}

/** The server answers groups of events, and an operator looks for an event. */
export function Events() {
  const { reading, t } = usePage();
  const { words } = reading;
  const [query, setQuery] = useListQueryUrl(PAGE);
  // Every event is in the one answer, so what narrows them is not the server's to know.
  const rows = useRows(eventGroups as RowSource<unknown>, { ...query, ...GROUPS, filters: {} });
  const { result, error, endpoint } = rows;
  const events = React.useMemo(
    () => result && pageOf(result.items as readonly EventGroup[], query),
    [result, query],
  );

  if (!result && error?.status === 403) {
    return <ErrorState kind="forbidden" message={error.message} />;
  }
  return (
    <div className="flex flex-col gap-4">
      <PhoneOnly />
      <FilterBar
        filters={[
          {
            key: "state",
            kind: "select",
            label: words("event-is"),
            options: Object.keys(EVENT_STATES).map((value) => ({
              value,
              label: words(`event-state.${value}`),
            })),
          },
          {
            key: "group",
            kind: "select",
            label: words("group"),
            options: ((result?.items ?? []) as readonly EventGroup[]).map(({ key, label }) => ({
              value: key,
              label,
            })),
          },
        ]}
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
