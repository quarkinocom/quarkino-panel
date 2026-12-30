"use client";
import * as React from "react";

import { Card } from "@/components/ui/card";
import { Heading } from "@/components/ui/heading-level";
import { Skeleton } from "@/components/ui/skeleton";
import type { Operation } from "@/lib/api/operations";
import { formatNumber } from "@/lib/format";

import type { RecordSource } from "./binding";
import { usePage, useRecord } from "./PageProvider";

/** A count read on its own: `undefined` while it is asked, `null` where nobody may say it. */
export type Figure = number | null | undefined;

/**
 * How many rows a list has for one question, from the total beside its first row.
 * A role that may not read the list asks nothing.
 */
export function useTotal(operation: Operation, filters: Readonly<Record<string, string>>): Figure {
  const { offered } = usePage();
  const readable = offered(operation);
  const asked = JSON.stringify(filters);
  const { record, isPending } = useRecord<number>(
    React.useMemo<RecordSource<number> | undefined>(
      () =>
        readable
          ? {
              operation,
              query: () => ({ ...(JSON.parse(asked) as Record<string, string>), pageSize: "1" }),
              pick: ({ total }: { total?: number }) => total,
            }
          : undefined,
      [readable, operation, asked],
    ),
  );
  if (!readable) return null;
  return record ?? (isPending ? undefined : null);
}

/** The board's compact cards over counts. One that cannot be said has no card, never a zero. */
export function FigureCards({ figures }: { figures: Readonly<Record<string, Figure>> }) {
  const { reading } = usePage();
  const said = Object.entries(figures).filter(([, value]) => value !== null);
  if (said.length === 0) return null;
  return (
    <div className="@container">
      <div className="grid grid-cols-1 gap-4 @sm:grid-cols-2 @3xl:grid-cols-3">
        {said.map(([label, value]) => (
          <Card key={label} className="gap-1 px-4 py-3">
            <Heading className="text-theme-xs text-foreground-muted font-medium">
              {reading.words(label)}
            </Heading>
            {value === undefined || value === null ? (
              <Skeleton className="h-7 w-12" />
            ) : (
              <span className="text-foreground text-lg font-semibold tabular-nums">
                {formatNumber(value, { locale: reading.locale })}
              </span>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}
