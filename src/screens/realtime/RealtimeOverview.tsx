"use client";
import Link from "next/link";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { FactList, type Fact } from "@/components/ui/fact-list";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { NumberValue } from "@/components/ui/number-value";
import { Progress } from "@/components/ui/progress";
import { RelativeTime } from "@/components/ui/relative-time";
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
import { useIsMobile } from "@/hooks/useMediaQuery";
import { getRealtimeOverview, listFeatures } from "@/lib/api/generated/quarkino-operations";
import { formatBytes, formatNumber } from "@/lib/format";
import type { Reading } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { Cell, Chips } from "@/lib/pages/cells";
import { SectionCard } from "@/lib/pages/block-card";
import { PageHeaderChips } from "@/lib/pages/own-heading";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { droppedIn, refusedIn, type Overview, type Process } from "./realtime";

/** Where a process runs, its id in the reader's digits: an id, so never grouped. */
const nameOf = (one: Process, { locale }: Reading) =>
  `${one.host} · pid ${formatNumber(one.pid, { locale, useGrouping: false })}`;

const roleChip = (one: Process, { words }: Reading) => ({
  label: words(`role-${one.role}`),
  tone: one.role === "api" ? ("info" as const) : ("neutral" as const),
});

/** A phone has no room for seven columns: each process is a card of what it holds. */
function ProcessCards({ processes }: { processes: readonly Process[] }) {
  const { reading } = usePage();
  const { words } = reading;
  return (
    <ItemGroup separated aria-label={words("processes")} className="px-4">
      {processes.map((one) => (
        <Item key={one.id} className="flex-wrap">
          <ItemContent>
            <ItemTitle>
              <bdi>{nameOf(one, reading)}</bdi>
            </ItemTitle>
            {one.current && <ItemDescription>{words("this-process")}</ItemDescription>}
            <ItemDescription className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <Chips chips={[roleChip(one, reading)]} />
              <span>{words("connections-count", { count: one.connections })}</span>
              <span>{words("topics-count", { count: one.topics })}</span>
            </ItemDescription>
          </ItemContent>
          <ItemActions>
            <RelativeTime value={one.reportedAt} absent={words("not-reported")} />
          </ItemActions>
        </Item>
      ))}
    </ItemGroup>
  );
}

function Processes({ processes }: { processes: readonly Process[] }) {
  const { reading } = usePage();
  const phone = useIsMobile();
  const { locale, words } = reading;
  const columns = ["process", "role", "connections", "topics", "queue", "refused", "reported"];
  if (processes.length === 0)
    return <p className="text-theme-sm text-foreground-muted px-4 pb-4">{words("no-processes")}</p>;
  if (phone) return <ProcessCards processes={processes} />;
  return (
    <TableScroll label={words("processes")} pinFirstColumn>
      <Table>
        <TableCaption visuallyHidden>{words("processes")}</TableCaption>
        <TableHeader>
          <TableRow>
            {columns.map((column) => (
              <TableHead key={column}>{words(column)}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {processes.map((one) => (
            <TableRow key={one.id}>
              <TableHead scope="row">
                <Cell
                  kind="title"
                  value={{
                    title: nameOf(one, reading),
                    subtitle: one.current ? words("this-process") : null,
                  }}
                />
              </TableHead>
              <TableCell>
                <Chips chips={[roleChip(one, reading)]} />
              </TableCell>
              <TableCell>
                <NumberValue value={one.connections} />
              </TableCell>
              <TableCell>
                <NumberValue value={one.topics} />
              </TableCell>
              <TableCell>
                {one.queue.events === 0
                  ? words("queue-empty")
                  : words("queue-held", {
                      events: one.queue.events,
                      size: formatBytes(one.queue.bytes, { locale }),
                      peak: formatBytes(one.queue.highWaterBytes, { locale }),
                    })}
              </TableCell>
              <TableCell>
                <NumberValue value={refusedIn(one.lastHour)} />
              </TableCell>
              <TableCell>
                <RelativeTime value={one.reportedAt} absent={words("not-reported")} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableScroll>
  );
}

function Kinds({ kinds }: { kinds: Overview["totals"]["byKind"] }) {
  const { words } = usePage().reading;
  if (kinds.length === 0) {
    return <p className="text-theme-sm text-foreground-muted">{words("no-kinds")}</p>;
  }
  const most = Math.max(...kinds.map((one) => one.subscriptions));
  return (
    <ul className="flex flex-col gap-4">
      {kinds.map(({ kind, subscriptions }) => (
        <li key={kind} className="flex flex-col gap-1.5">
          <div className="text-theme-sm flex items-baseline justify-between gap-3">
            <bdi dir="ltr" className="text-foreground font-mono">
              {kind}
            </bdi>
            <NumberValue value={subscriptions} className="text-foreground-muted" />
          </div>
          <Progress label={kind} labelHidden readout="none" value={subscriptions} max={most} />
        </li>
      ))}
    </ul>
  );
}

/** A count in the operator's digits; nothing when the server reported none. */
const count = (value: number | null | undefined) =>
  typeof value === "number" ? <NumberValue value={value} /> : undefined;

function Rules({ settings }: { settings: Overview["settings"] }) {
  const { words } = usePage().reading;
  const seconds = (count: number) => words("seconds", { count });
  const facts: Fact[] = [
    { id: "person", label: words("max-person"), value: count(settings.maxConnectionsPerUser) },
    { id: "process", label: words("max-process"), value: count(settings.maxConnectionsPerProcess) },
    { id: "topics", label: words("max-topics"), value: count(settings.maxTopicsPerConnection) },
    { id: "heartbeat", label: words("heartbeat"), value: seconds(settings.heartbeatSeconds) },
    {
      id: "life",
      label: words("max-life"),
      value: words("minutes", { count: settings.maxConnectionMinutes }),
    },
    { id: "recheck", label: words("recheck"), value: seconds(settings.recheckSeconds) },
  ].map((fact) => ({ ...fact, missingReason: words("not-reported") }));
  return <FactList items={facts} layout="aligned" />;
}

/** What each process holds and did in the last hour: counts only. */
export function RealtimeOverview() {
  const { offered, reading } = usePage();
  const { words } = reading;
  const { record, error, refetch } = useRecord<Overview>({ operation: getRealtimeOverview });
  if (!record) {
    return error ? (
      <ReadFailure error={error} onRetry={() => void refetch()} />
    ) : (
      <SkeletonText lines={10} />
    );
  }
  // Off is an answer and not a failure: nothing is held, so there is nothing to count.
  if (!record.enabled) {
    return (
      <>
        <PageHeaderChips>
          <StatusChip tone="neutral">{words("off")}</StatusChip>
        </PageHeaderChips>
        <EmptyState
          title={words("off-title")}
          description={words("off-body")}
          action={
            offered(listFeatures) && (
              <Button asChild size="sm">
                <Link href="/system/features">{words("off-action")}</Link>
              </Button>
            )
          }
        />
      </>
    );
  }
  const { totals, settings } = record;
  const hour = totals.lastHour;
  const last: Fact[] = [
    { id: "off", label: words("dropped-feature-off"), value: count(hour.droppedFeatureOff) },
    { id: "slow", label: words("dropped-slow-reader"), value: count(hour.droppedSlowReader) },
    { id: "store", label: words("dropped-store"), value: count(hour.droppedStoreUnreachable) },
    { id: "lag", label: words("lagging"), value: count(hour.laggingDisconnects) },
    { id: "person", label: words("refused-person"), value: count(hour.refusedPerPerson) },
    { id: "process", label: words("refused-process"), value: count(hour.refusedPerProcess) },
  ].map((fact) => ({ ...fact, missingReason: words("not-reported") }));

  return (
    <div className="flex flex-col gap-4">
      {/* Beside the page's title, as the board has them. */}
      <PageHeaderChips>
        <StatusChip tone="success">{words("enabled")}</StatusChip>
        {!record.complete && <StatusChip tone="warning">{words("incomplete")}</StatusChip>}
        <StatusChip tone="warning">{words("experimental")}</StatusChip>
      </PageHeaderChips>
      {!record.complete && (
        <Alert variant="warning" title={words("partial-title")} message={words("partial-body")} />
      )}
      <StatRow
        items={[
          { id: "connections", label: words("connections"), value: totals.connections },
          {
            id: "transport",
            label: words("transport"),
            value: totals.byTransport.sse,
            second: totals.byTransport.ws,
          },
          { id: "published", label: words("published"), value: hour.published },
          {
            id: "dropped",
            label: words("dropped"),
            value: droppedIn(hour),
            // Only when there is one: a warning over a zero is a false alarm.
            chip:
              hour.droppedSlowReader > 0
                ? {
                    label: words("slow-readers", { count: hour.droppedSlowReader }),
                    tone: "warning",
                  }
                : undefined,
          },
        ]}
      />
      <SectionCard title={words("processes")} note={words("processes-note")} flush>
        <Processes processes={record.processes} />
      </SectionCard>
      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard title={words("by-kind")}>
          <Kinds kinds={totals.byKind} />
        </SectionCard>
        <SectionCard title={words("last-hour")}>
          <FactList items={last} layout="aligned" />
        </SectionCard>
      </div>
      <SectionCard title={words("rules")} note={words("rules-note")}>
        <Rules settings={settings} />
      </SectionCard>
      <Note tone="info">
        {words("callout", {
          count: settings.maxConnectionsPerUser,
          seconds: settings.recheckSeconds,
        })}
      </Note>
    </div>
  );
}
