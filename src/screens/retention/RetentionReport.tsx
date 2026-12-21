"use client";
import Link from "next/link";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Heading } from "@/components/ui/heading-level";
import { RelativeTime } from "@/components/ui/relative-time";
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
import { getRetentionReport } from "@/lib/api/generated/quarkino-operations";
import { ReadFailure } from "@/lib/pages/blocks";
import { Cell, Chips } from "@/lib/pages/cells";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { config as settings } from "../settings/config";
import type { Report } from "./retention";
import { Uncovered } from "./Uncovered";

type Row = Report["rows"][number];

function LastRun({ row }: { row: Row }) {
  const { words } = usePage().reading;
  const run = row.lastRun;
  if (!run) return <>{words("never")}</>;
  return (
    <span className="inline-flex flex-wrap gap-x-1">
      <RelativeTime value={run.at} />
      <span aria-hidden>·</span>
      <span>
        {run.deleted === null ? words("run-unknown") : words("run-deleted", { count: run.deleted })}
      </span>
    </span>
  );
}

/** Tables purged by age, the job that purges each, and its window. Read only. */
export function RetentionReport() {
  const { reading, tools } = usePage();
  const { words } = reading;
  const { record, error, refetch } = useRecord<Report>({ operation: getRetentionReport });
  if (!record) {
    return error ? (
      <ReadFailure error={error} onRetry={() => void refetch()} />
    ) : (
      <SkeletonText lines={8} />
    );
  }
  const { rows } = record;
  const latest = rows
    .map((row) => row.lastRun?.at)
    .filter((at): at is string => Boolean(at))
    .toSorted()
    .at(-1);
  return (
    <div className="flex flex-col gap-8">
      <StatRow
        items={[
          { id: "tables", label: words("purgeable"), value: rows.length },
          { id: "no-job", label: words("no-job"), value: rows.filter((row) => !row.job).length },
        ]}
      />
      <p className="text-theme-sm text-foreground-muted">
        {words("last-run")}: {latest ? <RelativeTime value={latest} /> : words("never")}
      </p>
      <section className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Heading className="text-foreground text-lg font-semibold">{words("tables")}</Heading>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild size="sm" variant="outline">
              <Link href={settings.views.page!.path}>{words("change-windows")}</Link>
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => tools.refresh()}>
              {words("reload")}
            </Button>
          </div>
        </div>
        {rows.length === 0 ? (
          <p className="text-theme-sm text-foreground-muted">{words("no-rows")}</p>
        ) : (
          <TableScroll label={words("tables")} pinFirstColumn>
            <Table>
              <TableCaption visuallyHidden>{words("tables")}</TableCaption>
              <TableHeader>
                <TableRow>
                  {["table", "owner", "job", "window", "last-run"].map((column) => (
                    <TableHead key={column}>{words(column)}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={`${row.owner}/${row.model}`}>
                    <TableHead scope="row">
                      <Cell kind="code" value={row.model} />
                    </TableHead>
                    <TableCell>
                      <Cell kind="code" value={row.owner} />
                    </TableCell>
                    <TableCell>
                      {row.job ? (
                        <Cell kind="code" value={row.job} />
                      ) : (
                        <Chips chips={[{ label: words("no-job"), tone: "warning" }]} />
                      )}
                    </TableCell>
                    <TableCell>
                      {row.windowDays === null
                        ? words("no-window")
                        : words("days", { count: row.windowDays })}
                    </TableCell>
                    <TableCell>
                      <LastRun row={row} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableScroll>
        )}
      </section>
      <Uncovered entries={record.notCovered} />
    </div>
  );
}
