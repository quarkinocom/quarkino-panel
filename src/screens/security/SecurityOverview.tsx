"use client";
import { Shield } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ChartCanvas } from "@/components/ui/chart-canvas";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Heading } from "@/components/ui/heading-level";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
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
import { getIpBlockOverview } from "@/lib/api/generated/quarkino-operations";
import { emptyListQuery } from "@/lib/api/list-query";
import { useSession } from "@/lib/api/react/SessionProvider";
import { formatDay } from "@/lib/format";
import type { RowSource } from "@/lib/pages/binding";
import { ActionMenu } from "@/lib/pages/actions";
import { CardLink, SectionCard } from "@/lib/pages/block-card";
import { ReadFailure } from "@/lib/pages/blocks";
import { Cell } from "@/lib/pages/cells";
import { usePage, useRecord } from "@/lib/pages/PageProvider";
import { useRows } from "@/lib/pages/PageTable";

import { CountersDegraded } from "./CountersDegraded";
import {
  attemptActions,
  ENDING,
  FAILED,
  FAILED_CELLS,
  FAILED_COLUMNS,
  isSurge,
  makerChip,
  targetOf,
  type Attempt,
  type Block,
  type Overview,
} from "./security";

const SOONEST = emptyListQuery(5);
const LATEST = emptyListQuery(5);

/** A heading over what follows, as the board puts it over the figures. */
function Heading2({ title }: { title: string }) {
  return <Heading className="text-foreground text-lg font-semibold">{title}</Heading>;
}

function Figures() {
  const { reading, viewHref } = usePage();
  const { words } = reading;
  const { record, error, refetch } = useRecord<Overview>({ operation: getIpBlockOverview });
  if (!record && error) return <ReadFailure error={error} onRetry={() => void refetch()} />;
  const average = Math.round((record?.weeklyDailyAverage ?? 0) * 10) / 10;
  return (
    <>
      {record && isSurge(record) && (
        <Alert
          variant="warning"
          title={words("surge-title")}
          message={words("surge-body", { today: record.createdToday, average })}
          link={{
            href: `${viewHref("attempts")}?${new URLSearchParams({ "f.success": "false" })}`,
            text: words("failed-attempts"),
          }}
        />
      )}
      <section className="flex min-w-0 flex-col gap-3">
        <Heading2 title={words("figures")} />
        <StatRow
          loading={!record}
          items={[
            { id: "active", label: words("active-now"), value: record?.active ?? null },
            {
              id: "today",
              label: words("today"),
              value: record?.createdToday ?? null,
              chip: {
                label: words("average", { count: average }),
                tone: record && isSurge(record) ? "warning" : "neutral",
              },
            },
            { id: "week", label: words("week"), value: record?.createdThisWeek ?? null },
            {
              id: "auto-manual",
              label: words("auto-manual"),
              // The contract may leave either out: a dash, not a zero.
              value: record?.automaticThisWeek ?? null,
              second: record?.manualThisWeek ?? null,
            },
          ]}
        />
      </section>
      <Daily days={record?.daily} />
    </>
  );
}

/** The week behind the figures, a bar a day, in the days of the instance's own clock. */
function Daily({ days }: { days: Overview["daily"] }) {
  const { locale, words } = usePage().reading;
  if (!days || days.length === 0) return null;
  return (
    <SectionCard title={words("daily")}>
      <ChartCanvas
        kind="bar"
        title={words("daily")}
        titleHidden
        categories={days.map(({ date }) => formatDay(date, { locale, style: "short" }))}
        series={[
          { name: words("automatic"), data: days.map(({ automatic }) => automatic) },
          { name: words("manual"), data: days.map(({ manual }) => manual), tone: "info" },
        ]}
      />
    </SectionCard>
  );
}

function EndingSoonest() {
  const { reading, viewHref } = usePage();
  const { words } = reading;
  const { result, error, refetch } = useRows(ENDING as RowSource<unknown>, SOONEST);
  if (!result) {
    return error ? (
      <ReadFailure error={error} onRetry={() => void refetch()} />
    ) : (
      <SkeletonText lines={4} />
    );
  }
  const blocks = result.items as Block[];
  if (blocks.length === 0) {
    return <p className="text-theme-sm text-foreground-muted px-4 pb-4">{words("no-blocks")}</p>;
  }
  return (
    <ItemGroup separated className="px-4">
      {blocks.map((block) => (
        <Item key={block.id} className="flex-wrap">
          <ItemMedia variant="icon">
            <Shield aria-hidden />
          </ItemMedia>
          <ItemContent>
            <ItemTitle>
              <Link
                href={viewHref("block", { id: block.id })}
                className="focus-visible:outline-ring rounded-mark hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                <bdi>{targetOf(block, reading)}</bdi>
              </Link>
            </ItemTitle>
            <ItemDescription>
              <bdi>{makerChip(block, reading).label}</bdi>
            </ItemDescription>
          </ItemContent>
          <ItemActions>
            <RelativeTime value={block.expiresAt} />
          </ItemActions>
        </Item>
      ))}
    </ItemGroup>
  );
}

/** The five latest, and the way to the rest: a glance, so no pager. */
function LatestFailed() {
  const { config, reading, t } = usePage();
  const tPages = useTranslations("pages");
  const phone = useIsMobile();
  const { words } = reading;
  const rows = useRows(FAILED as RowSource<unknown>, LATEST);
  const { attempts } = config.views;
  const actions = attemptActions(attempts?.kind === "list" ? attempts.rowActions : []);
  if (!rows.result) {
    return rows.error ? (
      <ReadFailure error={rows.error} onRetry={() => void rows.refetch()} />
    ) : (
      <SkeletonText lines={5} />
    );
  }
  const items = rows.result.items as Attempt[];
  if (items.length === 0) {
    return (
      <EmptyState
        title={words("no-failed")}
        action={
          <Button type="button" size="sm" variant="outline" onClick={() => void rows.refetch()}>
            {words("refresh")}
          </Button>
        }
      />
    );
  }
  const subjectOf = (row: Attempt) => ({
    record: row,
    name: FAILED.rowName(row, reading),
  });
  const cell = (row: Attempt, id: string) => (
    <Cell
      kind={FAILED_COLUMNS.find((column) => column.id === id)!.kind}
      value={FAILED_CELLS[id]!.value(row, reading)}
    />
  );
  if (phone) {
    return (
      <ItemGroup separated aria-label={words("latest")} className="px-4">
        {items.map((row) => (
          <Item key={FAILED.rowId(row)} className="flex-wrap">
            <ItemContent>
              <ItemTitle>{cell(row, "e")}</ItemTitle>
              <ItemDescription className="flex flex-wrap items-center gap-x-3 gap-y-1">
                {cell(row, "r")}
                {cell(row, "ip")}
                {cell(row, "at")}
              </ItemDescription>
            </ItemContent>
            <ItemActions>
              <ActionMenu actions={actions} subject={subjectOf(row)} />
            </ItemActions>
          </Item>
        ))}
      </ItemGroup>
    );
  }
  return (
    <TableScroll label={words("latest")}>
      <Table>
        <TableCaption visuallyHidden>{words("latest")}</TableCaption>
        <TableHeader>
          <TableRow>
            {FAILED_COLUMNS.map((column) => (
              <TableHead key={column.id}>{t(column.label)}</TableHead>
            ))}
            <TableHead>
              <span className="sr-only">{tPages("actions")}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((row) => (
            <TableRow key={FAILED.rowId(row)}>
              {FAILED_COLUMNS.map((column) => (
                <TableCell key={column.id}>{cell(row, column.id)}</TableCell>
              ))}
              <TableCell>
                <ActionMenu actions={actions} subject={subjectOf(row)} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableScroll>
  );
}

/** Who is trying to get in, and what is refused because of it. */
export function SecurityOverview() {
  const { reading, viewHref, offered } = usePage();
  const { session } = useSession();
  const { words } = reading;
  // Every read on this page asks for the same permission: one refusal, not four.
  if (session && !offered(getIpBlockOverview)) return <ErrorState kind="forbidden" />;
  return (
    <div className="flex flex-col gap-4">
      <CountersDegraded />
      <Figures />
      {/* As the board has it: the failed sign-ins, and what ends soonest at the
          end of the row, each a card with its title and its way to the rest.
          Where they stack, what ends soonest is on top: a visual move only, so
          the document keeps the failed sign-ins first. */}
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start">
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <SectionCard
            title={words("latest")}
            flush
            actions={<CardLink href={viewHref("attempts")}>{words("all-attempts")}</CardLink>}
          >
            <LatestFailed />
          </SectionCard>
        </div>
        <div className="flex min-w-0 flex-col gap-4 max-xl:order-first xl:w-80 xl:shrink-0">
          <SectionCard
            title={words("ending")}
            flush
            actions={<CardLink href={viewHref("blocks")}>{words("all-blocks")}</CardLink>}
          >
            <EndingSoonest />
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
