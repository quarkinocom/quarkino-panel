"use client";
import { keepPreviousData, useQueryClient } from "@tanstack/react-query";
import { Clock, Download, RefreshCw } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ChartCanvas } from "@/components/ui/chart-canvas";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Heading } from "@/components/ui/heading-level";
import { Pagination } from "@/components/ui/pagination";
import { RecordActions } from "@/components/ui/record-actions";
import { SkeletonText } from "@/components/ui/skeleton";
import { StatRow } from "@/components/ui/stat-row";
import { StatusChip } from "@/components/ui/status-chip";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import { isAppError } from "@/lib/api/app-error";
import {
  createReportSchedule,
  exportReport,
  listReportSchedules,
  listReports,
  runReport,
} from "@/lib/api/generated/quarkino-operations";
import { pageCount } from "@/lib/api/list-query";
import { queryKeys } from "@/lib/api/query-keys";
import { useApi, useDetail } from "@/lib/api/react/hooks";
import { useKeyRoot } from "@/lib/api/react/useKeyRoot";
import type { Answer } from "@/lib/api/shapes";
import { formatDateTime, formatDayRange, formatNumber } from "@/lib/format";
import { ReadFailure } from "@/lib/pages/blocks";
import { PageHeaderActions, PageHeaderChips, usePageHeading } from "@/lib/pages/own-heading";
import { resourceOf, usePage, useRecord } from "@/lib/pages/PageProvider";
import { fillPath } from "@/lib/pages/schema";

import { Notes } from "./Notes";
import { Question } from "./Question";
import { Records } from "./Records";
import {
  addressOf,
  askOf,
  drawingsOf,
  figuresOf,
  GRANULARITIES,
  openedBy,
  queryOf,
  remarksOf,
  totalsOf,
  ROWS,
  type Ask,
  type Opened,
  type Report,
  type Result,
  type Run,
} from "./reports";
import { ReportTable } from "./ReportTable";
import { Waiting } from "./Waiting";

function Part({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="flex min-w-0 flex-col gap-3">
      <Heading className="text-foreground text-lg font-semibold">{title}</Heading>
      {children}
    </section>
  );
}

/** When the figures are from, and whether they still move. */
function Freshness({ result, ask }: { result: Result; ask: Ask }) {
  const { words, locale } = usePage().reading;
  const { cache, window, timeZone, granularity } = result;
  const group = GRANULARITIES.find((one) => one === granularity);
  return (
    <div className="flex flex-col gap-2">
      <div className="text-theme-sm text-foreground-muted flex flex-wrap items-center gap-2">
        <StatusChip tone={cache.cached ? "neutral" : "success"}>
          {words(cache.cached ? "held" : "just-computed")}
        </StatusChip>
        <span>{words("computed", { when: formatDateTime(cache.cachedAt, { locale }) })}</span>
        <span>{words(cache.periodClosed ? "closed" : "still-open")}</span>
      </div>
      <p className="text-theme-sm text-foreground-muted">
        <bdi>{formatDayRange(window.from, window.to, { locale })}</bdi>{" "}
        <span>{words("zone", { zone: timeZone })}</span>
      </p>
      {ask.granularity && group && group !== ask.granularity && (
        <Alert
          variant="info"
          title={words("group-by")}
          message={words("grouped-instead", { group: words(group) })}
        />
      )}
    </div>
  );
}

function Figures({ result }: { result: Result }) {
  const { reading } = usePage();
  const { words, locale } = reading;
  const figures = figuresOf(result, reading);
  const before = result.comparison?.window;
  if (figures.length === 0) return null;
  const said = (value: number, currency?: string) =>
    currency ? reading.money(value, currency) : formatNumber(value, { locale });
  return (
    <Part title={words("figures")}>
      <StatRow
        items={figures.map(({ id, label, value, currency, previous }) => ({
          id,
          label,
          value,
          currency,
          ...(previous && {
            delta: previous.delta,
            deltaLabel:
              previous.percent === null
                ? words("no-share")
                : words("share", { value: previous.percent }),
            caption: words("was", { value: said(previous.value, currency) }),
          }),
        }))}
      />
      {before?.from && before.to && (
        <p className="text-theme-sm text-foreground-muted">
          {words("against", { window: formatDayRange(before.from, before.to, { locale }) })}
        </p>
      )}
    </Part>
  );
}

/** What the window came to in each currency, a row for each and never a sum of them. */
function CurrencyTotals({ result }: { result: Result }) {
  const { reading } = usePage();
  const { words, locale } = reading;
  const totals = totalsOf(result, reading);
  if (!totals) return null;
  return (
    <Part title={words("totals")}>
      <Alert variant="info" title={words("totals-title")} message={words("totals-body")} />
      <Table aria-label={words("totals")}>
        <TableHeader>
          <TableRow>
            <TableHead>{words("col-currency")}</TableHead>
            {totals.columns.map(({ key, label }) => (
              <TableHead key={key}>{label}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {totals.rows.map(({ currency, values }) => (
            <TableRow key={currency}>
              <TableCell>
                <bdi dir="ltr">{currency}</bdi>
              </TableCell>
              {totals.columns.map(({ key, money }) => {
                const value = values[key];
                return (
                  <TableCell key={key}>
                    {value === undefined
                      ? ""
                      : money
                        ? reading.money(value, currency)
                        : formatNumber(value, { locale })}
                  </TableCell>
                );
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Part>
  );
}

function Charts({ result }: { result: Result }) {
  const { reading } = usePage();
  const { words } = reading;
  const drawings = drawingsOf(result, reading);
  if (drawings.length === 0) return null;
  return (
    <Part title={words("chart")}>
      <div className="flex flex-col gap-6">
        {drawings.map(({ id, axis, title, currency, categories, series, of }) => (
          <div key={id} className="flex flex-col gap-2">
            <p className="text-theme-sm text-foreground-muted">
              <bdi>{title}</bdi> {currency && <span>{words("charted-in", { currency })}</span>}
            </p>
            <ChartCanvas
              kind={axis === "time" ? "line" : "bar"}
              title={title}
              titleHidden
              unit={currency}
              categories={categories}
              series={series}
            />
            {of !== undefined && (
              <p className="text-theme-sm text-foreground-muted">
                {words("top-of", { shown: categories.length, total: of })}
              </p>
            )}
          </div>
        ))}
      </div>
    </Part>
  );
}

function Rows({
  report,
  result,
  ask,
  busy,
  onAsk,
  onOpen,
  onComputeAgain,
}: {
  report: Report;
  result: Result;
  ask: Ask;
  busy: boolean;
  onAsk: (ask: Ask) => void;
  onOpen: (opened: Opened) => void;
  onComputeAgain: () => void;
}) {
  const { words } = usePage().reading;
  // An answer from the background comes whole; the ordinary one a page at a time.
  const whole = result.total === undefined && result.rows.length > ROWS;
  const pages = pageCount(
    result.total ?? result.rowCount,
    whole ? ROWS : (result.pageSize ?? ROWS),
  );
  const page = Math.min(ask.page, pages);
  const rows = whole ? result.rows.slice((page - 1) * ROWS, page * ROWS) : result.rows;
  if (rows.length === 0) {
    return (
      <EmptyState
        title={words("rows-none")}
        description={words("rows-none-body")}
        action={
          <Button type="button" size="sm" variant="outline" onClick={onComputeAgain}>
            {words("again")}
          </Button>
        }
      />
    );
  }
  return (
    <Part title={words("table")}>
      {report.drillThrough && (
        <p className="text-theme-sm text-foreground-muted">{words("open-hint")}</p>
      )}
      <ReportTable
        label={result.label}
        columns={result.columns}
        rows={rows}
        calendar={result.calendar}
        wrap={(column, row, shown, cell) => {
          const opened = openedBy(report, column, row, shown);
          if (!opened) return cell;
          return (
            <button
              type="button"
              aria-haspopup="dialog"
              aria-label={words("open-figure", { column: opened.column, value: shown })}
              onClick={() => onOpen(opened)}
              className="focus-visible:outline-ring text-primary-strong rounded-mark underline focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              {cell}
            </button>
          );
        }}
      />
      {pages > 1 && (
        <Pagination
          page={page}
          pageCount={pages}
          busy={busy}
          onPageChange={(next) => onAsk({ ...ask, page: next })}
        />
      )}
    </Part>
  );
}

function Answered({ report, ask, onAsk }: { report: Report; ask: Ask; onAsk: (ask: Ask) => void }) {
  const { config, offered, reading, tools, viewHref } = usePage();
  const { words } = reading;
  const api = useApi();
  const root = useKeyRoot();
  const router = useRouter();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [busy, setBusy] = React.useState(false);
  const [opened, setOpened] = React.useState<Opened | null>(null);

  const path = fillPath(runReport.path, { key: report.key ?? "" });
  const query = queryOf(ask);
  const resource = resourceOf(config, runReport);
  const id = `${path}?${new URLSearchParams(query)}`;
  const { data, error, refetch, isPlaceholderData, dataUpdatedAt } = useDetail<Run>(
    resource,
    path,
    id,
    { placeholderData: keepPreviousData },
    query,
  );
  const rangeRefused = rangeRefusal(error);

  const computeAgain = async () => {
    setBusy(true);
    setOpened(null);
    try {
      const fresh = await api.request<Run>({
        method: runReport.method,
        path,
        query: { ...query, refresh: "hard" },
      });
      queryClient.setQueryData(queryKeys.detail(root, resource, id), fresh);
      if ("rows" in fresh) toast({ title: words("again-done"), variant: "success" });
    } catch (failure) {
      toast({
        title: words("again-failed"),
        description: isAppError(failure) ? failure.message : undefined,
        variant: "error",
      });
    } finally {
      setBusy(false);
    }
  };

  const drawn = (result: Result) => (
    <div className="flex flex-col gap-8" aria-busy={isPlaceholderData}>
      <Freshness result={result} ask={ask} />
      <Figures result={result} />
      <CurrencyTotals result={result} />
      <Charts result={result} />
      <Rows
        report={report}
        result={result}
        ask={ask}
        busy={isPlaceholderData}
        onAsk={onAsk}
        onOpen={setOpened}
        onComputeAgain={() => void computeAgain()}
      />
      {remarksOf(result).length > 0 && (
        <Part title={words("remarks")}>
          <ul className="text-theme-sm text-foreground-muted leading-prose flex flex-col gap-2">
            {remarksOf(result).map((one) => (
              <li key={one} dir="auto">
                {one}
              </li>
            ))}
          </ul>
        </Part>
      )}
      <Notes result={result} />
      {opened && (
        <Records
          report={report}
          ask={ask}
          at={result.cache.cachedAt}
          opened={opened}
          onClose={() => setOpened(null)}
          onComputeAgain={() => void computeAgain()}
        />
      )}
    </div>
  );

  const body = () => {
    if (!data) {
      // Said on the window itself, where it can be put right; asking again cannot.
      if (rangeRefused) return null;
      return error ? (
        <ReadFailure error={error} onRetry={() => void refetch()} />
      ) : (
        <SkeletonText lines={8} />
      );
    }
    if ("rows" in data) return drawn(data);
    if (!data.handle) return <ErrorState onRetry={() => void refetch()} />;
    return (
      <Waiting
        key={`${data.handle.id}-${dataUpdatedAt}`}
        handle={data.handle}
        onAskAgain={() => void computeAgain()}
        onRead={() => void refetch()}
      >
        {drawn}
      </Waiting>
    );
  };

  return (
    <>
      <Question
        key={addressOf({ ...ask, page: 1 }).toString()}
        report={report}
        ask={ask}
        onAsk={onAsk}
        refused={rangeRefused}
        refusedFilter={filterRefusal(error)}
      />
      {report.columns?.some(({ personal }) => personal) && (
        <PageHeaderChips>
          <StatusChip tone="warning">{words("has-personal")}</StatusChip>
        </PageHeaderChips>
      )}
      {/* The report's own acts, in its page's header beside its name. */}
      <PageHeaderActions>
        <Button
          type="button"
          size="sm"
          variant="outline"
          startIcon={<RefreshCw className="size-4" />}
          loading={busy}
          onClick={() => void computeAgain()}
        >
          {words("again")}
        </Button>
        {offered(createReportSchedule) && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            startIcon={<Clock className="size-4" />}
            onClick={() =>
              router.push(
                `${viewHref("schedForm")}?${new URLSearchParams({ report: report.key ?? "" })}`,
              )
            }
          >
            {words("send")}
          </Button>
        )}
        {offered(exportReport) && (
          <Button
            type="button"
            size="sm"
            startIcon={<Download className="size-4" />}
            onClick={() => tools.open("export", { report, ask }, report.label ?? report.key ?? "")}
          >
            {words("export")}
          </Button>
        )}
        {offered(listReportSchedules) && (
          <RecordActions
            record={report.label ?? report.key ?? ""}
            actions={[
              {
                id: "schedules",
                label: words("schedules-of-report"),
                icon: <Clock />,
                onSelect: () => router.push(viewHref("schedules")),
              },
            ]}
          />
        )}
      </PageHeaderActions>
      {body()}
    </>
  );
}

/** What the server says of a window whose start is after its end (a link can carry one). */
const rangeRefusal = (error: unknown): string | undefined =>
  isAppError(error) && error.status === 422
    ? (error.fields?.from ?? error.fields?.to ?? undefined)
    : undefined;

/** The filter the server would not take, which its refusal names by key. */
const filterRefusal = (error: unknown): { key: string; message: string } | undefined =>
  isAppError(error) && typeof error.details?.filter === "string"
    ? { key: error.details.filter, message: error.message }
    : undefined;

/** One report: what it is asked, when its figures are from, and the figures. */
export function ReportView() {
  const { params, reading, viewHref } = usePage();
  const { words } = reading;
  const router = useRouter();
  const address = useSearchParams();
  const { data, record, error, refetch } = useRecord<Report>({
    operation: listReports,
    params: () => ({}),
    pick: ({ reports }: Answer<"listReports">) => reports?.find(({ key }) => key === params.key),
  });
  const ask = askOf(new URLSearchParams(address.toString()));
  // The report's own name is the page's, once it is read.
  usePageHeading(record ? (record.label ?? record.key ?? "") : null);

  if (!record) {
    if (error) return <ReadFailure error={error} onRetry={() => void refetch()} />;
    if (!data) return <SkeletonText lines={8} />;
    return <ErrorState kind="not-found" message={words("unknown-report")} />;
  }

  const put = (next: Ask) => {
    const query = addressOf(next).toString();
    router.replace(query ? `${viewHref("report")}?${query}` : viewHref("report"), {
      scroll: false,
    });
  };

  return (
    <div className="flex flex-col gap-6">
      {record.description && (
        <p dir="auto" className="text-theme-sm text-foreground-muted leading-prose max-w-prose">
          {record.description}
        </p>
      )}
      <Answered report={record} ask={ask} onAsk={put} />
    </div>
  );
}
