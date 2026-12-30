"use client";
import Link from "next/link";
import * as React from "react";

import { Button } from "@/components/ui/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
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
import { useIsMobile } from "@/hooks/useMediaQuery";
import { getRetentionReport, listSettings } from "@/lib/api/generated/quarkino-operations";
import { CARD_LINK, SectionCard } from "@/lib/pages/block-card";
import { ReadFailure } from "@/lib/pages/blocks";
import { PageHeaderActions } from "@/lib/pages/own-heading";
import { Cell, Chips } from "@/lib/pages/cells";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { config as settings } from "../settings/config";
import { WINDOW_SETTING, type Report } from "./retention";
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

function Job({ row }: { row: Row }) {
  const { words } = usePage().reading;
  return row.job ? (
    <Cell kind="code" value={row.job} />
  ) : (
    <Chips chips={[{ label: words("no-job"), tone: "warning" }]} />
  );
}

function KeptFor({ row }: { row: Row }) {
  const { offered, reading } = usePage();
  const { words } = reading;
  const setting = WINDOW_SETTING[row.model];
  return (
    <span className="flex flex-wrap items-baseline gap-x-2">
      <span>
        {row.windowDays === null ? words("no-window") : words("days", { count: row.windowDays })}
      </span>
      {setting && offered(listSettings) && (
        <Link
          href={`${settings.views.keys!.path}?${new URLSearchParams({ q: setting })}`}
          aria-label={words("change-window-of", { table: row.model })}
          className="text-primary-strong focus-visible:outline-ring rounded-mark text-theme-xs underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {words("change-window")}
        </Link>
      )}
    </span>
  );
}

/** A phone has no room for five columns: each table is a card. */
function Cards({ rows }: { rows: readonly Row[] }) {
  const { words } = usePage().reading;
  return (
    <ItemGroup separated aria-label={words("tables")} className="px-4">
      {rows.map((row) => (
        <Item key={`${row.owner}/${row.model}`} className="flex-wrap">
          <ItemContent>
            <ItemTitle>
              <bdi>{row.model}</bdi>
            </ItemTitle>
            <ItemDescription>
              <bdi>{row.owner}</bdi>
            </ItemDescription>
            <ItemDescription className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <Job row={row} />
              <span>
                <KeptFor row={row} />
              </span>
            </ItemDescription>
          </ItemContent>
          <ItemActions className="text-theme-xs text-foreground-muted">
            <LastRun row={row} />
          </ItemActions>
        </Item>
      ))}
    </ItemGroup>
  );
}

/** Tables purged by age, the job that purges each, and its window. Read only. */
export function RetentionReport() {
  const { reading, tools } = usePage();
  const phone = useIsMobile();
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
    <div className="flex flex-col gap-4">
      <StatRow
        items={[
          { id: "tables", label: words("purgeable"), value: rows.length },
          { id: "no-job", label: words("no-job"), value: rows.filter((row) => !row.job).length },
          {
            id: "last-run",
            label: words("last-run"),
            value: null,
            figure: latest ? <RelativeTime value={latest} /> : words("never"),
          },
        ]}
      />
      {/* In the page's header, as the board has it: the windows are settings. */}
      <PageHeaderActions>
        <Button asChild size="sm" variant="outline">
          <Link href={settings.views.page!.path}>{words("change-windows")}</Link>
        </Button>
      </PageHeaderActions>
      <SectionCard
        title={words("tables")}
        flush
        actions={
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className={CARD_LINK}
            onClick={() => tools.refresh()}
          >
            {words("reload")}
          </Button>
        }
      >
        {rows.length === 0 ? (
          <p className="text-theme-sm text-foreground-muted px-4 pb-4">{words("no-rows")}</p>
        ) : phone ? (
          <Cards rows={rows} />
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
                      <Job row={row} />
                    </TableCell>
                    <TableCell>
                      <KeptFor row={row} />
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
      </SectionCard>
      <Uncovered entries={record.notCovered} />
    </div>
  );
}
