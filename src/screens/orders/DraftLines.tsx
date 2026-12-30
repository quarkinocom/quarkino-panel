"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { DataTable, type DataColumn } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { RecordActions, type RecordAction } from "@/components/ui/record-actions";
import {
  overrideOrderDraftLinePrice,
  removeOrderDraftLine,
} from "@/lib/api/generated/quarkino-operations";
import { useSession } from "@/lib/api/react/SessionProvider";
import { emptyListQuery, type ListEndpoint } from "@/lib/api/list-query";
import type { CellValue, Chip, Reading } from "@/lib/pages/binding";
import { Cell } from "@/lib/pages/cells";
import { usePage } from "@/lib/pages/PageProvider";

import { config } from "./config";
import { PRICES } from "./dialog-fields";
import type { DraftLine } from "./draft";
import { RemoveLineDialog } from "./draft-confirms";
import { amount, type Order } from "./orders";
import { ProductLink } from "./ProductLink";

const view = config.views.draft!;
const block =
  view.kind === "blocks"
    ? view.tabs.flatMap((tab) => tab.main).find((one) => one.id === "lines" && one.type === "table")
    : undefined;

const WHOLE: ListEndpoint = { pagination: "capped" };

/** Said by the line itself: one from the catalogue may have lost its product since. */
const isFree = ({ origin }: DraftLine) => origin === "free";

const flags = (line: DraftLine, { words }: Reading): Chip[] => [
  ...(isFree(line) ? [{ label: words("free-line"), tone: "neutral" as const }] : []),
  ...(typeof line.overriddenUnitPriceCents === "number"
    ? [{ label: words("agreed"), tone: "info" as const }]
    : []),
  ...(line.unavailableAt ? [{ label: words("unavailable"), tone: "danger" as const }] : []),
];

const values: Record<string, (line: DraftLine, reading: Reading) => CellValue> = {
  item: ({ title, reference, description }) => ({ title, subtitle: reference || description }),
  qty: ({ quantity }) => quantity,
  cat: (line, reading) =>
    isFree(line) ? null : amount(line.unitPriceCents, line.draft.currency, reading),
  sum: (line, reading) => amount(line.lineTotalCents, line.draft.currency, reading),
  agreed: (line, reading) =>
    amount(
      line.overriddenUnitPriceCents ?? (isFree(line) ? line.unitPriceCents : null),
      line.draft.currency,
      reading,
    ),
  flag: (line, reading) => {
    const chips = flags(line, reading);
    return chips.length > 0
      ? chips
      : [{ label: reading.words("catalogue"), tone: "neutral" as const }];
  },
};

/**
 * What is on a draft. Both of a line's actions are made from the version the
 * whole draft was read with, so each line carries the draft it was read in.
 */
export function DraftLines({ record: draft }: { record: Order }) {
  const { offered, reading, t, tools } = usePage();
  const { can } = useSession();
  const tPages = useTranslations("pages");
  const [query, setQuery] = React.useState(() => emptyListQuery(100));
  const [removing, setRemoving] = React.useState<DraftLine | null>(null);
  if (block?.type !== "table") return null;

  const actionsOf = (line: DraftLine): RecordAction[] => [
    ...(offered(overrideOrderDraftLinePrice) && can(PRICES) && !isFree(line)
      ? [
          {
            id: "agreed-price",
            label: reading.words("agreed-price"),
            onSelect: () => tools.open("linePrice", line, line.title),
          },
        ]
      : []),
    ...(offered(removeOrderDraftLine)
      ? [
          {
            id: "remove-line",
            label: reading.words("remove-line"),
            onSelect: () => setRemoving(line),
          },
        ]
      : []),
  ];
  const lines = draft.lines.map((line): DraftLine => ({ ...line, draft }));
  const columns: DataColumn<DraftLine>[] = [
    ...block.columns.map((column): DataColumn<DraftLine> => ({
      id: column.id,
      header: t(column.label),
      numeric: column.kind === "num" || column.kind === "money",
      cell: (line) => {
        const cell = <Cell kind={column.kind} value={values[column.id]?.(line, reading)} />;
        return column.id === "item" ? <ProductLink line={line}>{cell}</ProductLink> : cell;
      },
    })),
    {
      id: "actions",
      header: tPages("actions"),
      headerHidden: true,
      width: "min",
      cell: (line) => <RecordActions actions={actionsOf(line)} record={line.title} />,
    },
  ];
  return (
    <>
      <DataTable
        columns={columns}
        endpoint={WHOLE}
        query={query}
        onQueryChange={setQuery}
        result={{
          items: lines,
          total: lines.length,
          page: 1,
          pageSize: lines.length || 1,
          hasMore: false,
        }}
        rowKey={({ id }) => id}
        label={t(block.title!)}
        empty={<EmptyState title={reading.words("no-lines")} action={null} />}
      />
      {removing && <RemoveLineDialog line={removing} onClose={() => setRemoving(null)} />}
    </>
  );
}
