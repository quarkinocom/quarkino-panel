import { listReports } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import { formatDayRange } from "@/lib/format";
import type {
  ConfirmDialogBinding,
  FormDialogBinding,
  ListBinding,
  PageBinding,
} from "@/lib/pages/binding";

import type { NoteSubject } from "./Notes";
import {
  abilitiesOf,
  categoryName,
  reportWords,
  GRANULARITIES,
  NOTHING_ASKED,
  periodName,
  spanOf,
  typedFilters,
  type Annotation,
  type Ask,
  type Report,
  type Schedule,
} from "./reports";
import { ReportView, ScheduleEdit } from "./lazy";
import { schedForm, schedule, schedules } from "./schedules";

const list: ListBinding<Report> = {
  kind: "list",
  operation: listReports,
  pick: ({ reports }: Answer<"listReports">) => reports ?? [],
  rowId: ({ key }) => key ?? "",
  rowName: ({ key, label }, { words }) => reportWords.label(key, label, words),
  rowParams: ({ key }) => ({ key: key ?? "" }),
  searchText: ({ key, label, description }, { words }) =>
    [key, label, description, reportWords.label(key, label, words)].join(" "),
  counts: [{ words: "count-total" }],
  columns: {
    name: {
      value: ({ key, label, description }, { words }) => ({
        title: reportWords.label(key, label, words),
        subtitle: reportWords.description(key, description, words),
        brief: true,
      }),
    },
    cat: {
      value: ({ category }, reading) =>
        category ? { label: categoryName(category, reading), tone: "neutral" } : null,
    },
    key: { value: ({ key }) => key },
    perm: { value: ({ permission }) => permission },
    can: { value: abilitiesOf },
  },
  // The categories as tabs, each with how many reports it holds, as the board draws them.
  tabsFrom: "category",
  filters: {
    category: {
      key: "category",
      options: (reading, rows) =>
        [...new Set(rows.flatMap(({ category }) => category ?? []))].map((category) => ({
          value: category,
          label: categoryName(category, reading),
        })),
      holds: ({ category }, value) => category === value,
    },
    "opens-records": {
      key: "opens",
      options: ({ words }) => [
        { value: "yes", label: words("yes") },
        { value: "no", label: words("no") },
      ],
      holds: ({ drillThrough }, value) => Boolean(drillThrough) === (value === "yes"),
    },
  },
};

/** An export is asked for from the list, about the report, or from a report, about a question. */
type Exported = Report | { report: Report; ask: Ask };
const exported = (about: Exported) =>
  "report" in about ? about : { report: about, ask: NOTHING_ASKED };
const columnsOf = (about: Exported) => exported(about).report.columns ?? [];

const exportDialog: FormDialogBinding<Exported> = {
  kind: "form",
  values: (about, { words }) => {
    const { label, key } = exported(about).report;
    return { name: reportWords.label(key, label, words) };
  },
  fields: {
    format: { name: "format", values: { csv: "csv", xlsx: "xlsx" } },
    columns: {
      name: "columns",
      config: ({ words }, about: Exported) => ({
        options: columnsOf(about).flatMap(({ key, label, personal }) => {
          if (!key) return [];
          const name = label ?? key;
          return { value: key, label: personal ? words("personal", { column: name }) : name };
        }),
      }),
    },
    reason: {
      name: "reason",
      rules: { minLength: 3, maxLength: 500 },
      errors: ["transfer.reason_required"],
    },
  },
  // Who somebody is goes into a file only when it is ticked.
  initial: (about) => ({
    format: "csv",
    columns: columnsOf(about).flatMap(({ key, personal }) => (key && !personal ? key : [])),
  }),
  request: (values, _page, about) => {
    const { report, ask } = exported(about);
    const reason = String(values.reason ?? "").trim();
    return {
      params: { key: report.key ?? "" },
      body: {
        format: values.format === "xlsx" ? "xlsx" : "csv",
        columns: values.columns as string[],
        ...(reason && { reason }),
        ...(ask.from && { from: ask.from }),
        ...(ask.to && { to: ask.to }),
        ...((ask.from || ask.to) && { windowCalendar: "gregory" as const }),
        ...(ask.granularity && { granularity: ask.granularity }),
        ...(ask.calendar && { calendar: ask.calendar }),
        filters: typedFilters(report, ask.filters),
      } satisfies Body<"exportReport">,
    };
  },
};

const note: FormDialogBinding<NoteSubject> = {
  kind: "form",
  fields: {
    period: {
      name: "period",
      config: ({ words, locale }, { calendar, periods, window }: NoteSubject) => ({
        options: [
          {
            value: `${window.from}/${window.to}`,
            label: words("whole-window", {
              window: formatDayRange(window.from, window.to, { locale }),
            }),
          },
          ...periods.flatMap((period) => {
            const span = spanOf(period, calendar === "persian" ? "persian" : "gregory");
            return span
              ? { value: `${span.from}/${span.to}`, label: periodName(period, calendar, locale) }
              : [];
          }),
        ],
      }),
    },
    body: { name: "body", rules: { maxLength: 4000 } },
    isPinned: { name: "isPinned" },
  },
  initial: ({ window }) => ({ period: `${window.from}/${window.to}`, isPinned: false }),
  request: ({ period, body, isPinned }, { key }, { granularity }) => {
    const [periodStart = "", periodEnd = ""] = String(period).split("/");
    return {
      params: { key: key! },
      body: {
        periodStart,
        periodEnd,
        granularity: GRANULARITIES.find((one) => one === granularity) ?? "month",
        body: String(body).trim(),
        isPinned: isPinned === true,
      } satisfies Body<"createReportAnnotation">,
    };
  },
};

const noteEdit: FormDialogBinding<Annotation> = {
  kind: "form",
  fields: {
    body: { name: "body", rules: { maxLength: 4000 } },
    isPinned: { name: "isPinned" },
  },
  initial: ({ body, isPinned }) => ({ body: body ?? "", isPinned: isPinned ?? false }),
  request: ({ body, isPinned }, _page, { id }) => ({
    params: { id: id ?? "" },
    body: {
      body: String(body).trim(),
      isPinned: isPinned === true,
    } satisfies Body<"updateReportAnnotation">,
  }),
};

const noteDelete: ConfirmDialogBinding<Annotation> = {
  kind: "confirm",
  request: ({ id }) => ({ params: { id: id ?? "" } }),
};

const named = ({ name }: Schedule) => ({ name: name ?? "" });

const schedOff: ConfirmDialogBinding<Schedule> = {
  kind: "confirm",
  values: named,
  request: ({ id }) => ({
    params: { id: id ?? "" },
    body: { enabled: false } satisfies Body<"setReportScheduleEnabled">,
  }),
};

const schedDelete: ConfirmDialogBinding<Schedule> = {
  kind: "confirm",
  values: named,
  request: ({ id }) => ({ params: { id: id ?? "" } }),
  after: (_answer: unknown, tools) => tools.go("schedules"),
};

export const binding: PageBinding = {
  recordName: ({ name }: Schedule) => name ?? "",
  views: {
    list,
    report: { kind: "custom", Component: ReportView },
    schedules: {
      ...schedules,
      counts: [{ words: "count-schedules" }],
      figures: [
        {
          name: "on",
          words: "figure-on",
          filter: { key: "enabled", value: "true" },
          tone: "success",
        },
        {
          name: "off",
          words: "figure-off",
          filter: { key: "enabled", value: "false" },
          tone: "neutral",
        },
      ],
    },
    schedule,
    schedForm,
    schedEdit: { kind: "custom", Component: ScheduleEdit },
  },
  actions: {
    "send-regularly": { query: ({ key }: Report) => ({ report: key ?? "" }) },
    "switch-off": { when: ({ isEnabled }: Schedule) => isEnabled === true },
    "switch-on": {
      when: ({ isEnabled }: Schedule) => isEnabled === false,
      request: ({ id }: Schedule) => ({
        params: { id: id ?? "" },
        body: { enabled: true } satisfies Body<"setReportScheduleEnabled">,
      }),
    },
    "open-the-report": {
      when: ({ reportKey }: Schedule) => Boolean(reportKey),
      href: ({ reportKey }: Schedule) => `/data/reports/${encodeURIComponent(reportKey ?? "")}`,
    },
  },
  dialogs: { export: exportDialog, note, noteEdit, noteDelete, schedOff, schedDelete },
};
