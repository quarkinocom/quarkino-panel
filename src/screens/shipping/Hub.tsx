"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { EmptyState } from "@/components/ui/empty-state";
import { FilterBar, type FilterDefinition } from "@/components/ui/filter-bar";
import { Heading } from "@/components/ui/heading-level";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { listShippingCarriers, listShippingRates } from "@/lib/api/generated/quarkino-operations";
import { emptyListQuery, isFiltered, type ListQuery } from "@/lib/api/list-query";
import { ActionButton } from "@/lib/pages/actions";
import type { ColumnBindings, RowSource } from "@/lib/pages/binding";
import { useChoices } from "@/lib/pages/choices";
import { Note } from "@/lib/pages/PageDialogs";
import { NO_SUBJECT, usePage } from "@/lib/pages/PageProvider";
import { PageTable, useRows } from "@/lib/pages/PageTable";

import {
  CARRIERS,
  GIFTS,
  METHODS,
  newRateFields,
  ratesWith,
  ZONES,
  type HubList,
  type Rate,
} from "./shipping";
import { useCarrierQuotes } from "./lists";
import { useNames } from "./use-rates";

const ROWS = 25;

const NO_FILTERS: readonly FilterDefinition[] = [];

function List<T>({
  list,
  rows,
  query,
  onQueryChange,
  filters = NO_FILTERS,
}: {
  filters?: readonly FilterDefinition[];
  list: HubList<T>;
  rows: ReturnType<typeof useRows>;
  query: ListQuery;
  onQueryChange: (query: ListQuery) => void;
}) {
  const { reading } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const add = (look: "button" | "link") =>
    list.add && <ActionButton action={list.add} subject={NO_SUBJECT} look={look} />;
  // One card, as the board draws it: the list's name and its search at its head,
  // what adds to it at its foot. An empty list offers the same in its own state.
  const header = (
    <>
      <Heading className="text-theme-sm text-foreground font-semibold">{words(list.id)}</Heading>
      {(list.search || filters.length > 0) && (
        <FilterBar
          filters={filters}
          endpoint={rows.endpoint}
          query={query}
          onQueryChange={onQueryChange}
          resultCount={rows.result?.total}
          searchPlaceholder={list.search && words(list.search)}
          searching={rows.isFetching}
        />
      )}
    </>
  );
  return (
    <div className="flex flex-col gap-4">
      {list.note && <Note tone="info">{words(list.note)}</Note>}
      <PageTable
        source={list.source as RowSource<unknown>}
        columns={list.columns}
        card={list.card}
        bindings={list.cells as ColumnBindings<unknown>}
        rowActions={list.rowActions}
        open={list.open}
        label={words(list.id)}
        rows={rows}
        query={query}
        onQueryChange={onQueryChange}
        header={header}
        footer={add("link")}
        empty={
          <EmptyState
            title={isFiltered(query) ? tPages("no-results") : words(list.empty)}
            action={isFiltered(query) ? null : add("button")}
          />
        }
      />
    </div>
  );
}

function Listed<T>({ list }: { list: HubList<T> }) {
  const [query, setQuery] = React.useState(() => emptyListQuery(ROWS));
  const rows = useRows(list.source as RowSource<unknown>, query);
  return <List list={list} rows={rows} query={query} onQueryChange={setQuery} />;
}

const RATES: RowSource<Rate> = {
  operation: listShippingRates,
  rowId: ({ id }) => id,
  rowName: ({ id }) => id,
};
const NO_RATES: readonly Rate[] = [];
/** The rates are narrowed to one method and one zone, by the server. */
const RATE_FILTERS = [
  { id: "methodId", label: "any-method", choices: newRateFields.method!.choices! },
  { id: "zoneId", label: "any-zone", choices: newRateFields.zone!.choices! },
] as const;

/** The carriers, and that none of them can price a parcel where only the manual one is known. */
function Carriers() {
  const quotes = useCarrierQuotes();
  return <Listed list={quotes ? CARRIERS : { ...CARRIERS, note: "only-manual" }} />;
}

function Rates() {
  const [query, setQuery] = React.useState(() => emptyListQuery(ROWS));
  const rows = useRows(RATES as RowSource<unknown>, query);
  const names = useNames((rows.result?.items as readonly Rate[] | undefined) ?? NO_RATES);
  // Kept between renders: the table's columns are memoised on it.
  const list = React.useMemo(() => ratesWith(RATES, names), [names]);
  const { words } = usePage().reading;
  const { byId } = useChoices(RATE_FILTERS);
  const filters = RATE_FILTERS.map(({ id, label }): FilterDefinition => ({
    key: id,
    kind: "select",
    label: words(label),
    options: byId[id] ?? [],
  }));
  return <List list={list} rows={rows} query={query} onQueryChange={setQuery} filters={filters} />;
}

/** Everything shipping is made of: its lists, one at a time. */
export function Hub() {
  const { reading, runElsewhere } = usePage();
  const tabs = {
    methods: <Listed list={METHODS} />,
    zones: <Listed list={ZONES} />,
    rates: <Rates />,
    // The accounts are the instance's: refused to an operator of one organisation.
    ...(runElsewhere(listShippingCarriers) ? {} : { carriers: <Carriers /> }),
    gift: <Listed list={GIFTS} />,
  };
  return (
    <Tabs defaultValue="methods" activationMode="manual">
      <TabsList variant="page">
        {Object.keys(tabs).map((id) => (
          <TabsTrigger key={id} value={id}>
            {reading.words(`tab-${id}`)}
          </TabsTrigger>
        ))}
      </TabsList>
      {Object.entries(tabs).map(([id, content]) => (
        <TabsContent key={id} value={id} className="pt-5">
          {content}
        </TabsContent>
      ))}
    </Tabs>
  );
}
