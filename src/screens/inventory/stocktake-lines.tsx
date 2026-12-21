"use client";
import * as React from "react";

import { EmptyState } from "@/components/ui/empty-state";
import { listStocktakeLines } from "@/lib/api/generated/quarkino-operations";
import { emptyListQuery } from "@/lib/api/list-query";
import { formatNumber } from "@/lib/format";
import type { Chip, ColumnBindings, Reading, RowSource } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";
import { PageTable, useRows } from "@/lib/pages/PageTable";
import { blocksOf } from "@/lib/pages/schema";

import { isOpen, lineName, type Line, type Stocktake } from "./stock";

const linesThat = (counted: "true" | "false"): RowSource<Line> => ({
  operation: listStocktakeLines,
  query: () => ({ filters: { counted } }),
  rowId: ({ id }) => id,
  rowName: lineName,
});

/** The server's own, once it has closed the stocktake. Before that there is none. */
function correction(line: Line, { locale, words }: Reading): Chip[] {
  const chips: Chip[] = [];
  if (line.adjustment !== null) {
    chips.push(
      line.adjustment === 0
        ? { label: words("no-correction"), tone: "neutral" }
        : {
            label: formatNumber(line.adjustment, { locale, signDisplay: "always" }),
            tone: line.adjustment > 0 ? "success" : "danger",
          },
    );
  }
  if (line.discrepancy === "PRESENT_BUT_SOLD")
    chips.push({ label: words("present-but-sold"), tone: "warning" });
  return chips;
}

const unit = {
  value: (line: Line, reading: Reading) => ({
    title: lineName(line, reading),
    subtitle: line.code,
  }),
};
const expected = { value: (line: Line) => line.expectedAtSnapshot };

const COUNTED: ColumnBindings<Line> = {
  p: unit,
  e: expected,
  m: { value: (line) => line.movedSinceSnapshot },
  c: { value: (line) => line.countedQuantity },
  d: { value: correction, sort: "adjustment" },
  t: { value: (line) => line.countedAt, sort: "countedAt" },
};
const UNCOUNTED: ColumnBindings<Line> = { p: unit, e: expected };

const TABLES = {
  "counted-lines": { source: linesThat("true"), cells: COUNTED, empty: "nothing-counted" },
  "still-to-count": { source: linesThat("false"), cells: UNCOUNTED, empty: "all-counted" },
};

function Lines({ stocktake, table }: { stocktake: Stocktake; table: keyof typeof TABLES }) {
  const { config, reading, t } = usePage();
  const [query, setQuery] = React.useState(() => emptyListQuery(25));
  const { source, cells, empty } = TABLES[table];
  const rows = useRows(source as RowSource<unknown>, query);
  const block = blocksOf(config.views.stocktake!).find(({ id }) => id === table);
  if (block?.type !== "table") return null;
  return (
    <PageTable
      source={source as RowSource<unknown>}
      columns={block.columns}
      card={block.card}
      bindings={cells as ColumnBindings<unknown>}
      // A closed stocktake takes no more counts.
      rowActions={isOpen(stocktake) ? block.rowActions : undefined}
      label={t(block.title!)}
      rows={rows}
      query={query}
      onQueryChange={setQuery}
      empty={<EmptyState title={reading.words(empty)} action={null} />}
    />
  );
}

export function CountedLines({ record }: { record: Stocktake }) {
  return <Lines stocktake={record} table="counted-lines" />;
}

export function UncountedLines({ record }: { record: Stocktake }) {
  return <Lines stocktake={record} table="still-to-count" />;
}
