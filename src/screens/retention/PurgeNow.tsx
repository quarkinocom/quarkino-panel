"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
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
import { isAppError } from "@/lib/api/app-error";
import { purgeRetentionNow } from "@/lib/api/generated/quarkino-operations";
import { formatDateTime } from "@/lib/format";
import { Cell } from "@/lib/pages/cells";
import { SectionCard } from "@/lib/pages/block-card";
import { usePage } from "@/lib/pages/PageProvider";

import type { Purged } from "./retention";

/**
 * Runs the scheduled purge now, over the same windows, after the preview has
 * been read. It deletes for good, so it names how many rows the preview
 * counted, and the server asks for a fresh confirmation of who is pressing it.
 */
export function PurgeNow({ counted }: { counted: number }) {
  const { offered, perform, reading } = usePage();
  const { words, locale } = reading;
  const tPages = useTranslations("pages");
  const [asking, setAsking] = React.useState(false);
  const [purged, setPurged] = React.useState<Purged | null>(null);

  if (!offered(purgeRetentionNow)) return null;

  const purge = async () => {
    try {
      setPurged((await perform(purgeRetentionNow)) as Purged);
    } catch (error) {
      // Another purge, this one's or the schedule's, holds the lock: nothing
      // was deleted by this press.
      if (isAppError(error) && error.key === "retention.purge_running") {
        throw new Error(words("purge-running"));
      }
      throw error;
    }
  };

  return (
    <SectionCard title={words("purge-now")}>
      <div className="flex flex-col gap-3">
        <p className="text-theme-sm text-foreground-muted leading-prose">
          {words("purge-now-help")}
        </p>
        <div>
          <Button type="button" variant="danger" size="sm" onClick={() => setAsking(true)}>
            {words("purge-now")}
          </Button>
        </div>
        <ConfirmDialog
          open={asking}
          onOpenChange={setAsking}
          tone="danger"
          title={words("purge-title")}
          description={words("purge-body", { count: counted })}
          confirmLabel={words("purge-confirm")}
          cancelLabel={tPages("cancel")}
          onConfirm={purge}
        />
        {purged && (
          <div className="flex flex-col gap-3" role="status">
            <p className="text-theme-sm text-foreground">
              {words("purged-at", { when: formatDateTime(purged.finishedAt, { locale }) })}
            </p>
            <StatRow
              items={[{ id: "deleted", label: words("purged-total"), value: purged.totalDeleted }]}
            />
            {purged.rows.length > 0 && (
              <TableScroll label={words("purged-tables")} pinFirstColumn>
                <Table>
                  <TableCaption visuallyHidden>{words("purged-tables")}</TableCaption>
                  <TableHeader>
                    <TableRow>
                      {["table", "job", "window", "deleted"].map((column) => (
                        <TableHead key={column}>{words(column)}</TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {purged.rows.map((row) => (
                      <TableRow key={row.key}>
                        <TableHead scope="row">
                          <Cell kind="code" value={row.model} />
                        </TableHead>
                        <TableCell>
                          <Cell kind="code" value={row.key} />
                        </TableCell>
                        <TableCell>{words("days", { count: row.windowDays })}</TableCell>
                        <TableCell>
                          <Cell kind="num" value={row.deleted} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableScroll>
            )}
          </div>
        )}
      </div>
    </SectionCard>
  );
}
