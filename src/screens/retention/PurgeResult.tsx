"use client";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Heading } from "@/components/ui/heading-level";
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
import { formatDateTime } from "@/lib/format";
import { SectionCard } from "@/lib/pages/block-card";
import { Cell } from "@/lib/pages/cells";
import { PageHeaderChips } from "@/lib/pages/own-heading";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import type { Purged } from "./retention";

/**
 * What a purge deleted, table by table. It is in the answer to the purge and
 * nowhere else, so it stands where the preview was and is gone with the page.
 */
export function PurgeResult({ purged, onPreview }: { purged: Purged; onPreview: () => void }) {
  const { words, locale } = usePage().reading;
  const at = (when: string) => formatDateTime(when, { locale });
  return (
    <div className="flex flex-col gap-4">
      <PageHeaderChips>
        <StatusChip tone="success">{words("done")}</StatusChip>
      </PageHeaderChips>
      <div role="status" className="flex flex-col gap-1">
        <Heading className="text-foreground text-lg font-semibold">{words("purged-title")}</Heading>
        <p className="text-theme-sm text-foreground-muted">
          {words("purged-when", { from: at(purged.startedAt), to: at(purged.finishedAt) })}
        </p>
      </div>
      <StatRow
        items={[
          { id: "deleted", label: words("purged-total"), value: purged.totalDeleted },
          { id: "jobs", label: words("purge-jobs"), value: purged.rows.length },
        ]}
      />
      {purged.rows.length > 0 && (
        <SectionCard title={words("purged-tables")} flush>
          <TableScroll label={words("purged-tables")} pinFirstColumn>
            <Table>
              <TableCaption visuallyHidden>{words("purged-tables")}</TableCaption>
              <TableHeader>
                <TableRow>
                  {["table", "window", "cutoff", "deleted"].map((column) => (
                    <TableHead key={column}>{words(column)}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {purged.rows.map((row) => (
                  <TableRow key={row.key}>
                    <TableHead scope="row">
                      <Cell kind="title" value={{ title: row.model, subtitle: row.key }} />
                    </TableHead>
                    <TableCell>{words("days", { count: row.windowDays })}</TableCell>
                    <TableCell>
                      <Cell kind="date" value={row.cutoff} />
                    </TableCell>
                    <TableCell>
                      <Cell kind="num" value={row.deleted} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableScroll>
        </SectionCard>
      )}
      <Note tone="info">{words("purged-note")}</Note>
      <div>
        <Button type="button" variant="outline" onClick={onPreview}>
          {words("preview-again")}
        </Button>
      </div>
    </div>
  );
}
