"use client";
import Link from "next/link";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { SkeletonText } from "@/components/ui/skeleton";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  getStorageStatus,
  listStorageLocations,
  listStorageMigrations,
  startStorageMigration,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Row } from "@/lib/api/shapes";
import { formatDateTime, formatNumber } from "@/lib/format";
import { CARD_LINK, SectionCard } from "@/lib/pages/block-card";
import { Chips } from "@/lib/pages/cells";
import { PageHeaderChips } from "@/lib/pages/own-heading";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { Locations } from "./Locations";
import { Refusal } from "./Refusal";
import { Roles } from "./Roles";
import {
  kindName,
  live,
  purposeChip,
  statusChip,
  unrecordedRows,
  type Migration,
  type Status,
} from "./storage";

function Unrecorded({ status }: { status: Status }) {
  const { reading } = usePage();
  const { words, locale } = reading;
  const count = unrecordedRows(status);
  if (count === 0) return null;
  const kinds = Object.entries(status.unrecorded)
    .filter(([, rows]) => rows > 0)
    .map(([kind, rows]) => `${kindName(kind, reading)} ${formatNumber(rows, { locale })}`)
    .join(" · ");
  return (
    <Alert
      variant="warning"
      title={words("unrecorded-title", { count })}
      message={`${words("unrecorded-body")} ${kinds}`}
    />
  );
}

type Move = Row<"listStorageMigrations", "items">;

/** The moves and counts, newest first, each leading to its page; the whole list has a page too. */
function Moves({ running }: { running: Migration | null }) {
  const { offered, reading, viewHref } = usePage();
  const { words, locale } = reading;
  const { record, error, refetch } = useRecord<Answer<"listStorageMigrations">>({
    operation: listStorageMigrations,
    query: () => ({ limit: "10" }),
  });
  const open = (id: string) => viewHref("migration", { id });
  return (
    <div className="flex flex-col gap-4">
      {running && (
        <Alert
          variant="info"
          title={words("moving-title")}
          message={`${words("route", { source: running.source, target: running.target })} · ${words("rows-moved", { moved: running.rowsMoved, total: running.rowsTotal })}`}
          link={{ href: open(running.id), text: words("open-migration") }}
        />
      )}
      <SectionCard
        title={words("moves")}
        flush
        actions={
          offered(startStorageMigration) && (
            <Button asChild size="sm" variant="ghost" className={CARD_LINK}>
              <Link href={viewHref("start")}>{words("start-migration")}</Link>
            </Button>
          )
        }
      >
        {!record ? (
          <div className="px-4 pb-4">
            {error ? (
              <Refusal error={error} onRetry={() => void refetch()} />
            ) : (
              <SkeletonText lines={4} />
            )}
          </div>
        ) : record.items.length === 0 ? (
          <p className="text-theme-sm text-foreground-muted px-4 pb-4">{words("no-migration")}</p>
        ) : (
          <>
            <TableScroll label={words("moves")} pinFirstColumn>
              <Table>
                <TableCaption visuallyHidden>{words("moves")}</TableCaption>
                <TableHeader>
                  <TableRow>
                    {["route", "status", "rows", "started"].map((column) => (
                      <TableHead key={column}>{words(`column.${column}`)}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {record.items.map((move: Move) => (
                    <TableRow key={move.id}>
                      <TableHead scope="row">
                        <span className="flex flex-col items-start gap-0.5">
                          <Link
                            href={open(move.id)}
                            className="text-foreground focus-visible:outline-ring font-medium hover:underline focus-visible:outline-2"
                          >
                            {words("route", { source: move.source, target: move.target })}
                          </Link>
                          <span className="text-theme-xs text-foreground-muted font-normal">
                            {purposeChip(move, reading).label}
                          </span>
                        </span>
                      </TableHead>
                      <TableCell>
                        <Chips chips={[statusChip(move, reading)]} />
                      </TableCell>
                      <TableCell>
                        {move.dryRun
                          ? words("rows-counted", { total: move.rowsTotal })
                          : words("rows-moved-short", {
                              moved: move.rowsMoved,
                              total: move.rowsTotal,
                            })}
                      </TableCell>
                      <TableCell>{formatDateTime(move.createdAt, { locale })}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableScroll>
            <div className="px-4 py-3">
              <Button asChild size="sm" variant="ghost" className={CARD_LINK}>
                <Link href={viewHref("migrations")}>{words("all-migrations")}</Link>
              </Button>
            </div>
          </>
        )}
      </SectionCard>
    </div>
  );
}

const TABS = ["locations", "roles", "moves"] as const;
type Tab = (typeof TABS)[number];

/**
 * Where files are stored: the active and private locations, the window's
 * fallback and mirror, every location with whether it answered and how many
 * stored objects name it, and the moves between two of them.
 */
export function Overview() {
  const { reading, viewHref } = usePage();
  const { words } = reading;
  const [tab, setTab] = React.useState<Tab>("locations");
  const status = useRecord<Status>({ operation: getStorageStatus });
  const configured = useRecord<Answer<"listStorageLocations">>({
    operation: listStorageLocations,
  });
  if (!status.record) {
    return status.error ? (
      <Refusal error={status.error} onRetry={() => void status.refetch()} />
    ) : (
      <SkeletonText lines={10} />
    );
  }
  const { migration } = status.record;
  const down = status.record.locations.filter(
    ({ configured: known, reachable }) => known && !reachable,
  ).length;
  const tabs: Record<Tab, React.ReactNode> = {
    locations: (
      <Locations
        status={status.record}
        configured={configured.record?.locations}
        configuredFailed={Boolean(configured.error)}
        onRoles={() => setTab("roles")}
      />
    ),
    roles: <Roles status={status.record} />,
    moves: <Moves running={migration && live(migration) ? migration : null} />,
  };
  return (
    <div className="flex flex-col gap-6">
      <PageHeaderChips>
        <Chips
          chips={[
            {
              label: words("active-chip", { name: status.record.activeLocation }),
              tone: "progress",
            },
            ...(down > 0
              ? [{ label: words("down-chip", { count: down }), tone: "danger" as const }]
              : []),
          ]}
        />
      </PageHeaderChips>
      <Unrecorded status={status.record} />
      {/* No other move can start until it ends, so it is said on every tab. */}
      {migration && live(migration) && tab !== "moves" && (
        <Alert
          variant="info"
          title={words("moving-title")}
          message={words("route", { source: migration.source, target: migration.target })}
          link={{
            href: viewHref("migration", { id: migration.id }),
            text: words("open-migration"),
          }}
        />
      )}
      <Tabs
        value={tab}
        onValueChange={(next) => setTab(TABS.find((one) => one === next) ?? "locations")}
        activationMode="manual"
      >
        <TabsList variant="page">
          {TABS.map((id) => (
            <TabsTrigger key={id} value={id}>
              {words(`tab-${id}`)}
            </TabsTrigger>
          ))}
        </TabsList>
        {TABS.map((id) => (
          <TabsContent key={id} value={id} className="pt-5">
            {tabs[id]}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
