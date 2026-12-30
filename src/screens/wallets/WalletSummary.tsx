"use client";
import * as React from "react";

import { CardContent } from "@/components/ui/card";
import { DatePicker, type DateRangeValue } from "@/components/ui/date-picker";
import { ErrorState } from "@/components/ui/error-state";
import { FormField } from "@/components/ui/form-field";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusChip } from "@/components/ui/status-chip";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { FactList } from "@/components/ui/fact-list";
import { summariseWalletEntries } from "@/lib/api/generated/quarkino-operations";
import { formatNumber } from "@/lib/format";
import { instantsOf } from "@/lib/instant";
import type { RecordSource } from "@/lib/pages/binding";
import { BlockCard } from "@/lib/pages/block-card";
import { Cell } from "@/lib/pages/cells";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { kindName, type Summary, type Wallet } from "./wallet";

/** What came in and went out between two days, by kind, each figure the server's. */
export function WalletSummary({ record: { id } }: { record: Wallet }) {
  const { reading } = usePage();
  const { locale, money, words } = reading;
  const [days, setDays] = React.useState<DateRangeValue>({ from: null, to: null });
  const { from, to } = days;
  const {
    record: summary,
    error,
    refetch,
  } = useRecord<Summary>(
    React.useMemo<RecordSource<Summary>>(
      () => ({
        operation: summariseWalletEntries,
        params: () => ({ id }),
        query: () => instantsOf({ from: from ?? undefined, to: to ?? undefined }),
      }),
      [id, from, to],
    ),
  );
  const figure = (minor: number) => (
    <Cell kind="money" value={money(minor, summary!.currencyCode)} />
  );
  return (
    <BlockCard>
      <CardContent className="flex flex-col gap-5">
        <FormField label={words("range")} description={words("range-help")} className="max-w-sm">
          <DatePicker mode="range" value={days} onValueChange={setDays} />
        </FormField>
        {error && !summary ? (
          <ErrorState message={error.message} onRetry={() => void refetch()} />
        ) : !summary ? (
          <Skeleton className="h-32 w-full" />
        ) : (
          <>
            <FactList
              items={(["opening", "closing"] as const).map((end) => ({
                id: end,
                label: words(end),
                value: figure(end === "opening" ? summary.openingMinor : summary.closingMinor),
                missingReason: words("no-entries"),
              }))}
            />
            {summary.kinds.length === 0 ? (
              <p className="text-theme-sm text-foreground-muted">{words("no-entries")}</p>
            ) : (
              <Table aria-label={words("by-kind")}>
                <TableHeader>
                  <TableRow>
                    <TableHead>{words("kind")}</TableHead>
                    <TableHead>{words("direction")}</TableHead>
                    <TableHead className="text-end">{words("count")}</TableHead>
                    <TableHead className="text-end">{words("total")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {summary.kinds.map(({ kind, direction, count, totalMinor }) => (
                    <TableRow key={`${kind}:${direction}`}>
                      <TableCell>{kindName(kind, reading)}</TableCell>
                      <TableCell>
                        <StatusChip tone={direction === "CREDIT" ? "success" : "warning"}>
                          {words(direction === "CREDIT" ? "credit" : "debit")}
                        </StatusChip>
                      </TableCell>
                      <TableCell className="text-end tabular-nums">
                        {formatNumber(count, { locale })}
                      </TableCell>
                      <TableCell className="text-end">{figure(totalMinor)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </>
        )}
      </CardContent>
    </BlockCard>
  );
}
