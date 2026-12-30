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
import { isAppError } from "@/lib/api/app-error";
import {
  applyImportJob,
  cancelImportJob,
  downloadImportFailures,
  getExportJob,
  listImportJobRecords,
  previewImportJob,
} from "@/lib/api/generated/quarkino-operations";
import { useList } from "@/lib/api/react/hooks";
import { usePoll } from "@/lib/api/react/usePoll";
import type { Answer } from "@/lib/api/shapes";
import { formatMoney, formatNumber, formatTime } from "@/lib/format";
import type { Chip } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { Chips } from "@/lib/pages/cells";
import { PageHeaderChips, usePageHeading } from "@/lib/pages/own-heading";
import { usePage } from "@/lib/pages/PageProvider";
import { fillPath } from "@/lib/pages/schema";

import {
  countsOf,
  reasonOf,
  usePass,
  type ApplyRequest,
  type Job,
  type Mode,
  type Outcome,
  type StopRequest,
  type Summary,
} from "./imports";
import { PLACES, PlacesNotes } from "./UploadPage";

type Reply = Answer<"getExportJob">;

/** The import of accounts, where a changed phone has to be proved again. */
const CUSTOMERS = "people.customers";
const FORBIDDEN = "transfer.import_forbidden";
const CANCELLED = "transfer.import.cancelled";
const STALLED = "transfer.failed_stalled";
const NOT_PREVIEWABLE = "transfer.import.preview.not_previewable";
/** From so many rows on, a file is checked in the background: a request has two minutes. */
const MANY_ROWS = 2000;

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

/** Says a reason the core gives by its key, in the reader's language. */
function useReason() {
  const { words } = usePage().reading;
  const tScreen = useTranslations("screens.imports");
  return (problem: { key?: string; value?: string }) =>
    reasonOf(problem, words, (word) => tScreen.has(`words.${word}`));
}

interface ReasonRow {
  rowNumber?: number;
  column?: string;
  key?: string;
  value?: string;
}

/** Rows and why each came out as it did, with the full count of each reason where it is known. */
function Reasons({
  title,
  rows,
  totals,
}: {
  title: string;
  rows: readonly ReasonRow[];
  totals?: object;
}) {
  const { words, locale } = usePage().reading;
  const say = useReason();
  if (rows.length === 0) return null;
  const counted = Object.entries(totals ?? {}).filter(([, count]) => typeof count === "number");
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {counted.length > 0 && (
          <ul className="text-theme-sm text-foreground-muted flex flex-col gap-1">
            {counted.map(([key, count]) => (
              <li key={key} dir="auto">
                {words("reason-count", { reason: say({ key }), count: Number(count) })}
              </li>
            ))}
          </ul>
        )}
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{words("col-line")}</TableHead>
              <TableHead>{words("col-column")}</TableHead>
              <TableHead>{words("col-problem")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row, at) => (
              <TableRow key={`${row.rowNumber}-${at}`}>
                <TableCell>{formatNumber(row.rowNumber ?? 0, { locale })}</TableCell>
                <TableCell dir="auto">{row.column ?? ""}</TableCell>
                {/* The contract answers a message key, not a sentence. */}
                <TableCell dir="auto">{say(row)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

/** What the file would do, from the preview that was read. */
function PreviewBody({ preview, importer }: { preview: Summary; importer: string }) {
  const { reading } = usePage();
  const { words, locale } = reading;
  const counts = countsOf(preview);
  const samples = (preview.samples?.error ?? []).flatMap(({ rowNumber, errors }) =>
    (errors?.length ? errors : [{}]).map((problem) => ({ ...problem, rowNumber })),
  );
  const reasoned = (rows: NonNullable<Summary["samples"]>["skip"] = []) =>
    rows.flatMap(({ reason, rowNumber }) => (reason ? [{ ...reason, rowNumber }] : []));
  const skipped = reasoned(preview.samples?.skip);
  const kept = reasoned(preview.samples?.update);
  const effect = preview.effect;
  const extra = preview.extraColumns ?? [];
  const missing = preview.missingOptional ?? [];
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
      {importer === CUSTOMERS && counts.update > 0 && (
        <Alert variant="warning" title={words("phone-title")} message={words("phone-body")} />
      )}
      <Reasons title={words("t-errors")} rows={samples} />
      <Reasons title={words("t-kept-samples")} rows={kept} />
      <Reasons title={words("t-skips")} rows={skipped} />
      {skipped.length > 0 && (
        <p className="text-theme-sm text-foreground-muted">{words("skips-note")}</p>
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

/** Where the job has got to, in a word. */
function chipOf(
  job: Job,
  applying: boolean,
  stopping: boolean,
): [word: string, tone: Chip["tone"]] {
  switch (job.status) {
    case "RUNNING":
      if (stopping) return ["s-stop-asked", "warning"];
      return [applying ? "s-applying" : "s-previewing", "info"];
    case "PREVIEWED":
      return ["s-previewed", "info"];
    case "READY":
      return job.importResult?.cancelled ? ["s-stopped", "warning"] : ["applied", "success"];
    case "FAILED":
      return job.errorKey === CANCELLED ? ["s-stopped", "warning"] : ["s-failed", "danger"];
    default:
      return ["s-waiting", "neutral"];
  }
}

/** What an apply that ended well, or was stopped part of the way, did. */
function OutcomeBody({ job, outcome }: { job: Job; outcome: Outcome | null | undefined }) {
  const { offered, perform, reading } = usePage();
  const { words } = reading;
  const [busy, setBusy] = React.useState(false);
  const { created = 0, updated = 0, skipped = 0 } = outcome?.counts ?? {};
  const refused = outcome?.counts?.failed ?? job.failedCount ?? 0;
  const untried = (job.rowCount ?? 0) - created - updated - skipped - refused;
  const failures = async () => {
    setBusy(true);
    try {
      await perform(downloadImportFailures, { params: { id: job.id! } });
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      {outcome?.cancelled && (
        <Alert
          variant="warning"
          title={words("stopped-title", { count: created + updated })}
          message={words("stopped-body")}
        />
      )}
      {outcome && (
        <Counts
          items={[
            [words("c-created"), created],
            [words("c-updated"), updated],
            [
              words(Object.keys(outcome.skipCounts ?? {}).length ? "skipped" : "c-skipped"),
              skipped,
            ],
            [words("c-failed"), refused],
            ...(outcome.cancelled && untried > 0
              ? [[words("not-tried"), untried] as [string, number]]
              : []),
          ]}
        />
      )}
      {refused > 0 && (
        <Alert
          variant="warning"
          title={words("applied-title", { count: refused })}
          message={words("applied-body")}
          {...(offered(downloadImportFailures) && !busy
            ? { action: { label: words("apply-failures"), onSelect: () => void failures() } }
            : {})}
        />
      )}
      <Reasons title={words("t-kept")} rows={outcome?.kept ?? []} totals={outcome?.keptCounts} />
      <Reasons
        title={words("t-skipped")}
        rows={outcome?.skips ?? []}
        totals={outcome?.skipCounts}
      />
      <Records id={job.id!} />
    </>
  );
}

/**
 * One import job, whatever step it is at. It reads the job and draws what the
 * job says: a file waiting to be checked, a check to read and apply, a run that
 * goes on without this page, what an apply wrote, or why it did not.
 */
export function ImportPage() {
  const { config, params, reading, offered, tools, perform } = usePage();
  const { words, locale } = reading;
  const id = params.id ?? "";
  const path = fillPath(getExportJob.path, { id });
  const [pass, setPass] = usePass(id);
  const [round, setRound] = React.useState(0);
  const { data, error, status } = usePoll<Reply>("imports/job", path, id, {
    // A queued import waits for the operator: only a run is waited for.
    settled: (reply) => reply.job?.status !== "RUNNING",
    round,
  });
  const [mode, setMode] = React.useState<Mode>("all_or_nothing");
  const [busy, setBusy] = React.useState(false);
  const job = data?.job;
  usePageHeading(null, job?.fileName);

  const another = fillPath(config.views.upload!.path, {
    key: params.key ?? job?.definitionKey ?? "",
  });
  const readAgain = () => setRound((now) => now + 1);

  const check = async () => {
    setBusy(true);
    const small = job?.rowCount ? job.rowCount <= MANY_ROWS : pass.small === true;
    try {
      const answer = (await perform(previewImportJob, {
        params: { id },
        ...(!small && { query: { background: "true" } }),
      })) as { previewToken?: string; expiresAt?: string };
      setPass({ small, token: answer.previewToken, expiresAt: answer.expiresAt });
      readAgain();
    } catch (refusal) {
      if (!isAppError(refusal)) throw refusal;
      const gone = refusal.key === NOT_PREVIEWABLE;
      setPass({ small, ...(!gone && { refused: refusal.message }) });
      if (gone) {
        tools.open("notPreviewable", { again: another, message: refusal.message });
      }
      readAgain();
    } finally {
      setBusy(false);
    }
  };

  // A file sent a moment ago is checked without another press, and only once.
  const first = pass.check === true && job?.status === "QUEUED";
  const begun = React.useRef(false);
  const begin = React.useEffectEvent(() => void check());
  React.useEffect(() => {
    if (!first || begun.current) return;
    begun.current = true;
    begin();
  }, [first]);

  if (!job) {
    if (error && !data) return <ReadFailure error={error} onRetry={() => tools.refresh()} />;
    if (data) return <ErrorState kind="not-found" />;
    return <SkeletonText lines={8} />;
  }

  const name = job.fileName ?? id;
  const going = job.status === "RUNNING";
  const outcome = job.importResult;
  // A preview forgets the one before it, so a run that has one is an apply.
  const applying = going && Boolean(job.importPreview);
  const stopping = going && pass.stopping === true;
  const step = job.status === "READY" || applying ? 2 : 1;
  const [word, tone] = chipOf(job, applying, stopping);
  const keptRows = Object.values(outcome?.keptCounts ?? {}).reduce<number>(
    (sum, count) => sum + (typeof count === "number" ? count : 0),
    0,
  );

  const stop = () =>
    tools.open("stopPreview", {
      jobId: id,
      name,
      phase: applying ? (pass.mode ?? "apply") : "preview",
      asked: () => setPass({ ...pass, stopping: true }),
    } satisfies StopRequest);

  const apply = (previewToken: string) =>
    tools.open(
      "apply",
      {
        jobId: id,
        previewToken,
        mode,
        counts: countsOf(job.importPreview),
        started: (chosen) => {
          setPass({ mode: chosen });
          readAgain();
        },
      } satisfies ApplyRequest,
      name,
    );

  const checkButton = (label: string, quiet = false) =>
    offered(previewImportJob) && (
      <Button
        type="button"
        variant={quiet ? "outline" : undefined}
        disabled={busy}
        onClick={() => void check()}
      >
        {words(label)}
      </Button>
    );
  const uploadButton = (
    <Button asChild>
      <Link href={another}>{words("upload-again")}</Link>
    </Button>
  );

  return (
    <div className="flex flex-col gap-5">
      <PageHeaderChips>
        <Chips
          chips={[
            { label: words(word), tone },
            ...(job.status === "PREVIEWED" && pass.token && pass.expiresAt
              ? [
                  {
                    label: words("valid-until", { time: formatTime(pass.expiresAt, { locale }) }),
                    tone: "warning" as const,
                  },
                ]
              : []),
            ...(keptRows > 0
              ? [{ label: words("s-kept", { count: keptRows }), tone: "warning" as const }]
              : []),
          ]}
        />
      </PageHeaderChips>
      <Steps at={step} />
      <div>
        <Button asChild variant="outline" size="sm">
          <Link href={another}>{words("another-file")}</Link>
        </Button>
      </div>

      {going && (
        <>
          <Alert
            variant="info"
            title={words(stopping ? "stopping-title" : "leave-title")}
            message={
              stopping
                ? words("stopping-body")
                : applying
                  ? pass.mode === "all_or_nothing" && job.definitionKey === PLACES
                    ? words("leave-apply-all")
                    : words("leave-apply")
                  : words("leave-preview")
            }
          />
          <Progress
            label={words(applying ? "rows-done" : "rows-checked")}
            value={job.progress ?? 0}
            max={100}
            tone="progress"
            readout="percent"
          />
          <div className="flex flex-wrap gap-2">
            {offered(cancelImportJob) && !stopping && (
              <Button type="button" variant="outline" onClick={stop}>
                {words("stop")}
              </Button>
            )}
            {status === "gave-up" && (
              <Button type="button" variant="outline" onClick={readAgain}>
                {words("read-again")}
              </Button>
            )}
          </div>
        </>
      )}

      {pass.refused && !going && (
        <Alert variant="danger" title={words("check-refused")} message={pass.refused} />
      )}

      {job.status === "QUEUED" && (
        <>
          {job.errorKey === FORBIDDEN ? (
            <Alert
              variant="warning"
              title={words("forbidden-title")}
              message={words("forbidden-body")}
            />
          ) : pass.refused ? null : pass.stopping ? (
            <Alert
              variant="info"
              title={words("stopped-preview")}
              message={words("stopped-preview-body")}
            />
          ) : job.errorKey && job.errorKey !== CANCELLED ? (
            <Alert
              variant="warning"
              title={words("check-ended")}
              message={words("check-ended-body")}
            />
          ) : (
            <Alert
              variant="info"
              title={words("not-previewed")}
              message={words("not-previewed-body")}
            />
          )}
          <div>{checkButton("preview-now")}</div>
        </>
      )}

      {job.status === "PREVIEWED" && (
        <>
          {job.importPreview && (
            <PreviewBody preview={job.importPreview} importer={job.definitionKey ?? ""} />
          )}
          {job.importPreview && job.definitionKey === PLACES && <PlacesNotes />}
          {pass.token && offered(applyImportJob) ? (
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
                    <span className="text-foreground-muted block">
                      {words("all-or-nothing-sub")}
                    </span>
                  </RadioGroupItem>
                  <RadioGroupItem value="best_effort" appearance="card">
                    <span className="font-medium">{words("best-effort")}</span>
                    <span className="text-foreground-muted block">{words("best-effort-sub")}</span>
                  </RadioGroupItem>
                </RadioGroup>
                <div className="flex flex-wrap gap-2">
                  {checkButton("preview-again", true)}
                  <Button type="button" disabled={busy} onClick={() => apply(pass.token!)}>
                    {words("apply")}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <>
              <Alert
                variant="info"
                title={words(job.importPreview ? "approve-again" : "not-previewed")}
                message={words(job.importPreview ? "approve-again-body" : "not-previewed-body")}
              />
              <div>{checkButton(job.importPreview ? "preview-again" : "preview-now")}</div>
            </>
          )}
        </>
      )}

      {job.status === "FAILED" &&
        (outcome?.abortedWithoutWriting ? (
          <>
            <Alert
              variant="danger"
              title={words("aborted-title")}
              message={words("aborted-body")}
            />
            <Counts
              items={[
                [words("c-written"), 0],
                [words("c-failed"), outcome.counts?.failed ?? 0],
              ]}
            />
            <div>{checkButton("preview-again")}</div>
          </>
        ) : job.errorKey === CANCELLED ? (
          <>
            <Alert
              variant="info"
              title={words("cancelled-title")}
              message={words("cancelled-body")}
            />
            <div>{checkButton("preview-again")}</div>
          </>
        ) : job.errorKey === FORBIDDEN ? (
          <>
            <Alert
              variant="warning"
              title={words("forbidden-title")}
              message={words("forbidden-body")}
            />
            <div>{checkButton("preview-again", true)}</div>
          </>
        ) : job.errorKey === STALLED ? (
          <>
            {/* What it wrote before it stopped is not rolled back. */}
            <Alert
              variant="warning"
              title={words("stalled-title")}
              message={words("stalled-body")}
            />
            <div>{uploadButton}</div>
          </>
        ) : (
          <>
            <Alert variant="danger" title={words("failed-title")} message={words("failed-body")} />
            <div className="flex flex-wrap gap-2">
              {uploadButton}
              {checkButton("preview-again", true)}
            </div>
          </>
        ))}

      {job.status === "READY" && <OutcomeBody job={job} outcome={outcome} />}
    </div>
  );
}
