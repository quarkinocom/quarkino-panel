"use client";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/error-state";
import { FactList } from "@/components/ui/fact-list";
import { Heading } from "@/components/ui/heading-level";
import { Progress } from "@/components/ui/progress";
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
import {
  cancelStorageMigration,
  clearStorageMigrationSource,
  getStorageMigration,
} from "@/lib/api/generated/quarkino-operations";
import { queryKeys } from "@/lib/api/query-keys";
import { usePoll } from "@/lib/api/react/usePoll";
import { useKeyRoot } from "@/lib/api/react/useKeyRoot";
import type { Answer } from "@/lib/api/shapes";
import { formatDateTime, formatNumber } from "@/lib/format";
import { Chips } from "@/lib/pages/cells";
import { usePage } from "@/lib/pages/PageProvider";
import { fillPath } from "@/lib/pages/schema";

import { Refusal } from "./Refusal";
import {
  bytesOf,
  clearable,
  kindName,
  live,
  purposeChip,
  statusChip,
  watching,
  type Migration,
} from "./storage";

type Reply = Answer<"getStorageMigration">;

/** The cache name of the poll, which a write answers into as well. */
const RESOURCE = "storage/migration";

function Counts({ migration }: { migration: Migration }) {
  const { reading } = usePage();
  const { words, locale } = reading;
  const kinds = Object.entries(migration.tables);
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <Heading className="text-foreground text-lg font-semibold">{words("per-kind")}</Heading>
      {kinds.length === 0 ? (
        <p className="text-theme-sm text-foreground-muted">{words("nothing-to-move")}</p>
      ) : (
        <TableScroll label={words("per-kind")} pinFirstColumn>
          <Table>
            <TableCaption visuallyHidden>{words("per-kind")}</TableCaption>
            <TableHeader>
              <TableRow>
                {["kind-of-file", "rows", "private-rows"].map((column) => (
                  <TableHead key={column}>{words(`column.${column}`)}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {kinds.map(([kind, { rows, private: hidden }]) => (
                <TableRow key={kind}>
                  <TableHead scope="row">{kindName(kind, reading)}</TableHead>
                  <TableCell>{formatNumber(rows, { locale })}</TableCell>
                  <TableCell>{formatNumber(hidden, { locale })}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableScroll>
      )}
    </section>
  );
}

/** The separate step that removes what a completed migration left at its source. */
function ClearSource({
  migration,
  onAnswer,
}: {
  migration: Migration;
  onAnswer: (migration: Migration) => void;
}) {
  const { offered, perform, reading } = usePage();
  const { words, locale } = reading;
  const tPages = useTranslations("pages");
  const [asking, setAsking] = React.useState(false);
  if (migration.dryRun || migration.status !== "COMPLETED") return null;

  if (migration.sourceDeletedAt) {
    return (
      <Alert
        variant="success"
        title={words("cleared-title", { name: migration.source })}
        message={words("cleared-body", {
          count: migration.sourceObjectsDeleted,
          when: formatDateTime(migration.sourceDeletedAt, { locale }),
        })}
      />
    );
  }
  if (migration.sourceDeleteRequestedAt) {
    return (
      <Alert
        variant="info"
        title={words("clearing-title", { name: migration.source })}
        message={words("clearing-body")}
      />
    );
  }
  if (!clearable(migration) || !offered(clearStorageMigrationSource)) return null;

  const clear = async () => {
    const answer = (await perform(clearStorageMigrationSource, {
      params: { id: migration.id },
    })) as Reply;
    onAnswer(answer.migration);
  };

  return (
    <section className="flex min-w-0 flex-col gap-3">
      <Heading className="text-foreground text-lg font-semibold">
        {words("clear-title", { name: migration.source })}
      </Heading>
      <p className="text-theme-sm text-foreground-muted leading-prose">
        {words("clear-help", { source: migration.source, target: migration.target })}
      </p>
      <div>
        <Button type="button" variant="danger" size="sm" onClick={() => setAsking(true)}>
          {words("clear")}
        </Button>
      </div>
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        tone="danger"
        title={words("clear-confirm-title", { name: migration.source })}
        description={words("clear-confirm-body", {
          source: migration.source,
          target: migration.target,
        })}
        typed={migration.source}
        confirmLabel={words("clear")}
        cancelLabel={tPages("cancel")}
        onConfirm={clear}
      />
    </section>
  );
}

function Outcome({ migration, gaveUp }: { migration: Migration; gaveUp: boolean }) {
  const { words } = usePage().reading;
  const { source, target } = migration;
  if (live(migration)) {
    return (
      <Alert
        variant="info"
        title={migration.cancelRequested ? words("stopping-title") : words("moving-title")}
        message={
          gaveUp
            ? words("gave-up")
            : migration.cancelRequested
              ? words("stopping-body")
              : words("moving-body")
        }
      />
    );
  }
  switch (migration.status) {
    case "COMPLETED":
      return (
        <Alert
          variant="success"
          title={migration.dryRun ? words("counted-title") : words("moved-title")}
          message={
            migration.dryRun
              ? words("counted-body", { source, target })
              : migration.activate
                ? words("moved-switched", { source, target })
                : words("moved-body", { source, target })
          }
        />
      );
    case "FAILED":
      return (
        <Alert
          variant="danger"
          title={words("failed-title")}
          message={migration.lastError ?? words("failed-body")}
        />
      );
    default:
      return (
        <Alert
          variant="warning"
          title={words("cancelled-title")}
          message={words("cancelled-body")}
        />
      );
  }
}

function Watch({ id, onAgain }: { id: string; onAgain: () => void }) {
  const { offered, perform, reading, viewHref } = usePage();
  const { words, locale } = reading;
  const tPages = useTranslations("pages");
  const queryClient = useQueryClient();
  const root = useKeyRoot();
  const [stopping, setStopping] = React.useState(false);
  const path = fillPath(getStorageMigration.path, { id });
  const { data, error, status } = usePoll<Reply>(RESOURCE, path, id, {
    settled: (reply) => !watching(reply.migration),
  });

  const migration = data?.migration;
  if (!migration) {
    if (error) return <Refusal error={error} onRetry={onAgain} />;
    return <SkeletonText lines={8} />;
  }

  /** A write answers the migration as it is now: shown at once, and asked about again. */
  const answered = (next: Migration) => {
    queryClient.setQueryData<Reply>(queryKeys.status(root, RESOURCE, id), { migration: next });
    onAgain();
  };

  const cancel = async () => {
    const answer = (await perform(cancelStorageMigration, { params: { id } })) as Reply;
    answered(answer.migration);
  };

  const moving = live(migration);
  const facts: [key: string, value: React.ReactNode][] = [
    ["f-source", <bdi key="source">{migration.source}</bdi>],
    ["f-target", <bdi key="target">{migration.target}</bdi>],
    ["f-rows-total", formatNumber(migration.rowsTotal, { locale })],
    ...(migration.dryRun
      ? []
      : ([
          ["f-rows-moved", formatNumber(migration.rowsMoved, { locale })],
          ["f-rows-skipped", formatNumber(migration.rowsSkipped, { locale })],
          ["f-rows-failed", formatNumber(migration.rowsFailed, { locale })],
          ["f-objects", formatNumber(migration.objectsCopied, { locale })],
          ["f-bytes", bytesOf(migration.bytesCopied, locale)],
        ] as [string, React.ReactNode][])),
    ["f-asked", formatDateTime(migration.createdAt, { locale })],
    ["f-started", migration.startedAt ? formatDateTime(migration.startedAt, { locale }) : null],
    ["f-finished", migration.finishedAt ? formatDateTime(migration.finishedAt, { locale }) : null],
    ["f-last-error", migration.lastError],
  ];

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>
            {words("route", { source: migration.source, target: migration.target })}
          </CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <Chips chips={[statusChip(migration, reading), purposeChip(migration, reading)]} />
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {moving && !migration.dryRun && (
            <Progress
              label={words("progress")}
              value={migration.status === "RUNNING" ? migration.rowsMoved : undefined}
              max={Math.max(migration.rowsTotal, 1)}
              tone="progress"
              readout={migration.status === "RUNNING" ? "ratio" : "none"}
            />
          )}
          <FactList
            items={facts.map(([key, value]) => ({
              id: key,
              label: words(key),
              value: value === null || value === "" ? undefined : value,
              missingReason: tPages("not-set"),
            }))}
          />
          <div className="flex flex-wrap gap-2">
            {moving && !migration.cancelRequested && offered(cancelStorageMigration) && (
              <Button type="button" variant="outline" onClick={() => setStopping(true)}>
                {words("cancel")}
              </Button>
            )}
            {migration.dryRun && migration.status === "COMPLETED" && (
              <Button asChild>
                <Link
                  href={`${viewHref("start")}?${new URLSearchParams({
                    source: migration.source,
                    target: migration.target,
                    count: "0",
                  })}`}
                >
                  {words("move-these")}
                </Link>
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
      <Outcome migration={migration} gaveUp={status === "gave-up"} />
      {migration.dryRun && <Counts migration={migration} />}
      <ClearSource migration={migration} onAnswer={answered} />
      <ConfirmDialog
        open={stopping}
        onOpenChange={setStopping}
        title={words("cancel-title")}
        description={words("cancel-body", { rows: migration.rowsMoved })}
        confirmLabel={words("cancel")}
        cancelLabel={words("keep-going")}
        onConfirm={cancel}
      />
    </div>
  );
}

/**
 * One migration, asked about again while it is queued or moving, and while its
 * source's copies are being removed. A write starts the asking again from its
 * own answer, so a cancel is seen to take and a removal to finish.
 */
export function MigrationPage() {
  const { params } = usePage();
  const [round, setRound] = React.useState(0);
  const id = params.id ?? "";
  if (!id) return <ErrorState kind="not-found" />;
  return <Watch key={round} id={id} onAgain={() => setRound((now) => now + 1)} />;
}
