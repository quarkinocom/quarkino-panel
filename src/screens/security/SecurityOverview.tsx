"use client";
import { Shield } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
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
import { getIpBlockOverview } from "@/lib/api/generated/quarkino-operations";
import { emptyListQuery } from "@/lib/api/list-query";
import { useSession } from "@/lib/api/react/SessionProvider";
import type { ColumnBindings, RowSource } from "@/lib/pages/binding";
import { PageColumns, ReadFailure } from "@/lib/pages/blocks";
import { usePage, useRecord } from "@/lib/pages/PageProvider";
import { PageTable, useRows } from "@/lib/pages/PageTable";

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
  type Block,
  type Overview,
} from "./security";

const SOONEST = emptyListQuery(5);

function Part({
  title,
  more,
  children,
}: {
  title: string;
  /** Where the rest of it is. */
  more?: { href: string; label: string };
  children: React.ReactNode;
}) {
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Heading className="text-foreground text-lg font-semibold">{title}</Heading>
        {more && (
          <Button asChild size="sm" variant="outline">
            <Link href={more.href}>{more.label}</Link>
          </Button>
        )}
      </div>
      {children}
    </section>
  );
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
      <Part title={words("figures")}>
        <StatRow
          loading={!record}
          items={[
            { id: "active", label: words("active-now"), value: record?.active ?? null },
            {
              id: "today",
              label: words("today"),
              value: record?.createdToday ?? null,
              caption: words("average", { count: average }),
            },
            { id: "week", label: words("week"), value: record?.createdThisWeek ?? null },
            {
              id: "automatic",
              label: words("automatic"),
              value: record?.automaticThisWeek ?? null,
            },
            { id: "manual", label: words("manual"), value: record?.manualThisWeek ?? null },
          ]}
        />
      </Part>
    </>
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
    return <p className="text-theme-sm text-foreground-muted">{words("no-blocks")}</p>;
  }
  return (
    <ItemGroup separated>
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

function LatestFailed() {
  const { config, reading } = usePage();
  const { words } = reading;
  const [query, setQuery] = React.useState(() => emptyListQuery(5));
  const source = FAILED as RowSource<unknown>;
  const rows = useRows(source, query);
  const { attempts } = config.views;
  return (
    <PageTable
      source={source}
      columns={FAILED_COLUMNS}
      bindings={FAILED_CELLS as ColumnBindings<unknown>}
      rowActions={attemptActions(attempts?.kind === "list" ? attempts.rowActions : [])}
      label={words("latest")}
      rows={rows}
      query={query}
      onQueryChange={setQuery}
      empty={
        <EmptyState
          title={words("no-failed")}
          action={
            <Button type="button" size="sm" variant="outline" onClick={() => void rows.refetch()}>
              {words("refresh")}
            </Button>
          }
        />
      }
    />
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
    <div className="flex flex-col gap-8">
      <CountersDegraded />
      <Figures />
      <PageColumns
        main={
          <Part
            title={words("latest")}
            more={{ href: viewHref("attempts"), label: words("all-attempts") }}
          >
            <LatestFailed />
          </Part>
        }
        side={
          <Part
            title={words("ending")}
            more={{ href: viewHref("blocks"), label: words("all-blocks") }}
          >
            <EndingSoonest />
          </Part>
        }
      />
    </div>
  );
}
