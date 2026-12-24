"use client";
import * as React from "react";

import { Heading } from "@/components/ui/heading-level";
import { NumberValue } from "@/components/ui/number-value";
import { SkeletonText } from "@/components/ui/skeleton";
import { StatRow } from "@/components/ui/stat-row";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableScroll,
} from "@/components/ui/table";
import { listSensitiveActions } from "@/lib/api/generated/quarkino-operations";
import { formatList } from "@/lib/format";
import { ReadFailure } from "@/lib/pages/blocks";
import { Cell, Chips } from "@/lib/pages/cells";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { CountersDegraded } from "./CountersDegraded";
import { lengthOf, sensitiveLabel, type Policies } from "./security";

/** What is counted per address, and after how many it is refused. Set in code. */
export function Thresholds() {
  const { reading } = usePage();
  const { locale, words } = reading;
  const { record, error, refetch } = useRecord<Policies>({ operation: listSensitiveActions });
  if (!record) {
    return error ? (
      <ReadFailure error={error} onRetry={() => void refetch()} />
    ) : (
      <SkeletonText lines={8} />
    );
  }
  const { actions, crossActionThreshold, crossActionWindowMinutes } = record;
  return (
    <div className="flex flex-col gap-8">
      <CountersDegraded />
      <StatRow
        items={[
          { id: "declared", label: words("declared"), value: actions.length },
          {
            id: "together",
            label: words("together"),
            value: crossActionThreshold ?? null,
            caption:
              crossActionWindowMinutes === undefined
                ? undefined
                : words("within", { minutes: crossActionWindowMinutes }),
          },
        ]}
      />
      <section className="flex min-w-0 flex-col gap-3">
        <Heading className="text-foreground text-lg font-semibold">{words("thresholds")}</Heading>
        <TableScroll label={words("thresholds")} pinFirstColumn>
          <Table>
            <TableCaption visuallyHidden>{words("thresholds")}</TableCaption>
            <TableHeader>
              <TableRow>
                {["action", "threshold", "window", "lengths", "store-down"].map((column) => (
                  <TableHead key={column}>{words(column)}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {actions.map((action) => (
                <TableRow key={action.key}>
                  <TableHead scope="row">
                    <Cell
                      kind="title"
                      value={{
                        title: sensitiveLabel(action.key, action.label, words),
                        subtitle: action.key,
                      }}
                    />
                  </TableHead>
                  <TableCell>
                    <NumberValue value={action.threshold} />
                  </TableCell>
                  <TableCell>{lengthOf(action.windowMinutes, reading)}</TableCell>
                  <TableCell>
                    {formatList(
                      action.escalationMinutes.map((minutes) => lengthOf(minutes, reading)),
                      { locale },
                    )}
                  </TableCell>
                  <TableCell>
                    <Chips
                      chips={[
                        action.failClosedOnStoreOutage
                          ? { label: words("refuses"), tone: "warning" }
                          : { label: words("lets-through"), tone: "neutral" },
                      ]}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableScroll>
        <p className="text-theme-sm text-foreground-muted leading-prose">{words("hourly")}</p>
      </section>
    </div>
  );
}
