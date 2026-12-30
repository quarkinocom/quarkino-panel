"use client";
import { keepPreviousData } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";
import * as React from "react";

import { DataTable, type DataColumn, type DataTableSelection } from "@/components/ui/data-table";
import type { ColumnPreferences } from "@/hooks/useTablePreferences";
import type { ListEndpoint, ListQuery, ListResult } from "@/lib/api/list-query";
import { useList } from "@/lib/api/react/hooks";

import { ActionMenu, ActionSwitch } from "./actions";
import type { CellValue, Chip, ColumnBindings, ListBinding, Reading, RowSource } from "./binding";
import { Cell } from "./cells";
import { useChoices } from "./choices";
import { resourceOf, usePage, useRecord, type Subject } from "./PageProvider";
import { fillPath, type PageAction, type PageCard, type PageColumn } from "./schema";

/** How an operation that answers every row at once is read as one page. */
const WHOLE: ListEndpoint = { pagination: "capped" };

/** And one the panel searches itself, because it has every row. */
const WHOLE_SEARCHED: ListEndpoint = { ...WHOLE, searchable: true };

const NO_ROWS: readonly never[] = [];
const NO_ACTIONS: readonly PageAction[] = [];

/** Of every row, the ones the operator asked for. */
export function narrowed(
  rows: readonly unknown[],
  { searchText, filters }: Partial<ListBinding<unknown>>,
  query: ListQuery,
  reading: Reading,
): readonly unknown[] {
  const words = query.search?.trim().toLocaleLowerCase(reading.locale);
  const asked = Object.values(filters ?? {}).flatMap(({ key, holds }) => {
    const value = query.filters?.[key];
    return holds && value ? [(row: unknown) => holds(row, String(value))] : [];
  });
  return rows.filter(
    (row) =>
      (!words ||
        !searchText ||
        searchText(row, reading).toLocaleLowerCase(reading.locale).includes(words)) &&
      asked.every((holds) => holds(row)),
  );
}

/** Whether these rows wait for a search that nobody has made yet. */
export const unasked = (
  source: Pick<ListBinding<unknown>, "needsSearch" | "waitsFor" | "waitsForDays">,
  query: ListQuery,
): boolean =>
  source.needsSearch !== undefined &&
  (source.waitsForDays
    ? !(query.range?.from && query.range.to)
    : source.waitsFor
      ? !String(query.filters?.[source.waitsFor] ?? "").trim()
      : !query.search?.trim());

/** The rows of a source: a page of them from the server, or all of them. */
export function useRows(
  source: RowSource<unknown> & Partial<Omit<ListBinding<unknown>, "kind">>,
  query: ListQuery,
) {
  const { config, params, reading } = usePage();
  const { operation, pick } = source;
  const paged = operation.list !== undefined && !pick;
  const path = fillPath(operation.path, source.params?.(params) ?? params);

  const always = source.query?.(params);
  // What was asked for, less the order a search may not have beside it.
  const { search, ...rest } = query;
  const unsorted = source.searchUnsorted === true && Boolean(search?.trim());
  const asked =
    source.searchAs && search
      ? { ...rest, filters: { ...query.filters, [source.searchAs]: search } }
      : unsorted
        ? { ...query, sort: undefined }
        : query;
  const page = useList<unknown>(
    `${resourceOf(config, operation)}#${path}`,
    path,
    operation.list ?? WHOLE,
    always ? { ...always, ...asked, filters: { ...asked.filters, ...always.filters } } : asked,
    { enabled: paged && !unasked(source, query), placeholderData: keepPreviousData },
  );
  // A list the contract answers whole still takes the query a binding fixes.
  const whole = source.query
    ? (page: typeof params) =>
        Object.fromEntries(
          Object.entries(source.query!(page).filters ?? {}).map(([key, value]) => [
            key,
            String(value),
          ]),
        )
    : undefined;
  const all = useRecord<readonly unknown[]>(
    paged ? undefined : { operation, params: source.params, pick, query: whole },
  );

  if (paged) {
    const endpoint: ListEndpoint = source.searchAs
      ? { ...operation.list!, searchable: true }
      : unsorted
        ? { ...operation.list!, sortable: undefined }
        : operation.list!;
    return { ...page, endpoint, result: page.data, every: NO_ROWS };
  }
  const every = all.record ?? NO_ROWS;
  const rows = narrowed(every, source, query, reading);
  const result: ListResult<unknown> | undefined =
    all.data === undefined
      ? undefined
      : {
          items: [...rows],
          total: rows.length,
          page: 1,
          pageSize: rows.length || 1,
          hasMore: false,
        };
  return { ...all, endpoint: source.searchText ? WHOLE_SEARCHED : WHOLE, result, every };
}

/** The columns a config draws and a binding fills, with the row's own menu last. */
/** The ids a column's rows carry, each once and in one order, as a filter takes them. */
function idsIn(rows: readonly unknown[], valueOf: (row: unknown) => CellValue): string {
  const ids = new Set<string>();
  for (const row of rows) {
    const value = valueOf(row);
    if (typeof value === "string" && value) ids.add(value);
    else if (Array.isArray(value)) for (const { label } of value as readonly Chip[]) ids.add(label);
  }
  return [...ids].toSorted().join(",");
}

export function PageTable({
  source,
  columns,
  card,
  bindings,
  rowActions = NO_ACTIONS,
  open,
  label,
  rows,
  query,
  onQueryChange,
  empty,
  emptyFiltered,
  selection,
  columnPreferences,
  header,
  footer,
}: {
  source: RowSource<unknown>;
  columns: readonly PageColumn[];
  card?: PageCard;
  bindings: ColumnBindings<unknown>;
  rowActions?: readonly PageAction[];
  /** The view a row's name leads to. */
  open?: string;
  label: string;
  rows: ReturnType<typeof useRows>;
  query: ListQuery;
  onQueryChange: (query: ListQuery) => void;
  empty: React.ReactNode;
  emptyFiltered?: React.ReactNode;
  selection?: DataTableSelection;
  /** The columns an operator chose, when the page draws their picker in its toolbar. */
  columnPreferences?: { value: ColumnPreferences; onChange: (next: ColumnPreferences) => void };
  /** Inside the table's card: its title and what narrows it. */
  header?: React.ReactNode;
  /** At the card's foot: the link that adds one more. */
  footer?: React.ReactNode;
}) {
  const { config, offered, t, reading, viewHrefIf, tools } = usePage();
  const tPages = useTranslations("pages");

  // The column that says which record this is: the first drawn as a title, or
  // what heads the record's card on a phone. Only one that is drawn: a column
  // with nothing to fill it cannot carry the way in.
  const drawable = columns.filter(({ id }) => bindings[id] !== undefined);
  // A person or a picture counts only ahead of the card's own title: a deposit is
  // its payer's, while the one who made a rule, drawn after the rule, is not the rule.
  const headed = drawable.findIndex(({ id }) => id === card?.title);
  const naming =
    drawable.find(
      ({ kind }, at) =>
        kind === "title" ||
        ((kind === "person" || kind === "thumb") && (headed < 0 || at <= headed)),
    ) ??
    drawable[headed] ??
    drawable[0];
  const opens = open?.startsWith("view:") ? open.slice("view:".length) : undefined;

  const dialog = open?.startsWith("dialog:") ? open.slice("dialog:".length) : undefined;
  const asks = dialog && offered(config.dialogs[dialog]?.confirm.operation) ? dialog : undefined;
  // The tools are new on every render and the columns must not be.
  const opener = React.useRef(tools);
  React.useEffect(() => {
    opener.current = tools;
  });

  // What the ids in a column are called. Kept as text, because the answers come
  // as new objects on every render and the columns must not.
  const { byId } = useChoices(
    columns.flatMap(({ id }) => {
      const choices = bindings[id]?.names;
      // Names this role may not read stay ids: asking would be refused.
      if (!choices || !offered(choices.operation)) return [];
      if (!choices.byIds) return [{ id, choices }];
      const held = idsIn(rows.result?.items ?? [], (row) => bindings[id]!.value(row, reading));
      const filters = { [choices.byIds]: held };
      return held ? [{ id, choices: { ...choices, query: () => ({ filters }) } }] : [];
    }),
  );
  const known = JSON.stringify(byId);

  // What the server told of no row here. As text too, for the same reason.
  const shown = rows.result?.items;
  const untold = JSON.stringify(
    shown?.length
      ? columns.flatMap(({ id }) => {
          const binding = bindings[id];
          return binding?.optional &&
            shown.every((row) => binding.value(row, reading) === undefined)
            ? [id]
            : [];
        })
      : [],
  );

  // Kept between renders: the table's rows are memoised on it.
  const drawn = React.useMemo(() => {
    const subjectOf = (row: unknown): Subject => ({
      record: row,
      name: source.rowName(row, reading),
      params: source.rowParams?.(row),
    });
    const names = JSON.parse(known) as typeof byId;
    /** An id nobody can name is left out: it says nothing to a reader. */
    const named = (column: PageColumn, value: CellValue): CellValue => {
      // Several ids come as chips that carry them: each is named, and one nobody
      // can name keeps what it says.
      if (Array.isArray(value)) {
        return (value as readonly Chip[]).map((chip) => ({
          ...chip,
          label: names[column.id]?.find((known) => known.value === chip.label)?.label ?? chip.label,
        }));
      }
      const found = names[column.id]?.find((one) => one.value === value)?.label;
      return found && column.kind === "chip" ? { label: found, tone: "neutral" } : found;
    };
    const made: DataColumn<unknown>[] = columns.flatMap((column) => {
      const binding = bindings[column.id];
      if (!binding) return [];
      if ((JSON.parse(untold) as string[]).includes(column.id)) return [];
      if (binding.tellsApart && (names[column.id]?.length ?? 0) < 2) return [];
      return {
        id: column.id,
        header: t(column.label),
        numeric: column.kind === "num" || column.kind === "money" || undefined,
        rowHeader: column === naming || undefined,
        sortable: binding.sort !== undefined,
        sortField: binding.sort,
        blank: (row: unknown) => {
          const value = binding.value(row, reading);
          return (
            value === null ||
            value === undefined ||
            value === "" ||
            (Array.isArray(value) && value.length === 0)
          );
        },
        cell: (row: unknown) => {
          const read = binding.value(row, reading);
          const value = binding.names ? named(column, read) : read;
          if (binding.toggle) {
            const { on, off } = binding.toggle;
            return (
              <ActionSwitch
                checked={value === true}
                action={rowActions.find(({ id }) => id === (value === true ? off : on))}
                subject={subjectOf(row)}
                label={t(column.label)}
              />
            );
          }
          const cell = <Cell kind={column.kind} value={value} />;
          if (column === naming && asks && (source.opens?.(row) ?? true)) {
            return (
              <button
                type="button"
                aria-haspopup="dialog"
                onClick={() => opener.current.open(asks, row, source.rowName(row, reading))}
                className="focus-visible:outline-ring rounded-mark text-start hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                {cell}
              </button>
            );
          }
          // A row whose record has no page of its own is not a link to nowhere.
          const href =
            column === naming && opens ? viewHrefIf(opens, source.rowParams?.(row)) : null;
          if (href === null) return cell;
          return (
            <Link
              href={href}
              className="focus-visible:outline-ring rounded-mark hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              {cell}
            </Link>
          );
        },
      };
    });
    if (rowActions.length > 0) {
      made.push({
        id: "actions",
        header: tPages("actions"),
        headerHidden: true,
        sortable: false,
        width: "min",
        align: "end",
        cell: (row) => <ActionMenu actions={rowActions} subject={subjectOf(row)} />,
      });
    }
    return made;
  }, [
    columns,
    bindings,
    source,
    rowActions,
    naming,
    opens,
    asks,
    reading,
    viewHrefIf,
    t,
    tPages,
    known,
    untold,
  ]);

  return (
    <DataTable<unknown>
      columns={drawn}
      card={card}
      endpoint={rows.endpoint}
      query={query}
      onQueryChange={onQueryChange}
      result={rows.result}
      error={rows.result ? null : rows.error}
      loading={rows.isFetching}
      rowKey={(row) => source.rowId(row)}
      label={label}
      empty={empty}
      emptyFiltered={emptyFiltered}
      selection={selection}
      columnPreferences={columnPreferences && { ...columnPreferences, picker: "elsewhere" }}
      onRetry={() => void rows.refetch()}
      header={header}
      footer={footer}
    />
  );
}
