import {
  getReportSchedule,
  listReports,
  listReportScheduleRuns,
  listReportSchedules,
  listUsers,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Row } from "@/lib/api/shapes";
import { formatDateTime, toLocaleDigits } from "@/lib/format";
import type {
  Chip,
  FieldBindings,
  FormBinding,
  ListBinding,
  Reading,
  RecordBinding,
  RecordSource,
  TableBlockBinding,
} from "@/lib/pages/binding";
import { namedFilters } from "@/lib/pages/named-filters";

import { OfAnother } from "./OfAnother";
import { Recipients } from "./Recipients";
import {
  clockOf,
  DEFAULT,
  filtersOf,
  GRANULARITIES,
  metricsOf,
  repeats,
  scheduleBody,
  scheduleValues,
  type Report,
  type Schedule,
} from "./reports";

type User = Row<"listUsers", "users">;
type ScheduleRun = Row<"listReportScheduleRuns", "runs">;

/** Only an administrator can run a report, so nobody else is offered. */
const ADMINISTRATORS = { ...listUsers, path: `${listUsers.path}?role=ADMIN` };

const reportsOf = ({ reports }: Answer<"listReports">) => reports ?? [];

/** Each figure each report can watch. */
type Watched = Pick<Report, "key" | "label"> & ReturnType<typeof metricsOf>[number];
const watched = (answer: Answer<"listReports">): Watched[] =>
  reportsOf(answer).flatMap((report) =>
    metricsOf(report).map((one) => ({ key: report.key, label: report.label, ...one })),
  );

export const FIELDS: FieldBindings = {
  name: { name: "name", rules: { maxLength: 120 }, errors: ["report_schedule.duplicate"] },
  reportKey: {
    name: "reportKey",
    choices: {
      operation: listReports,
      params: () => ({}),
      pick: reportsOf,
      choice: (report: Report) =>
        report.key ? { value: report.key, label: report.label ?? report.key ?? "" } : null,
    },
    errors: ["report.unknown_report"],
  },
  format: { name: "format", values: { csv: "CSV", xlsx: "XLSX" } },
  rangeDays: { name: "rangeDays", rules: { min: 1, max: 3650 } },
  granularity: {
    name: "granularity",
    options: ({ words }) => [
      { value: DEFAULT, label: words("report-default") },
      ...GRANULARITIES.map((one) => ({ value: one, label: words(one) })),
    ],
    errors: ["report_schedule.unsupported_granularity"],
  },
  calendar: {
    name: "calendar",
    options: ({ words }) => [
      { value: DEFAULT, label: words("shop-calendar") },
      { value: "persian", label: words("persian") },
      { value: "gregory", label: words("gregory") },
    ],
  },
  filters: {
    name: "filters",
    errors: ["report.unknown_filter", "report.filter_invalid", "report.filter_required"],
  },
  cadence: {
    name: "cadence",
    values: { daily: "DAILY", weekly: "WEEKLY", monthly: "MONTHLY" },
  },
  dayOfWeek: {
    name: "dayOfWeek",
    options: ({ words }) =>
      [6, 0, 1, 2, 3, 4, 5].map((day) => ({
        value: String(day),
        label: words(`weekday-${day}`),
      })),
  },
  dayOfMonth: { name: "dayOfMonth", rules: { min: 1, max: 28 } },
  sendAt: { name: "sendAt", rules: { pattern: "^([01]?\\d|2[0-3]):[0-5]\\d$" } },
  recipientIds: {
    name: "recipientIds",
    choices: {
      operation: ADMINISTRATORS,
      params: () => ({}),
      choice: ({ id, email, firstName, lastName }: User) => {
        const name = [firstName, lastName].filter(Boolean).join(" ");
        return { value: id, label: [name, email].filter(Boolean).join(" · ") || id };
      },
    },
    errors: ["report_schedule.no_recipients", "report_schedule.recipient_not_permitted"],
    // The refusal names all of them at once, and each is marked where it is chosen.
    refusedOptions: {
      words: "not-allowed",
      of: ({ details, key }) =>
        key === "report_schedule.recipient_not_permitted" && Array.isArray(details?.recipients)
          ? (details.recipients as { userId?: string }[]).flatMap(({ userId }) => userId ?? [])
          : [],
    },
  },
  anomaly: { name: "anomaly", errors: ["report_schedule.anomaly_rule_invalid"] },
  metric: {
    name: "metric",
    choices: {
      operation: listReports,
      params: () => ({}),
      // One figure may be in two reports, so a choice says whose it is.
      pick: watched,
      choice: ({ key, label, metric, named }: Watched) => ({
        value: `${key}|${metric}`,
        label: `${label ?? key} · ${named}`,
      }),
    },
    errors: ["report_schedule.anomaly_not_supported", "report_schedule.anomaly_unknown_metric"],
  },
  comparison: {
    name: "comparison",
    values: { "previous-period": "previous_period", "previous-year": "previous_year" },
    errors: ["report_schedule.anomaly_unknown_comparison"],
  },
  below: {
    name: "belowPercent",
    rules: { min: 0, max: 100 },
    errors: ["report_schedule.anomaly_band_empty", "report_schedule.anomaly_band_invalid"],
  },
  above: { name: "abovePercent", rules: { min: 0, max: 10000 } },
};

export const THIS_SCHEDULE: RecordSource<Schedule> = {
  operation: getReportSchedule,
  pick: ({ schedule }: Answer<"getReportSchedule">) => schedule,
};

/** The schedule that already sends the same thing to the same people, where a refusal names it. */
export const twinOf: NonNullable<FormBinding<unknown>["leadsTo"]> = (
  { details, key },
  { words },
) => {
  const twin = details?.schedule as { id?: string; name?: string } | undefined;
  return key === "report_schedule.duplicate" && twin?.id
    ? {
        label: words("open-twin", { name: twin.name ?? twin.id }),
        view: "schedule",
        params: { id: twin.id },
      }
    : null;
};

export const schedForm: FormBinding<Report> = {
  kind: "form",
  fields: FIELDS,
  // `?report=` is how a report says it is the one to send.
  from: (page) =>
    page.report
      ? {
          operation: listReports,
          params: () => ({}),
          pick: (answer: Answer<"listReports">) =>
            reportsOf(answer).find(({ key }) => key === page.report),
        }
      : undefined,
  initialFrom: (report) => ({
    ...scheduleValues(undefined),
    ...(report && { reportKey: report.key, rangeDays: report.defaultRangeDays ?? null }),
  }),
  request: (values) => ({ body: scheduleBody(values) }),
  leadsTo: twinOf,
  after: ({ schedule }: Answer<"createReportSchedule">, tools) =>
    schedule?.id ? tools.go("schedule", { id: schedule.id }) : tools.go("schedules"),
};

const RUN_TONES: Readonly<Record<string, Chip["tone"]>> = {
  PENDING: "progress",
  SENT: "success",
  PARTIAL: "warning",
  SKIPPED: "neutral",
  FAILED: "danger",
};

/** How a firing went, in words; a status nothing here knows stays as it came. */
const outcome = (status: string | null | undefined, { words }: Reading): Chip | string | null => {
  const tone = status && RUN_TONES[status];
  return tone ? { label: words(`status-${status}`), tone } : (status ?? null);
};

/** How the last firing went, or nothing for a schedule that has not run. */
const lastOutcome = ({ lastRun }: Schedule, reading: Reading) =>
  lastRun ? outcome(lastRun.status, reading) : null;

export const schedules: ListBinding<Schedule> = {
  kind: "list",
  operation: listReportSchedules,
  rowId: ({ id }) => id ?? "",
  rowName: ({ name }) => name ?? "",
  rowParams: ({ id }) => ({ id: id ?? "" }),
  filters: {
    "on-or-off": {
      key: "enabled",
      options: ({ words }) => [
        { value: "true", label: words("on") },
        { value: "false", label: words("off") },
      ],
    },
  },
  columns: {
    name: { value: ({ name, reportKey }) => ({ title: name ?? "", subtitle: reportKey }) },
    cad: { value: repeats },
    rcpt: { value: ({ recipients }) => recipients?.length },
    next: { value: ({ isEnabled, nextRunAt }) => (isEnabled ? nextRunAt : null) },
    last: { value: lastOutcome },
    by: { value: ({ createdBy }) => createdBy?.displayName },
    org: { value: ({ organization }) => organization?.name },
    on: {
      value: ({ isEnabled }) => isEnabled ?? false,
      toggle: { on: "switch-on", off: "switch-off" },
    },
  },
};

const runs: TableBlockBinding<ScheduleRun> = {
  kind: "table",
  operation: listReportScheduleRuns,
  rowId: ({ id }) => id ?? "",
  rowName: ({ dueAt }) => dueAt ?? "",
  empty: "no-runs",
  columns: {
    due: { value: ({ dueAt }) => dueAt },
    s: { value: ({ status }, reading) => outcome(status, reading) },
    ok: { value: ({ delivered }) => delivered },
    no: { value: ({ refused }) => refused },
    why: { value: ({ reason }) => reason },
  },
};

const moment = (value: string | null | undefined, { locale }: Reading) =>
  value ? formatDateTime(value, { locale }) : null;

/** The band an alert watches, in one sentence. */
function bandText({ anomalyRule }: Schedule, { words }: Reading): string | null {
  const { belowPercent: below, abovePercent: above } = anomalyRule?.band ?? {};
  if (below !== undefined && above !== undefined) return words("tell-either", { below, above });
  if (below !== undefined) return words("tell-below", { value: below });
  return above === undefined ? null : words("tell-above", { value: above });
}

/** Core's `errorKey` for a run that did not reach everyone, as the panel says it. */
const RUN_ERRORS: Readonly<Record<string, string>> = {
  "report_schedule.run_failed": "run-why-failed",
  "report_schedule.run_partial": "run-why-partial",
  "report_schedule.run_skipped": "run-why-skipped",
};

/**
 * When it last ran and how that went: what was delivered, what was refused, and
 * why, in the words the run recorded. A run that was skipped still counts.
 */
function lastRunText({ lastRun, lastRunAt }: Schedule, reading: Reading): string | null {
  if (!lastRun) return moment(lastRunAt, reading);
  const { words } = reading;
  const said = outcome(lastRun.status, reading);
  const line = words("last-run-line", {
    when: moment(lastRun.finishedAt, reading) ?? "",
    outcome: typeof said === "object" && said ? said.label : (said ?? ""),
    delivered: lastRun.delivered ?? 0,
    refused: lastRun.refused ?? 0,
  });
  // Core's key says what went wrong; its reason, when there is one, says why.
  const known = lastRun.errorKey ? RUN_ERRORS[lastRun.errorKey] : undefined;
  const why = [known && words(known), lastRun.reason].filter(Boolean).join(" ");
  return why ? words("last-run-why", { line, reason: why }) : line;
}

export const scheduleFor = (reports: readonly Report[]): RecordBinding<Schedule> => ({
  kind: "record",
  source: THIS_SCHEDULE,
  title: ({ name }) => name ?? "",
  subtitle: ({ reportKey }) => reportKey ?? "",
  chips: (record, reading) => {
    const { words } = reading;
    const last = lastOutcome(record, reading);
    return [
      record.isEnabled
        ? { label: words("on"), tone: "success" }
        : { label: words("off"), tone: "neutral" },
      ...(last && typeof last === "object"
        ? [{ ...last, label: words("last-run-was", { outcome: last.label }) }]
        : []),
    ];
  },
  blocks: {
    callout: {
      kind: "callout",
      when: ({ isEnabled, disabledReason }: Schedule) => !isEnabled && Boolean(disabledReason),
      values: ({ disabledReason }: Schedule) => ({ reason: disabledReason ?? "" }),
    },
    "overview.what-is-sent": {
      kind: "fields",
      rows: {
        report: { value: ({ reportKey }: Schedule) => reportKey },
        window: {
          value: ({ rangeDays }: Schedule, { words }) =>
            rangeDays ? words("last-days", { days: rangeDays }) : words("report-default"),
        },
        "group-by": {
          value: ({ granularity }: Schedule, { words }) =>
            words(GRANULARITIES.find((one) => one === granularity) ?? "report-default"),
        },
        calendar: {
          value: ({ calendar }: Schedule, { words }) =>
            words(calendar === "persian" || calendar === "gregory" ? calendar : "shop-calendar"),
        },
        "file-format": { value: ({ format }: Schedule) => format },
        filters: {
          value: (record: Schedule, { words }) => {
            const report = reports.find(({ key }) => key === record.reportKey);
            const named = namedFilters(record.filters, report ? filtersOf(report) : []);
            return named.length > 0 ? named : words("no-filters");
          },
        },
      },
    },
    "overview.when": {
      kind: "fields",
      rows: {
        repeats: { value: repeats },
        at: {
          value: ({ sendAtMinute }: Schedule, { locale }) =>
            sendAtMinute === undefined ? null : toLocaleDigits(clockOf(sendAtMinute), locale),
        },
        "next-run": {
          value: ({ isEnabled, nextRunAt }: Schedule, reading) =>
            moment(isEnabled ? nextRunAt : null, reading),
        },
        "last-run": { value: lastRunText },
      },
    },
    "overview.alert": {
      kind: "fields",
      rows: {
        "figure-watched": {
          value: ({ anomalyRule, reportKey }: Schedule) =>
            anomalyRule && `${reportKey}|${anomalyRule.metric}`,
          names: {
            operation: listReports,
            params: () => ({}),
            pick: watched,
            choice: ({ key, metric, named }: Watched) => ({
              value: `${key}|${metric}`,
              label: named,
            }),
          },
        },
        "compared-with": {
          value: ({ anomalyRule }: Schedule, { words }) =>
            anomalyRule && words(anomalyRule.comparison),
        },
        "tells-you-when": { value: bandText },
      },
    },
    "overview.code": { kind: "custom", Component: OfAnother },
    "overview.recipients": { kind: "custom", Component: Recipients },
    "overview.callout": { kind: "callout" },
    "runs.what-this-schedule-actually-did": runs,
  },
});
