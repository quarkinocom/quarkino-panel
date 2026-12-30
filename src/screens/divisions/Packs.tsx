"use client";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";
import * as React from "react";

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
import { SkeletonText } from "@/components/ui/skeleton";
import {
  getDivisionPack,
  installDivisionPack,
  listDivisionPacks,
  listImporters,
  requestExport,
  uninstallDivisionPack,
} from "@/lib/api/generated/quarkino-operations";
import { useKeyRoot } from "@/lib/api/react/useKeyRoot";
import { usePoll } from "@/lib/api/react/usePoll";
import { SectionCard } from "@/lib/pages/block-card";
import { ReadFailure } from "@/lib/pages/blocks";
import { Chips } from "@/lib/pages/cells";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";
import { fillPath } from "@/lib/pages/schema";

import { config as imports } from "../imports/config";
import { PackSources } from "./PackSources";
import {
  isBusy,
  isInstalled,
  levelsOf,
  packs,
  statusChip,
  titleOf,
  unmet,
  versionOf,
  type Pack,
  type PackDetail,
} from "./packs";

/** The cache name of the poll. */
const RESOURCE = "division-pack-job";

function PackCard({
  pack: listed,
  all,
  onSettled,
}: {
  pack: Pack;
  all: readonly Pack[];
  onSettled: () => void;
}) {
  const { offered, reading, tools } = usePage();
  const { words } = reading;
  const missingReason = useTranslations("pages")("not-set");
  const busy = isBusy(listed);
  const { status } = usePoll<PackDetail>(
    RESOURCE,
    fillPath(getDivisionPack.path, { key: listed.key }),
    listed.key,
    { enabled: busy && offered(getDivisionPack), settled: (answer) => !isBusy(answer) },
  );
  const settled = React.useEffectEvent(onSettled);
  React.useEffect(() => {
    if (status === "settled") settled();
  }, [status]);

  const { install } = listed;
  const waiting = unmet(listed, all);
  const conflicts = install?.conflicts.length ?? 0;
  const facts: Fact[] = [
    {
      id: "status",
      label: words("status"),
      value: <Chips chips={[statusChip(listed, reading)]} />,
      missingReason,
    },
    // Beside a version that still stands too: an uninstall that failed says so here.
    ...(install?.error && !busy
      ? [{ id: "why", label: words("why"), value: install.error, missingReason }]
      : []),
    {
      id: "version",
      label: words("version"),
      value: <bdi>{versionOf(listed, reading)}</bdi>,
      missingReason,
    },
    { id: "levels", label: words("levels"), value: levelsOf(listed, reading), missingReason },
    {
      id: "places",
      label: words("pack-places"),
      value: words("place-count", { count: listed.rowCount }),
      missingReason,
    },
    ...(listed.requires.length > 0
      ? [
          {
            id: "requires",
            label: words("requires"),
            value: listed.requires
              .map((key) =>
                words(waiting.includes(key) ? "requires-unmet" : "requires-met", {
                  name: titleOf(key, all),
                }),
              )
              .join(" · "),
            missingReason,
          },
        ]
      : []),
    { id: "sources", label: words("sources"), value: <PackSources pack={listed} />, missingReason },
    {
      id: "licence",
      label: words("licence"),
      value: <bdi className="font-mono">{listed.license}</bdi>,
      missingReason,
    },
    ...(listed.attribution
      ? [
          {
            id: "attribution",
            label: words("attribution"),
            value: <bdi>{listed.attribution}</bdi>,
            missingReason,
          },
        ]
      : []),
  ];

  const act = (dialog: string, word: string, more?: { disabled?: boolean; danger?: boolean }) => (
    <Button
      type="button"
      size="sm"
      variant={more?.danger ? "danger" : "outline"}
      disabled={more?.disabled}
      aria-label={words("act-on", { act: words(word), name: listed.title })}
      onClick={() => tools.open(dialog, listed, listed.title)}
    >
      {words(word)}
    </Button>
  );
  const installs = offered(installDivisionPack) && !busy;
  return (
    <SectionCard title={listed.title} note={busy ? words("job-note") : undefined}>
      <div className="flex flex-col gap-4">
        <p className="text-theme-sm text-foreground-muted">{listed.description}</p>
        <FactList items={facts} layout="aligned" />
        {(status === "failed" || status === "gave-up") && (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-theme-sm text-foreground-muted">{words("job-lost")}</p>
            <Button type="button" size="sm" variant="outline" onClick={onSettled}>
              {words("check-again")}
            </Button>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {offered(getDivisionPack) && act("pack", "details")}
          {installs &&
            (isInstalled(listed)
              ? install?.updateAvailable && act("updatePack", "update")
              : act("installPack", install ? "install-again" : "install", {
                  disabled: waiting.length > 0,
                }))}
          {installs && conflicts > 0 && act("adoptPack", "see-conflicts")}
          {offered(uninstallDivisionPack) &&
            install &&
            !busy &&
            act("uninstallPack", "uninstall", { danger: true })}
        </div>
      </div>
    </SectionCard>
  );
}

/** For a country no pack is of: a file in, and the same file out. */
function OwnPlaces() {
  const { offered, reading, tools } = usePage();
  const { words } = reading;
  const lines = [
    offered(listImporters) && {
      id: "import",
      action: (
        <Button asChild size="sm" variant="outline">
          <Link
            href={imports.views.upload!.path.replace("[key]", "geo.divisions")}
            aria-label={words("own-import")}
          >
            {words("import")}
          </Link>
        </Button>
      ),
    },
    offered(requestExport) && {
      id: "export",
      action: (
        <Button
          type="button"
          size="sm"
          variant="outline"
          aria-label={words("own-export")}
          onClick={() => tools.open("export")}
        >
          {words("export")}
        </Button>
      ),
    },
  ].filter((line) => line !== false);
  if (lines.length === 0) return null;
  return (
    <SectionCard title={words("own-places")}>
      <ItemGroup separated>
        {lines.map(({ id, action }) => (
          <Item key={id}>
            <ItemContent>
              <ItemTitle>{words(`own-${id}`)}</ItemTitle>
              <ItemDescription>{words(`own-${id}-body`)}</ItemDescription>
            </ItemContent>
            <ItemActions>{action}</ItemActions>
          </Item>
        ))}
      </ItemGroup>
    </SectionCard>
  );
}

function PackCards() {
  const { config, reading } = usePage();
  const { record, error, refetch } = useRecord(packs);
  const queryClient = useQueryClient();
  const root = useKeyRoot();
  // The list says how the job went, and the tree holds other places than it did.
  const readAgain = () =>
    void queryClient.invalidateQueries({
      predicate: ({ queryKey: [backend, workspace, resource] }) =>
        backend === root.backend &&
        workspace === root.workspace &&
        String(resource).startsWith(`${config.id}/`),
    });
  if (!record)
    return error ? (
      <ReadFailure error={error} onRetry={() => void refetch()} />
    ) : (
      <SkeletonText lines={8} />
    );
  if (record.length === 0) return <EmptyState title={reading.words("no-packs")} action={null} />;
  return record.map((pack) => (
    <PackCard key={pack.key} pack={pack} all={record} onSettled={readAgain} />
  ));
}

/** The ready lists of places this version carries, and the operator's own. */
export function Packs() {
  const { offered, reading } = usePage();
  return (
    <div className="flex flex-col gap-4">
      <Note tone="info">{reading.words("packs-note")}</Note>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {offered(listDivisionPacks) && <PackCards />}
        <OwnPlaces />
      </div>
    </div>
  );
}
