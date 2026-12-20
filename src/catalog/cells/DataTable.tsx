import * as React from "react";
import { sampleRequestId } from "@/catalog/fixtures";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import type { DataColumn } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { NumberValue } from "@/components/ui/number-value";
import { Section } from "@/components/ui/section";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusChip } from "@/components/ui/status-chip";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useTablePreferences } from "@/hooks/useTablePreferences";
import { seedRecords } from "@/lib/api/fixtures/records";
import type { DemoRecord } from "@/lib/api/fixtures/records";
import type { ListEndpoint, ListQuery, ListResult } from "@/lib/api/list-query";
import { formatDay } from "@/lib/format";
import { useLocale } from "next-intl";
import { is, type CatalogRenderer, type RenderArgs } from "../cell-kit";

/**
 * The catalogue's stand-in server for `DataTable`.
 *
 * It sorts and pages the seeded array **outside** the component, which is the
 * point rather than a shortcut: `DataTable` does no sorting and no paging of
 * its own, so a catalogue cell that sorted inside it would be demonstrating
 * the opposite of the contract. This is where the server would be.
 */
function serve(rows: DemoRecord[], query: ListQuery): ListResult<DemoRecord> {
  const sort = query.sort?.[0];
  const ordered = sort
    ? [...rows].sort((a, b) => {
        const left = a[sort.field as "name" | "amount" | "createdAt"];
        const right = b[sort.field as "name" | "amount" | "createdAt"];
        const sign = left < right ? -1 : left > right ? 1 : 0;
        return sort.dir === "asc" ? sign : -sign;
      })
    : rows;
  const start = (query.page - 1) * query.pageSize;
  const items = ordered.slice(start, start + query.pageSize);
  return {
    items,
    total: rows.length,
    page: query.page,
    pageSize: query.pageSize,
    hasMore: start + items.length < rows.length,
  };
}

/**
 * The endpoint descriptor the cell sorts against.
 *
 * `createdAt` is deliberately absent from `sortable` even though the column
 * asks for nothing: it shows the intersection working — a backend that sorts
 * by two of its four columns draws two sort controls, not four.
 */
const CATALOG_ENDPOINT: ListEndpoint = {
  pagination: "page-size",
  sortable: ["name", "amount"],
};

const CATALOG_RECORDS = seedRecords(28);

/**
 * Enough rows to make virtualisation engage, and to time an interaction
 * against `performance-budget`'s 100 ms ceiling with a straight face.
 */
const CATALOG_MANY_RECORDS = seedRecords(4000);

function recordColumns(t: (key: string) => string, locale: string): DataColumn<DemoRecord>[] {
  return [
    {
      id: "name",
      header: t("name"),
      rowHeader: true,
      sortable: true,
      truncate: (row) => row.name,
      cell: (row) => row.name,
    },
    {
      id: "status",
      header: t("status"),
      width: "min",
      cell: (row) => (
        <StatusChip tone={row.status === "blocked" ? "danger" : "neutral"}>
          {t(`tone-${row.status === "blocked" ? "danger" : "neutral"}`)}
        </StatusChip>
      ),
    },
    {
      id: "amount",
      header: t("amount"),
      numeric: true,
      sortable: true,
      cell: (row) => <NumberValue value={row.amount} compact={false} />,
    },
    {
      id: "createdAt",
      header: t("created"),
      width: "min",
      cell: (row) => formatDay(row.createdAt, { locale }),
    },
  ];
}

/**
 * Every fourth record stands in for one this operator may not act on: no
 * checkbox rather than a refusal after the fact.
 *
 * Module scope, like the columns, because `DataTable` documents `selectable`
 * and `rowKey` as needing a stable identity — the per-page selection work is
 * memoised on them, and an inline arrow makes that memo miss every render.
 */
const selectable = (id: string) => !id.endsWith("4");

/**
 * Every fifth record stands in for one with nothing under it, and gets no
 * disclosure control rather than one that opens an empty box.
 */
const expandable = (id: string) => !id.endsWith("5");

/**
 * The rows opened in the `default` cell, and why there are four.
 *
 * The case `expansion` exists for is comparing children **across** parents, so
 * one open row would be showing a record page with extra steps. The four also
 * carry the panel's four outcomes side by side — ready, loading, failed, empty
 * — which is the only way a reader can see that those states are the caller's,
 * through `Section`, and what they look like once wired.
 */
const OPEN_ROWS: ReadonlySet<string> = new Set(["rec_0001", "rec_0002", "rec_0003", "rec_0004"]);

/**
 * Four in every state, and the cheaper alternative was measured and dropped.
 *
 * The axis is not free: it takes this page from **2,060 nodes to 4,809** and
 * the accessibility sweep — whose cost is the page rather than the cell — from
 * 1.2 to 1.9 minutes against a 180-second budget. Opening one row everywhere
 * except `default` was tried against exactly that, and it is **189 nodes**:
 * the cost is the sixteen extra grids, not what is inside them, and trimming
 * the demonstration would have bought a rounding error at the price of the
 * `overflow` cell no longer showing several open rows inside a window — which
 * is the case `data-table-window.ts` exists for.
 *
 * `playwright.config.ts` already settled the general question for `Stepper`
 *: *"Two entries sitting on the budget under load is the budget being
 * wrong rather than the entries. The axes are not the thing to trim."*
 */

/**
 * Six rows rather than five once the disclosure column is on, because five is
 * one short of showing the control at all.
 *
 * Four are open, the fifth has nothing under it and therefore no control, and
 * that leaves no row anywhere in the grid drawing a **shut** one — which is
 * the state every row on a real screen is in when it loads. Found by looking
 * for it: the cell had no `aria-expanded="false"` anywhere in it.
 */
const EXPANSION_PAGE_SIZE = 6;

/** Deterministic children, from the same seeder the page itself uses. */
const childrenOf = (id: string) => seedRecords(3, Number(id.slice(4)) * 10);

/** Which of the four outcomes this parent's panel is standing in for. */
function panelStatus(id: string) {
  if (id.endsWith("2")) return "loading" as const;
  if (id.endsWith("3")) return "error" as const;
  if (id.endsWith("4")) return "empty" as const;
  return "ready" as const;
}

const rowKey = (row: DemoRecord) => row.id;

function DataTableCell({ state, variant, t }: RenderArgs) {
  const locale = useLocale();
  const [query, setQuery] = React.useState<ListQuery>(() => ({
    page: 1,
    pageSize: variant.expansion === "on" ? EXPANSION_PAGE_SIZE : 5,
  }));
  // Held above the query on purpose — that is what makes a selection survive
  // paging, which the bulk endpoint fully supports.
  const [selected, setSelected] = React.useState<ReadonlySet<string>>(new Set());
  // The real hook, not a stand-in: hiding a column here survives a reload,
  // which is the only way a reader can check that the claim is true.
  const [preferences, setPreferences] = useTablePreferences("catalog-data-table");
  const [expanded, setExpanded] = React.useState<ReadonlySet<string>>(OPEN_ROWS);

  /**
   * Stable, because `DataTable` memoises its rows and documents this prop as
   * needing a stable identity — an arrow written inline in the JSX gives every
   * row a new prop on every render, which is the thing the memo exists to
   * prevent.
   */
  const renderExpanded = React.useCallback(
    (_row: DemoRecord, id: string) => <ChildPanel id={id} t={t} />,
    [t],
  );

  const columns = React.useMemo(() => recordColumns(t, locale), [t, locale]);
  const shown = React.useMemo(
    () => (is(state, "minimal") ? columns.slice(0, 2) : columns),
    [columns, state],
  );

  const rows = React.useMemo(
    () =>
      is(state, "long")
        ? CATALOG_RECORDS.map(withLongName)
        : is(state, "overflow")
          ? CATALOG_MANY_RECORDS
          : CATALOG_RECORDS,
    [state],
  );

  /**
   * Memoised, and that is not a detail of the demo.
   *
   * Unmemoised, this re-sliced four thousand rows on every render — including
   * every scroll event — and the fresh array then invalidated every memo in
   * the table that is keyed on `rows`. Measuring a scroll gave 120–140 ms
   * against a 100 ms budget, and the cost was **this**, not the component.
   * A real caller gets a stable `data` reference back from the query cache
   * between renders, so the fixture has to be stable too or the measurement is
   * of the wrong thing.
   */
  // `empty` is no records at all; `zero` is this filter matching none of them.
  const asked: ListQuery = React.useMemo(
    () =>
      is(state, "zero")
        ? { ...query, filters: { name: "zzz" } }
        : is(state, "overflow")
          ? { ...query, page: 1, pageSize: 4000 }
          : query,
    [state, query],
  );
  const result = React.useMemo(
    () =>
      is(state, "empty") || is(state, "zero")
        ? { items: [], total: 0, page: 1, pageSize: query.pageSize, hasMore: false }
        : serve(rows, asked),
    [state, rows, asked, query.pageSize],
  );

  return (
    <DataTable<DemoRecord>
      columns={shown}
      endpoint={CATALOG_ENDPOINT}
      query={asked}
      onQueryChange={setQuery}
      result={is(state, "loading") ? undefined : result}
      loading={is(state, "loading")}
      error={
        is(state, "error")
          ? {
              code: "UNKNOWN_ERROR",
              message: t("error-body"),
              requestId: sampleRequestId,
              status: 500,
            }
          : null
      }
      onRetry={() => {}}
      rowKey={rowKey}
      columnPreferences={{ value: preferences, onChange: setPreferences }}
      selection={
        variant.selection === "on" ? { selected, onChange: setSelected, selectable } : undefined
      }
      expansion={
        variant.expansion === "on"
          ? { expanded, onChange: setExpanded, render: renderExpanded, expandable }
          : undefined
      }
      label={t("table-label")}
      empty={
        <EmptyState
          title={t("empty-title")}
          description={t("empty-body")}
          action={<Button size="sm">{t("empty-action")}</Button>}
        />
      }
      emptyFiltered={
        <EmptyState
          variant="zero"
          value={<NumberValue value={0} compact={false} />}
          title={t("zero-title")}
          description={t("zero-body")}
          action={
            <Button size="sm" variant="outline">
              {t("zero-action")}
            </Button>
          }
        />
      }
      className="w-full"
    />
  );
}

/**
 * A name long enough to make the truncating column do its job.
 *
 * Long enough matters: at five repetitions it measured 287px inside a column
 * capped at 320, so the cell rendered in full and the `long` state was quietly
 * showing the same thing as `default`. A state that does not reach its own
 * edge case is not covering it.
 */
function withLongName(row: DemoRecord): DemoRecord {
  return { ...row, name: new Array(12).fill(row.name).join(" ") };
}

/**
 * What one open row discloses, and where its five states come from.
 *
 * `DataTable` renders the row, the indent and the semantics; everything inside
 * is this — which is the boundary the component draws deliberately. A panel
 * that fetches is a region that loads, empties, fails and retries, and
 * `Section` already carries that contract with `aria-busy` and the 200 ms
 * threshold on it. A second five-state machine inside the table would give the
 * panel a different personality on every screen that used it.
 */
function ChildPanel({ id, t }: { id: string; t: (key: string) => string }) {
  const status = panelStatus(id);
  return (
    <Section
      status={status}
      skeleton={<ChildSkeleton />}
      errorMessage={t("error-body")}
      requestId={sampleRequestId}
      onRetry={() => {}}
      empty={
        <EmptyState
          title={t("empty-title")}
          action={<Button size="sm">{t("empty-action")}</Button>}
        />
      }
    >
      <ChildTable id={id} t={t} />
    </Section>
  );
}

/**
 * The nested table itself — its own header, its own columns, its own per-row
 * action, and a name of its own.
 *
 * Written here rather than in `data-table.tsx` because it is the caller's:
 * only the caller knows what a child record is or which of its fields identify
 * it, and a component that guessed would produce a table of an id and a
 * timestamp. What the base owns is the row that holds it.
 */
function ChildTable({ id, t }: { id: string; t: (key: string) => string }) {
  return (
    <Table className="text-theme-xs">
      <TableCaption visuallyHidden>{t("children")}</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead className="px-2 py-1.5">{t("name")}</TableHead>
          <TableHead className="px-2 py-1.5">{t("status")}</TableHead>
          <TableHead numeric className="px-2 py-1.5">
            {t("amount")}
          </TableHead>
          <TableHead className="w-px px-2 py-1.5">
            <span className="sr-only">{t("actions")}</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {childrenOf(id).map((child) => (
          <TableRow key={child.id}>
            <TableHead scope="row" className="text-foreground px-2 py-1.5 font-medium">
              {child.name}
            </TableHead>
            <TableCell className="px-2 py-1.5">
              <StatusChip tone={child.status === "blocked" ? "danger" : "neutral"}>
                {t(`tone-${child.status === "blocked" ? "danger" : "neutral"}`)}
              </StatusChip>
            </TableCell>
            <TableCell numeric className="px-2 py-1.5">
              <NumberValue value={child.amount} compact={false} />
            </TableCell>
            <TableCell className="w-px px-2 py-1.5">
              <Button size="sm" variant="ghost">
                {t("edit")}
              </Button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/** Shaped like the nested table, not a grey box where one will be. */
function ChildSkeleton() {
  return (
    <div className="flex flex-col gap-2">
      {[0, 1, 2].map((row) => (
        <div key={row} className="flex items-center gap-2">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-3 w-14" />
          <Skeleton className="ms-auto h-3 w-12" />
        </div>
      ))}
    </div>
  );
}

export const dataTableCell: CatalogRenderer = (args) => <DataTableCell {...args} />;
