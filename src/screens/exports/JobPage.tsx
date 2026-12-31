"use client";
import Link from "next/link";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/error-state";
import { FactList } from "@/components/ui/fact-list";
import { Progress } from "@/components/ui/progress";
import { SkeletonText } from "@/components/ui/skeleton";
import { isAppError, type AppError } from "@/lib/api/app-error";
import {
  downloadExportJob,
  getExportJob,
  cancelExportJob,
  listImporters,
} from "@/lib/api/generated/quarkino-operations";
import { usePoll } from "@/lib/api/react/usePoll";
import type { Answer } from "@/lib/api/shapes";
import { formatBytes, formatNumber } from "@/lib/format";
import { ReadFailure } from "@/lib/pages/blocks";
import { Cell, Chips } from "@/lib/pages/cells";
import { usePage } from "@/lib/pages/PageProvider";
import { namedColumns, namedFilters } from "@/lib/pages/named-filters";
import { fillPath } from "@/lib/pages/schema";
import type { ColumnKind } from "@/lib/pages/schema";
import type { CellValue } from "@/lib/pages/binding";
import { useTranslations } from "next-intl";

import { useExporters } from "./exporters";
import { declaredFilters } from "./new-export";
import { collectable, directionChip, nameOf, running, stateChip, stateOf } from "./jobs";

type Reply = Answer<"getExportJob">;

type Fact = [id: string, kind: ColumnKind, value: CellValue];

/** The right was gone, in the organisation it was asked from, when the job ran. */
const FORBIDDEN: ReadonlySet<string> = new Set([
  "transfer.export_forbidden",
  "transfer.import_forbidden",
]);

/**
 * One job, whatever has become of it. A job that is running is asked for again
 * until it is not; the one page then says what its status says: ready to
 * collect, failed, cancelled, or a file whose time is over.
 */
export function JobPage() {
  const { params, reading, offered, tools, perform, viewHref } = usePage();
  const tPages = useTranslations("pages");
  const { words, locale } = reading;
  const id = params.id ?? "";
  const path = fillPath(getExportJob.path, { id });
  const { data, error, status } = usePoll<Reply>("exports/job", path, id, {
    settled: (reply) => !reply.job || !running(reply.job),
  });
  const [downloading, setDownloading] = React.useState(false);
  const [refused, setRefused] = React.useState<AppError | null>(null);

  const job = data?.job;
  const exporters = useExporters(job !== undefined && job.direction !== "IMPORT");
  if (!job) {
    if (error && !data) return <ReadFailure error={error} onRetry={() => tools.refresh()} />;
    if (data) return <ErrorState kind="not-found" />;
    return <SkeletonText lines={8} />;
  }

  const state = stateOf(job);
  const name = nameOf(job);
  const exporter = exporters.find(({ key }) => key === job.definitionKey);
  const facts: Fact[] = [
    ["f-list", "code", job.definitionKey],
    ["f-format", "code", job.format],
    ["f-columns", "text", namedColumns(job.columnKeys, exporter?.columns ?? [])],
    ["f-filters", "text", namedFilters(job.filters, declaredFilters(exporter))],
    ["f-view", "text", job.savedView && (job.savedView.name ?? words("view-gone"))],
    ["f-personal", "bool", job.includesPersonal],
    ["f-id", "code", job.id],
    ["f-rows", "num", job.rowCount],
    [
      "f-size",
      "text",
      typeof job.sizeBytes === "number" ? formatBytes(job.sizeBytes, { locale }) : null,
    ],
    ["f-refused", "num", job.failedCount],
    // Null until an apply has ended, and on every export.
    ...(job.applyMode ? [["f-mode", "text", words(`mode-${job.applyMode}`)] satisfies Fact] : []),
    ["f-asked", "date", job.createdAt],
    ["f-started", "date", job.startedAt],
    ["f-finished", "date", job.finishedAt],
    ["f-kept", "date", state === "ready" ? job.expiresAt : null],
    ["f-removed", "date", job.filePurgedAt],
    ["f-error", "code", state === "failed" ? job.errorKey : null],
  ];
  const chip = directionChip(job, reading);
  // Asking again is refused again: only somebody who gives rights can help.
  const forbidden = state === "failed" && FORBIDDEN.has(job.errorKey ?? "");

  const download = async () => {
    setDownloading(true);
    setRefused(null);
    try {
      await perform(downloadExportJob, { params: { id } });
    } catch (error) {
      if (!isAppError(error)) throw error;
      // Not recorded, and asked about in a dialog of its own: nothing is left to say.
      if (!error.told) setRefused(error);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <Card>
        <CardHeader>
          <CardTitle>
            <span dir="auto">{name}</span>
          </CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <Chips
              chips={[
                stateChip(job, reading),
                ...(chip ? [chip] : []),
                ...(job.includesPersonal
                  ? [{ label: words("personal"), tone: "warning" as const }]
                  : []),
              ]}
            />
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {running(job) && (
            <Progress
              label={words("f-progress")}
              value={state === "running" ? (job.progress ?? 0) : undefined}
              max={100}
              tone="progress"
              readout={state === "running" ? "percent" : "none"}
              {...(typeof job.rowCount === "number"
                ? { description: formatNumber(job.rowCount, { locale }) }
                : {})}
            />
          )}
          <FactList
            items={facts.map(([factId, kind, value]) => ({
              id: factId,
              label: words(factId),
              value:
                value === null || value === undefined || value === "" ? undefined : (
                  <Cell kind={kind} value={value} />
                ),
              missingReason: tPages("not-set"),
            }))}
          />
          <div className="flex flex-wrap gap-2">
            {state === "ready" && collectable(job) && offered(downloadExportJob) && (
              <Button type="button" disabled={downloading} onClick={() => void download()}>
                {words("download")}
              </Button>
            )}
            {job.direction === "IMPORT" && job.definitionKey && offered(listImporters) && (
              <Button asChild variant="outline">
                <Link
                  href={`/data/imports/${encodeURIComponent(job.definitionKey)}/jobs/${encodeURIComponent(id)}`}
                >
                  {words("open-import")}
                </Link>
              </Button>
            )}
            {running(job) && job.direction !== "IMPORT" && offered(cancelExportJob) && (
              <Button
                type="button"
                variant="outline"
                onClick={() => tools.open("cancel", job, name)}
              >
                {words("cancel-job")}
              </Button>
            )}
            {(state === "failed" || state === "expired" || state === "cancelled") &&
              !forbidden &&
              job.direction !== "IMPORT" && (
                <Button asChild variant="outline">
                  <Link href={viewHref("new")}>
                    {words(state === "failed" ? "retry" : "again")}
                  </Link>
                </Button>
              )}
          </div>
        </CardContent>
      </Card>
      {refused && (
        <Alert variant="danger" title={words("dl-not-recorded")} message={refused.message} />
      )}
      {running(job) && (
        <Alert
          variant="info"
          title={words("building-title")}
          message={status === "gave-up" ? words("polling-gave-up") : words("building-body")}
        />
      )}
      {running(job) && (
        <Alert variant="warning" title={words("live-title")} message={words("live-note")} />
      )}
      {state === "ready" && (
        <Alert variant="info" title={words("ready")} message={words("ready-body")} />
      )}
      {state === "previewed" && (
        <Alert variant="info" title={words("previewed")} message={words("previewed-body")} />
      )}
      {state === "failed" && (
        <Alert
          variant={forbidden ? "warning" : "danger"}
          title={words(forbidden ? "forbidden-title" : "failed-title")}
          message={words(
            forbidden
              ? "forbidden-body"
              : job.errorKey === "transfer.failed_stalled"
                ? "stalled-body"
                : "failed-body",
          )}
        />
      )}
      {job.includesPersonal && (
        <p className="text-theme-sm text-foreground-muted">{words("recorded")}</p>
      )}
      {state === "cancelled" && (
        <Alert variant="info" title={words("cancelled-title")} message={words("cancelled-body")} />
      )}
      {state === "expired" && (
        <Alert variant="warning" title={words("expired-title")} message={words("expired-body")} />
      )}
    </div>
  );
}
