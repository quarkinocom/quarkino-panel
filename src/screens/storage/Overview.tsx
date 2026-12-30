"use client";
import Link from "next/link";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SkeletonText } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  getStorageStatus,
  listStorageLocations,
  startStorageMigration,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import { formatNumber } from "@/lib/format";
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

function Latest({ migration }: { migration: Migration | null }) {
  const { offered, reading, viewHref } = usePage();
  const { words } = reading;
  return (
    <Card>
      <CardHeader>
        <CardTitle>{words("latest")}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {migration ? (
          <>
            <p className="text-theme-sm text-foreground flex flex-wrap items-center gap-2">
              <span>{words("route", { source: migration.source, target: migration.target })}</span>
              <Chips chips={[statusChip(migration, reading), purposeChip(migration, reading)]} />
            </p>
            {!migration.dryRun && (
              <p className="text-theme-sm text-foreground-muted">
                {words("rows-moved", { moved: migration.rowsMoved, total: migration.rowsTotal })}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button asChild size="sm" variant="outline">
                <Link href={viewHref("migration", { id: migration.id })}>
                  {words("open-migration")}
                </Link>
              </Button>
              <Button asChild size="sm" variant="ghost">
                <Link href={viewHref("migrations")}>{words("all-migrations")}</Link>
              </Button>
            </div>
          </>
        ) : (
          <>
            <p className="text-theme-sm text-foreground-muted">{words("no-migration")}</p>
            {offered(startStorageMigration) && (
              <div>
                <Button asChild size="sm" variant="outline">
                  <Link href={viewHref("start")}>{words("start-migration")}</Link>
                </Button>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

const TABS = ["locations", "roles", "moves"] as const;
type Tab = (typeof TABS)[number];

/**
 * Where files are stored: the active and private locations, the window's
 * fallback and mirror, every location with whether it answered and how many
 * stored objects name it, and the latest migration between two of them.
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
    moves: <Latest migration={migration} />,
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
