"use client";
import * as React from "react";

import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { FilterBar } from "@/components/ui/filter-bar";
import { RelativeTime } from "@/components/ui/relative-time";
import { useListQueryUrl } from "@/hooks/useListQueryUrl";
import { listChatBotUpdates } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import { formatNumber } from "@/lib/format";
import type { ColumnBindings, RecordSource, RowSource } from "@/lib/pages/binding";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";
import { PageTable, useRows } from "@/lib/pages/PageTable";

import { BOT_STATUSES, UPDATE_ACTIONS, UPDATE_COLUMNS, updateColumns, updateRows } from "./bots";

type Updates = Answer<"listChatBotUpdates">;

const PAGE = { pageSize: 20 };

/** One row is enough: what is wanted is how many there are, and the newest. */
const counting = (status?: string): RecordSource<Updates> => ({
  operation: listChatBotUpdates,
  query: () => ({ pageSize: "1", ...(status && { status }) }),
});
const COUNTED = {
  any: counting(),
  KEPT: counting("KEPT"),
  FAILED: counting("FAILED"),
  HANDLED: counting("HANDLED"),
};

/** What the messenger posted to the bots, and what became of each. */
export function Bots() {
  const { reading } = usePage();
  const { locale, words } = reading;
  const [query, setQuery] = useListQueryUrl(PAGE);
  const rows = useRows(updateRows as RowSource<unknown>, query);
  const any = useRecord(COUNTED.any).record;
  const kept = useRecord(COUNTED.KEPT).record;
  const failed = useRecord(COUNTED.FAILED).record;
  const handled = useRecord(COUNTED.HANDLED).record;

  if (!rows.result && rows.error?.status === 403) {
    return <ErrorState kind="forbidden" message={rows.error.message} />;
  }
  const newest = any?.updates[0]?.receivedAt;
  const count = (answer: Updates | undefined) =>
    answer ? formatNumber(answer.total, { locale }) : "…";
  const figures: [label: string, value: React.ReactNode][] = [
    [
      words("bot.last"),
      newest ? <RelativeTime value={newest} /> : any ? words("bot.none-yet") : "…",
    ],
    [words("bot.KEPT"), count(kept)],
    [words("bot.FAILED"), count(failed)],
    [words("bot.HANDLED"), count(handled)],
  ];
  return (
    <div className="flex flex-col gap-5">
      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {figures.map(([label, value]) => (
          <div
            key={label}
            className="border-border bg-surface rounded-surface flex flex-col gap-1 border p-4"
          >
            <dt className="text-theme-sm text-foreground-muted">{label}</dt>
            <dd className="text-foreground font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <FilterBar
        filters={[
          {
            key: "status",
            kind: "select",
            label: words("bot.status"),
            options: BOT_STATUSES.map((value) => ({ value, label: words(`bot.${value}`) })),
          },
        ]}
        endpoint={rows.endpoint}
        query={query}
        onQueryChange={setQuery}
      />
      <PageTable
        source={updateRows as RowSource<unknown>}
        columns={UPDATE_COLUMNS}
        bindings={updateColumns as ColumnBindings<unknown>}
        rowActions={UPDATE_ACTIONS}
        label={words("bot.updates")}
        rows={rows}
        query={query}
        onQueryChange={setQuery}
        empty={
          <EmptyState
            title={words("bot.no-updates")}
            description={words("bot.no-updates-body")}
            action={null}
          />
        }
      />
      <Note tone="info">{words("bot.note")}</Note>
    </div>
  );
}
