"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/error-state";
import { Progress } from "@/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { SkeletonText } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  downloadImportFailures,
  getExportJob,
  listImportJobRecords,
  previewImportJob,
} from "@/lib/api/generated/quarkino-operations";
import { useList } from "@/lib/api/react/hooks";
import { usePoll } from "@/lib/api/react/usePoll";
import type { Answer } from "@/lib/api/shapes";
import { formatMoney, formatNumber } from "@/lib/format";
import { ReadFailure } from "@/lib/pages/blocks";
import { usePage } from "@/lib/pages/PageProvider";
import { fillPath } from "@/lib/pages/schema";
import { running } from "@/screens/exports/jobs";

import { countsOf, type Applied, type ApplyRequest, type Mode, type Preview } from "./imports";

type Reply = Answer<"getExportJob">;

/** The three steps, with the one the job is at. */
function Steps({ at }: { at: 0 | 1 | 2 }) {
  const { reading } = usePage();
  const { words } = reading;
  return (
    <ol className="flex flex-wrap gap-4" aria-label={words("steps")}>
      {(["step-upload", "step-preview", "step-apply"] as const).map((step, index) => (
        <li
          key={step}
          aria-current={index === at ? "step" : undefined}
          className={index === at ? "text-foreground font-semibold" : "text-foreground-muted"}
        >
          {index + 1}. {words(step)}
        </li>
      ))}
    </ol>
  );
}

function Counts({ items }: { items: readonly [label: string, value: number][] }) {
  const { reading } = usePage();
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {items.map(([label, value]) => (
        <Card key={label}>
          <CardHeader>
            <CardTitle className="text-foreground-muted font-medium">{label}</CardTitle>
          </CardHeader>
          <CardContent>
            <span className="text-title-sm text-foreground font-semibold">
              {formatNumber(value, { locale: reading.locale })}
            </span>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

/** What the file would do, from the preview that was read. */
function PreviewBody({ preview }: { preview: Preview }) {
  const { reading } = usePage();
  const tScreen = useTranslations("screens.imports");
  /** A problem the backend can answer has words; any other is said as the key it came as. */
  const problemText = (problem: { key?: string; value?: string }) => {
    const key = problem.key ?? "";
    const id = key.replace(/^transfer\.import\./, "e-").replace(/\./g, "-");
    return key && tScreen.has(`words.${id}`)
      ? reading.words(id, { value: problem.value ?? "" })
      : key;
  };
  const { words, locale } = reading;
  const counts = countsOf(preview);
  const samples = preview.summary?.samples?.error ?? [];
  const effect = preview.summary?.effect;
  const extra = preview.summary?.extraColumns ?? [];
  const missing = preview.summary?.missingOptional ?? [];
  return (
    <>
      <Counts
        items={[
          [words("c-created"), counts.create],
          [words("c-updated"), counts.update],
          [words("c-skipped"), counts.skip],
          [words("c-errors"), counts.error],
        ]}
      />
      {counts.error > 0 && (
        <Alert
          variant="danger"
          title={words("errors-title", { count: counts.error })}
          message={words("errors-body")}
        />
      )}
      {samples.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>{words("t-errors")}</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{words("col-line")}</TableHead>
                  <TableHead>{words("col-column")}</TableHead>
                  <TableHead>{words("col-problem")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {samples.flatMap((sample) =>
                  (sample.errors?.length ? sample.errors : [{}]).map((problem, at) => (
                    <TableRow key={`${sample.rowNumber}-${at}`}>
                      <TableCell>{formatNumber(sample.rowNumber ?? 0, { locale })}</TableCell>
                      <TableCell dir="auto">{problem.column ?? ""}</TableCell>
                      {/* The contract answers a message key, not a sentence. */}
                      <TableCell dir="auto">{problemText(problem)}</TableCell>
                    </TableRow>
                  )),
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
      {effect && effect.rows.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>{words("t-effect")}</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{words("col-line")}</TableHead>
                  <TableHead>{words("col-before")}</TableHead>
                  <TableHead>{words("col-after")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {effect.rows.map((row) => {
                  // The row stores an amount; the currency is the one it was charged in.
                  const currency =
                    row.charged[0]?.after.currency ?? row.charged[0]?.before.currency;
                  const money = (minor: number) =>
                    formatMoney(minor, currency, locale, { minor: currency !== undefined });
                  return (
                    <TableRow key={row.rowNumber}>
                      <TableCell>{formatNumber(row.rowNumber, { locale })}</TableCell>
                      <TableCell>
                        {row.storedBeforeMinor === null ? "" : money(row.storedBeforeMinor)}
                      </TableCell>
                      <TableCell>{money(row.storedAfterMinor)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
      {(extra.length > 0 || missing.length > 0) && (
        <Card>
          <CardHeader>
            <CardTitle>{words("t-columns")}</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-2">
              {extra.map((name) => (
                <li key={`e-${name}`}>
                  <span dir="auto" className="font-medium">
                    {name}
                  </span>{" "}
                  <span className="text-foreground-muted">
                    {words("extra")} · {words("extra-sub")}
                  </span>
                </li>
              ))}
              {missing.map((name) => (
                <li key={`m-${name}`}>
                  <span dir="auto" className="font-medium">
                    {name}
                  </span>{" "}
                  <span className="text-foreground-muted">
                    {words("optional")} · {words("missing-sub")}
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </>
  );
}

/** The ledger of what an applied job wrote, a page at a time. */
function Records({ id }: { id: string }) {
  const { reading } = usePage();
  const { words, locale } = reading;
  const [page, setPage] = React.useState(1);
  const path = fillPath(listImportJobRecords.path, { id });
  const rows = useList<{
    rowNumber?: number;
    targetType?: string;
    targetId?: string;
    action?: string;
  }>(`imports/records#${path}`, path, listImportJobRecords.list, { page, pageSize: 20 });
  return (
    <Card>
      <CardHeader>
        <CardTitle>{words("records")}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <p className="text-foreground-muted">{words("records-note")}</p>
        {rows.error ? (
          <ReadFailure error={rows.error} onRetry={() => void rows.refetch()} />
        ) : !rows.data ? (
          <SkeletonText lines={4} />
        ) : rows.data.items.length === 0 ? (
          <p>{words("none-written")}</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{words("col-line")}</TableHead>
                <TableHead>{words("col-type")}</TableHead>
                <TableHead>{words("col-id")}</TableHead>
                <TableHead>{words("col-action")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.data.items.map((row, at) => (
                <TableRow key={`${row.rowNumber}-${at}`}>
                  <TableCell>{formatNumber(row.rowNumber ?? 0, { locale })}</TableCell>
                  <TableCell dir="ltr">{row.targetType}</TableCell>
                  <TableCell dir="ltr">{row.targetId}</TableCell>
                  <TableCell>{words(row.action === "CREATE" ? "a-create" : "a-update")}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        <div className="flex gap-2">
          {page > 1 && (
            <Button type="button" variant="outline" onClick={() => setPage(page - 1)}>
              {words("previous")}
            </Button>
          )}
          {rows.data?.hasMore && (
            <Button type="button" variant="outline" onClick={() => setPage(page + 1)}>
              {words("more")}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

/**
 * One import job, whatever step it is at. It reads the job and draws what the
 * job's status says: a file waiting to be checked, a check to read and apply,
 * an applied job and what it wrote, or a job that was refused as a whole.
 */
export function ImportPage() {
  const { config, params, reading, offered, tools, perform } = usePage();
  const { words } = reading;
  const id = params.id ?? "";
  const path = fillPath(getExportJob.path, { id });
  const { data, error } = usePoll<Reply>("imports/job", path, id, {
    settled: (reply) => !reply.job || !running(reply.job),
  });
  const [preview, setPreview] = React.useState<Preview | null>(null);
  const [applied, setApplied] = React.useState<Applied | null>(null);
  const [mode, setMode] = React.useState<Mode>("all_or_nothing");
  const [busy, setBusy] = React.useState(false);

  const job = data?.job;
  if (!job) {
    if (error && !data) return <ReadFailure error={error} onRetry={() => tools.refresh()} />;
    if (data) return <ErrorState kind="not-found" />;
    return <SkeletonText lines={8} />;
  }
  const counts = countsOf(preview);

  const check = async () => {
    setBusy(true);
    try {
      setPreview((await perform(previewImportJob, { params: { id } })) as Preview);
      setApplied(null);
    } finally {
      setBusy(false);
    }
  };

  const failures = async () => {
    setBusy(true);
    try {
      await perform(downloadImportFailures, { params: { id } });
    } finally {
      setBusy(false);
    }
  };

  const apply = () => {
    if (!preview?.previewToken) return;
    const request: ApplyRequest = {
      jobId: id,
      previewToken: preview.previewToken,
      mode,
      counts,
      done: (answer) => {
        setApplied(answer);
        setPreview(null);
        tools.refresh();
      },
    };
    tools.open("apply", request, job.fileName ?? id);
  };

  const done = job.status === "READY";
  const another = fillPath(config.views.upload!.path, {
    key: params.key ?? job.definitionKey ?? "",
  });
  const step = done ? 2 : job.status === "PREVIEWED" ? 1 : 0;
  const refused = applied?.counts?.failed ?? job.failedCount ?? 0;

  return (
    <div className="flex flex-col gap-5">
      <Steps at={step as 0 | 1 | 2} />
      <div>
        <Button asChild variant="outline" size="sm">
          <Link href={another}>{words("another-file")}</Link>
        </Button>
      </div>
      {running(job) && (
        <>
          <Progress
            label={words("running-title")}
            value={job.status === "RUNNING" ? (job.progress ?? 0) : undefined}
            max={100}
            tone="progress"
            readout={job.status === "RUNNING" ? "percent" : "none"}
          />
          <Alert variant="info" title={words("running-title")} message={words("running-body")} />
        </>
      )}
      {job.status === "FAILED" && (
        <>
          <Alert
            variant="danger"
            title={applied?.abortedWithoutWriting ? words("aborted-title") : words("failed-title")}
            message={words("aborted-body")}
          />
          {offered(previewImportJob) && (
            <div>
              <Button type="button" disabled={busy} onClick={() => void check()}>
                {words("preview-again")}
              </Button>
            </div>
          )}
        </>
      )}
      {job.status === "PREVIEWED" && !preview && (
        <>
          <Alert
            variant="info"
            title={words("not-previewed")}
            message={words("not-previewed-body")}
          />
          {offered(previewImportJob) && (
            <div>
              <Button type="button" disabled={busy} onClick={() => void check()}>
                {words("preview-now")}
              </Button>
            </div>
          )}
        </>
      )}
      {job.status === "PREVIEWED" && preview && (
        <>
          <PreviewBody preview={preview} />
          <Card>
            <CardHeader>
              <CardTitle>{words("mode")}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <RadioGroup
                aria-label={words("mode")}
                orientation="vertical"
                value={mode}
                onValueChange={(value) => setMode(value as Mode)}
              >
                <RadioGroupItem value="all_or_nothing" appearance="card">
                  <span className="font-medium">{words("all-or-nothing")}</span>
                  <span className="text-foreground-muted block">{words("all-or-nothing-sub")}</span>
                </RadioGroupItem>
                <RadioGroupItem value="best_effort" appearance="card">
                  <span className="font-medium">{words("best-effort")}</span>
                  <span className="text-foreground-muted block">{words("best-effort-sub")}</span>
                </RadioGroupItem>
              </RadioGroup>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => void check()}
                >
                  {words("preview-again")}
                </Button>
                {preview.previewToken && (
                  <Button type="button" onClick={apply}>
                    {words("apply")}
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        </>
      )}
      {done && (
        <>
          <Counts
            items={[
              [words("c-created"), applied?.counts?.created ?? 0],
              [words("c-updated"), applied?.counts?.updated ?? 0],
              [words("c-skipped"), applied?.counts?.skipped ?? 0],
              [words("c-failed"), refused],
            ]}
          />
          {refused > 0 && (
            <Alert
              variant="warning"
              title={words("applied-title", { count: refused })}
              message={words("applied-body")}
              {...(offered(downloadImportFailures)
                ? { action: { label: words("apply-failures"), onSelect: () => void failures() } }
                : {})}
            />
          )}
          <Records id={id} />
        </>
      )}
    </div>
  );
}
