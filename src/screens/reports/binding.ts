import { listReports } from "@/lib/api/generated/quarkino-operations";
import type { Body } from "@/lib/api/shapes";
import { formatDayRange } from "@/lib/format";
import type {
  ConfirmDialogBinding,
  FormDialogBinding,
  ListBinding,
  PageBinding,
  Place,
} from "@/lib/pages/binding";

import type { NoteSubject } from "./Notes";
import {
  abilitiesOf,
  catalogued,
  GRANULARITIES,
  NOTHING_ASKED,
  periodName,
  spanOf,
  typedFilters,
  type Annotation,
  type Ask,
  type Listed,
  type Report,
  type Schedule,
} from "./reports";
import { CreatorLacksRightDialog } from "./CreatorLacksRightDialog";
import { ReportView, ScheduleEdit } from "./lazy";
import { schedForm, scheduleFor, schedules } from "./schedules";

const list: ListBinding<Listed> = {
  kind: "list",
  operation: listReports,
  pick: catalogued,
  rowId: ({ key }) => key ?? "",
  rowName: ({ key, label }) => label ?? key ?? "",
  rowParams: ({ key }) => ({ key: key ?? "" }),
  searchText: ({ key, label, description }) =>
    [key, label, description, label ?? key ?? ""].join(" "),
  counts: [{ words: "count-total" }],
  columns: {
    name: {
      value: ({ key, label, description }) => ({
        title: label ?? key ?? "",
        subtitle: description,
        brief: true,
      }),
    },
    cat: {
      value: ({ category, heading }) =>
        category ? { label: heading ?? category, tone: "neutral" } : null,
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
      options: (_reading, rows) =>
        [
          ...new Map(
            rows.flatMap(({ category, heading }) =>
              category ? [[category, heading ?? category] as const] : [],
            ),
          ),
        ].map(([value, label]) => ({ value, label })),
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
  values: (about) => {
    const { label, key } = exported(about).report;
    return { name: label ?? key ?? "" };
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
  // So many files an hour: the server says there are no more, and when there are.
  saysAlso: ({ retryAfterSeconds, status }, { words }) =>
    status === 429 && retryAfterSeconds
      ? words("wait-minutes", { minutes: Math.ceil(retryAfterSeconds / 60) })
      : null,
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

const here = ({ organization }: Schedule, _known: unknown, { workspaceId }: Place) =>
  !organization || !workspaceId || organization.id === workspaceId;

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

export const bindingFor = (reports: readonly Report[]): PageBinding => ({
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
    schedule: scheduleFor(reports),
    schedForm,
    schedEdit: { kind: "custom", Component: ScheduleEdit },
  },
  actions: {
    "send-regularly": { query: ({ key }: Report) => ({ report: key ?? "" }) },
    // Another organisation's schedule is read here, and changed there.
    edit: { when: here },
    delete: { when: here },
    "switch-off": {
      when: (one: Schedule, known, place) => one.isEnabled === true && here(one, known, place),
    },
    "switch-on": {
      when: (one: Schedule, known, place) => one.isEnabled === false && here(one, known, place),
      refusedTo: { "report_schedule.creator_lacks_right": "creatorLacksRight" },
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
  dialogs: {
    export: exportDialog,
    note,
    noteEdit,
    noteDelete,
    schedOff,
    schedDelete,
    creatorLacksRight: { kind: "custom", Component: CreatorLacksRightDialog },
  },
});

export const binding: PageBinding = bindingFor([]);
