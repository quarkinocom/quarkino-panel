"use client";
import * as React from "react";

import { SkeletonText } from "@/components/ui/skeleton";
import { StatRow } from "@/components/ui/stat-row";
import { StatusChip } from "@/components/ui/status-chip";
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
import { dryRunRetention } from "@/lib/api/generated/quarkino-operations";
import { formatDateTime, formatList } from "@/lib/format";
import { ReadFailure } from "@/lib/pages/blocks";
import { Cell } from "@/lib/pages/cells";
import { SectionCard } from "@/lib/pages/block-card";
import { PageHeaderChips } from "@/lib/pages/own-heading";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { PurgeNow } from "./PurgeNow";
import { PurgeResult } from "./PurgeResult";
import type { Dry, Purged } from "./retention";
import { Uncovered } from "./Uncovered";

type Row = Dry["rows"][number];

function Sample({ row }: { row: Row }) {
  const { reading } = usePage();
  const { words, locale } = reading;
  if (row.sample.length === 0) {
    return row.reason ? <bdi>{row.reason}</bdi> : <Cell kind="code" value={null} />;
  }
  return (
    <span className="flex min-w-0 flex-col gap-1">
      <bdi dir="ltr" className="font-mono wrap-anywhere">
        {row.sample.join(", ")}
        {row.sampleTruncated ? " …" : ""}
      </bdi>
      {row.sampleTruncated && (
        <span className="text-theme-xs text-foreground-muted">{words("truncated")}</span>
      )}
      {row.cascadedBy.length > 0 && (
        <span className="text-theme-xs text-foreground-muted">
          {words("cascaded-by", { jobs: formatList(row.cascadedBy, { locale }) })}
        </span>
      )}
    </span>
  );
}

/** What the purge would delete if it ran at this instant. Nothing is deleted. */
export function DryRun() {
  const { reading } = usePage();
  const { words, locale } = reading;
  const { record, error, refetch } = useRecord<Dry>({ operation: dryRunRetention });
  const [purged, setPurged] = React.useState<Purged | null>(null);
  if (purged) {
    return (
      <PurgeResult
        purged={purged}
        onPreview={() => {
          setPurged(null);
          void refetch();
        }}
      />
    );
  }
  if (!record) {
    return error ? (
      <ReadFailure error={error} onRetry={() => void refetch()} />
    ) : (
      <SkeletonText lines={8} />
    );
  }
  const direct = record.rows.reduce((sum, row) => sum + (row.count ?? 0), 0);
  const cascaded = record.rows.reduce((sum, row) => sum + (row.cascaded ?? 0), 0);
  return (
    <div className="flex flex-col gap-4">
      {/* Beside the page's title, as a record's state is. */}
      <PageHeaderChips>
        <StatusChip tone="info">{words("dry-run")}</StatusChip>
      </PageHeaderChips>
      <p className="text-theme-sm text-foreground-muted">
        {words("counted-at", { when: formatDateTime(record.runAt, { locale }) })}
      </p>
      <StatRow
        items={[
          { id: "total", label: words("total-rows"), value: record.totalRows },
          { id: "direct", label: words("direct"), value: direct },
          { id: "cascaded", label: words("cascaded"), value: cascaded },
        ]}
      />
      <SectionCard title={words("tables")} flush>
        {record.rows.length === 0 ? (
          <p className="text-theme-sm text-foreground-muted px-4 pb-4">
            {words("nothing-to-delete")}
          </p>
        ) : (
          <TableScroll label={words("tables")} pinFirstColumn>
            <Table>
              <TableCaption visuallyHidden>{words("tables")}</TableCaption>
              <TableHeader>
                <TableRow>
                  {["table", "cutoff", "deletes", "cascaded", "sample"].map((column) => (
                    <TableHead key={column}>{words(column)}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {record.rows.map((row) => (
                  <TableRow key={`${row.owner}/${row.model}`}>
                    <TableHead scope="row">
                      <Cell kind="code" value={row.model} />
                    </TableHead>
                    <TableCell>
                      <Cell kind="date" value={row.cutoff} />
                    </TableCell>
                    <TableCell>
                      <Cell kind="num" value={row.count} />
                    </TableCell>
                    <TableCell>
                      <Cell kind="num" value={row.cascaded} />
                    </TableCell>
                    <TableCell>
                      <Sample row={row} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableScroll>
        )}
      </SectionCard>
      <Uncovered entries={record.notCovered} />
      <Note tone="info">{words("slow")}</Note>
      <PurgeNow counted={record} onPurged={setPurged} />
    </div>
  );
}
