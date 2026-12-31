import {
  getExportPreset,
  getExportSchedule,
  listExportDestinations,
  listExportJobs,
  listExportPresets,
  listExportScheduleRuns,
  listExportSchedules,
  listExporters,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import { formatBytes, formatNumber } from "@/lib/format";
import { fromPairs, toPairs } from "@/lib/forms/key-value";
import type { FormValues } from "@/lib/forms/types";
import type {
  Chip,
  FormBinding,
  FormDialogBinding,
  RecordSource,
  ListBinding,
  PageBinding,
  PageParams,
  Reading,
  RecordBinding,
  TableBlockBinding,
} from "@/lib/pages/binding";

import { namedColumns, namedFilters } from "@/lib/pages/named-filters";

import { collectable, directionChip, nameOf, running, stateChip, type Listed } from "./jobs";
import { DownloadPage } from "./DownloadPage";
import { JobPage } from "./JobPage";
import { QuotaDialog, QuotaLine } from "./QuotaLine";
import { ScheduleNote, ToggleScheduleDialog } from "./schedule-dialogs";
import {
  BeforeYouOpenIt,
  columnsOfChosen,
  declaredFilters,
  EachPress,
  EXPORT_COLUMNS,
  EXPORT_FILTERS,
  EXPORT_VIEW,
  filtersOfChosen,
  filtersToSend,
  type TickedColumns,
  Quota,
} from "./new-export";

type Preset = Row<"listExportPresets", "presets">;
type ScheduleRow = Row<"listExportSchedules", "schedules">;
type Schedule = NonNullable<Answer<"getExportSchedule">["schedule"]>;
type Run = Row<"listExportScheduleRuns", "runs">;
type Exporter = Row<"listExporters", "exporters">;
type Requested = Body<"requestExport">;
type Scheduled = Body<"createExportSchedule">;

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/* ---- Jobs ---------------------------------------------------------------- */

const only = (status: string) => () => ({ status });

const STATUSES = ["QUEUED", "RUNNING", "PREVIEWED", "READY", "FAILED", "CANCELLED"] as const;

const jobs: ListBinding<Listed> = {
  kind: "list",
  operation: listExportJobs,
  rowId: (job) => job.id!,
  rowName: (job) => nameOf(job),
  rowParams: ({ id }) => ({ id: id! }),
  Above: QuotaLine,
  counts: [{ words: "count-total" }, { words: "count-running", filters: { status: "RUNNING" } }],
  // The server keeps no views of this list: the board's tabs are all it has.
  savedViews: {
    resource: "export-jobs",
    presets: {
      operation: listExportJobs,
      items: [
        { id: "running", label: "running", filters: only("RUNNING") },
        { id: "ready", label: "ready", filters: only("READY") },
        { id: "failed", label: "failed", filters: only("FAILED") },
      ],
    },
  },
  columns: {
    file: {
      value: (job) => ({ title: nameOf(job), subtitle: job.fileName ? job.definitionKey : null }),
    },
    dir: { value: directionChip },
    status: { value: stateChip },
    rows: { value: (job) => job.rowCount },
    size: {
      value: (job, { locale }) =>
        typeof job.sizeBytes === "number" ? formatBytes(job.sizeBytes, { locale }) : null,
    },
    when: { value: (job) => job.createdAt },
    keep: { value: (job) => (collectable(job) ? job.expiresAt : null) },
  },
  filters: {
    status: {
      key: "status",
      options: ({ words }) =>
        STATUSES.map((status) => ({ value: status, label: words(status.toLowerCase()) })),
    },
  },
};

/* ---- The new export ----------------------------------------------------- */

const exporters = {
  operation: listExporters,
  pick: (answer: Answer<"listExporters">) => answer.exporters ?? [],
  choice: (exporter: Exporter) =>
    exporter.key ? { value: exporter.key, label: exporter.label ?? exporter.key ?? "" } : null,
};

const presets = {
  operation: listExportPresets,
  pick: (answer: Answer<"listExportPresets">) => answer.presets ?? [],
  choice: (preset: Preset) =>
    preset.id
      ? { value: preset.id, label: `${preset.name ?? preset.id} · ${preset.exporterKey}` }
      : null,
};

const FORMATS = { csv: "csv", xlsx: "xlsx", jsonl: "jsonl", json: "json" } as const;

const thisPreset = (id: string): RecordSource<Preset> => ({
  operation: getExportPreset,
  params: () => ({ id }),
  pick: ({ preset }: Answer<"getExportPreset">) => preset,
});

const create: FormBinding<Preset> = {
  kind: "form",
  // `?preset=` is how "use in an export" says which column set.
  from: ({ preset }) => (preset ? thisPreset(preset) : undefined),
  initialFrom: (preset) => ({
    format: "csv",
    ...(preset && { definitionKey: preset.exporterKey, presetId: preset.id }),
  }),
  fields: {
    definitionKey: { name: "definitionKey", choices: exporters },
    format: { name: "format", values: FORMATS, required: false },
    presetId: { name: "presetId", choices: presets },
    // Both follow the list chosen above them: its own columns, its own filters.
    columns: {
      name: "columns",
      control: EXPORT_COLUMNS,
      follows: true,
      choices: columnsOfChosen,
      config: ({ words }, _about, values) => ({
        prompt: words("pick-list-first"),
        list: values.definitionKey,
      }),
    },
    savedViewId: {
      name: "savedViewId",
      control: EXPORT_VIEW,
      follows: true,
      required: false,
      config: ({ words }, _about, values) => ({
        prompt: words("pick-list-first-view"),
        list: values.definitionKey,
      }),
    },
    filters: {
      name: "filters",
      control: EXPORT_FILTERS,
      follows: true,
      choices: filtersOfChosen,
      config: ({ words }, _about, values) => ({
        prompt: words("pick-list-first-rows"),
        list: values.definitionKey,
      }),
    },
    reason: { name: "reason", rules: { minLength: 3, maxLength: 500 }, required: false },
  },
  request: (values: FormValues) => {
    // None ticked is every column this operator may take, which is what the server does unasked.
    const columns = Array.isArray(values.columns) ? (values.columns as string[]) : [];
    const filters = filtersToSend(values.filters);
    return {
      body: {
        definitionKey: text(values.definitionKey),
        ...(values.format ? { format: values.format as Requested["format"] } : {}),
        ...(text(values.presetId) ? { presetId: text(values.presetId) } : {}),
        ...(columns.length > 0 ? { columns } : {}),
        ...(text(values.savedViewId) ? { savedViewId: text(values.savedViewId) } : {}),
        ...(filters ? { filters } : {}),
        ...(text(values.reason) ? { reason: text(values.reason) } : {}),
      } satisfies Requested,
    };
  },
  after: (answer: Answer<"requestExport">, tools) => tools.go("job", { id: answer.job!.id! }),
  blocks: {
    // The quota as the design draws it, a card the column's width per figure, and
    // the two notes under the triangle the design gives them.
    "your-quota": { kind: "custom", Component: Quota },
    "before-you-open-it": { kind: "custom", Component: BeforeYouOpenIt },
    callout: { kind: "custom", Component: EachPress },
  },
};

/* ---- Column sets --------------------------------------------------------- */

const columnSets: ListBinding<Preset> = {
  kind: "list",
  operation: listExportPresets,
  pick: (answer: Answer<"listExportPresets">) => answer.presets ?? [],
  rowId: (preset) => preset.id!,
  rowName: (preset) => preset.name ?? "",
  rowParams: ({ id }) => ({ id: id! }),
  counts: [{ words: "count-presets" }],
  searchText: (preset) => `${preset.name} ${preset.exporterKey}`,
  columns: {
    name: { value: (preset) => preset.name },
    exp: { value: (preset) => preset.exporterKey },
    n: { value: (preset) => preset.columnKeys?.length ?? 0 },
    upd: { value: (preset) => preset.updatedAt },
  },
  filters: {
    list: {
      key: "exporterKey",
      choices: {
        operation: listExporters,
        pick: (answer: Answer<"listExporters">) => answer.exporters ?? [],
        choice: exporters.choice,
      },
      holds: (preset, value) => preset.exporterKey === value,
    },
  },
};

/** The columns of the list the column set is for, and no others. */
const columnsOf = {
  operation: listExporters,
  pick: (answer: Answer<"listExporters">) =>
    (answer.exporters ?? []).flatMap((exporter) =>
      (exporter.columns ?? []).map((column) => ({ ...column, exporterKey: exporter.key })),
    ),
  choice: (
    column: { key?: string; label?: string; personal?: boolean; exporterKey?: string },
    _page: unknown,
    about: Preset,
    { words }: Reading,
  ) =>
    column.key && column.exporterKey === about.exporterKey
      ? {
          value: column.key,
          label: column.personal
            ? words("personal-column", { name: column.label ?? column.key })
            : (column.label ?? column.key),
        }
      : null,
};

/** Keeps the columns ticked in the new export; nothing else of it is kept. */
const savePreset: FormDialogBinding<TickedColumns> = {
  kind: "form",
  fields: {
    name: { name: "name", rules: { maxLength: 120 } },
    cols: { name: "columnKeys" },
  },
  initial: ({ labels }) => ({ columnKeys: labels.join(", ") }),
  request: (values, _page, { exporterKey, columnKeys }) => ({
    body: {
      name: text(values.name),
      exporterKey,
      columnKeys: [...columnKeys],
    } satisfies Body<"createExportPreset">,
  }),
};

const editPreset: FormDialogBinding<Preset> = {
  kind: "form",
  fields: {
    name: { name: "name", rules: { maxLength: 120 } },
    exp: { name: "exporterKey" },
    columns: { name: "columnKeys", choices: columnsOf },
  },
  initial: (preset) => ({
    name: preset.name,
    exporterKey: preset.exporterKey,
    columnKeys: preset.columnKeys ?? [],
  }),
  request: (values, _page, preset) => ({
    params: { id: preset.id! },
    // The list is not sent: a column set cannot move to another list.
    body: {
      name: text(values.name),
      columnKeys: Array.isArray(values.columnKeys) ? (values.columnKeys as string[]) : [],
    } satisfies Body<"updateExportPreset">,
  }),
};

/* ---- Scheduled exports --------------------------------------------------- */

/** `HH:MM`, from a count of minutes into the day. */
const clock = (minute: number | undefined) =>
  `${String(Math.floor((minute ?? 0) / 60)).padStart(2, "0")}:${String((minute ?? 0) % 60).padStart(2, "0")}`;

/** The weekday's own name, 0 being Sunday as `Date.getDay` has it. */
const weekday = (day: number, locale: string) =>
  new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" }).format(
    new Date(Date.UTC(2023, 0, 1 + day)),
  );

type Repeats = Pick<ScheduleRow, "cadence" | "dayOfWeek" | "dayOfMonth" | "sendAtMinute">;

const repeats = (schedule: Repeats, { words, locale }: Reading) => {
  const time = clock(schedule.sendAtMinute);
  switch (schedule.cadence) {
    case "WEEKLY":
      return words("weekly-at", { day: weekday(schedule.dayOfWeek ?? 0, locale), time });
    case "MONTHLY":
      return words("monthly-at", { day: formatNumber(schedule.dayOfMonth ?? 1, { locale }), time });
    default:
      return words("daily-at", { time });
  }
};

const destinationOf = (schedule: Pick<ScheduleRow, "destination">) =>
  [schedule.destination?.label, schedule.destination?.kind].filter(Boolean).join(" · ");

const schedules: ListBinding<ScheduleRow> = {
  kind: "list",
  operation: listExportSchedules,
  pick: (answer: Answer<"listExportSchedules">) => answer.schedules ?? [],
  rowId: (schedule) => schedule.id!,
  rowName: (schedule) => schedule.name ?? "",
  rowParams: ({ id }) => ({ id: id! }),
  counts: [{ words: "count-schedules" }],
  searchText: (schedule) =>
    `${schedule.name} ${schedule.exporterKey} ${schedule.destination?.label}`,
  columns: {
    name: { value: (schedule) => ({ title: schedule.name ?? "", subtitle: schedule.exporterKey }) },
    cad: { value: repeats },
    dest: { value: destinationOf },
    next: { value: (schedule) => (schedule.isEnabled ? schedule.nextRunAt : null) },
    on: {
      value: (schedule) => schedule.isEnabled === true,
      toggle: { on: "switch-on", off: "switch-off" },
    },
  },
};

const thisSchedule = {
  operation: getExportSchedule,
  pick: (answer: Answer<"getExportSchedule">) => answer.schedule,
};

const RUNS: Readonly<Record<string, [word: string, tone: Chip["tone"]]>> = {
  DELIVERED: ["run-delivered", "success"],
  FAILED: ["run-failed", "danger"],
  SKIPPED: ["run-skipped", "neutral"],
  PENDING: ["run-pending", "info"],
};

const runChip = (run: Run, { words }: Reading): Chip =>
  RUNS[run.status ?? ""]
    ? { label: words(RUNS[run.status!]![0]), tone: RUNS[run.status!]![1] }
    : { label: run.status ?? "", tone: "neutral" };

const runs: TableBlockBinding<Run> = {
  kind: "table",
  operation: listExportScheduleRuns,
  pick: (answer: Answer<"listExportScheduleRuns">) => answer.runs ?? [],
  rowId: (run) => run.id!,
  rowName: (run) => run.id ?? "",
  empty: "no-runs",
  columns: {
    due: { value: (run) => run.dueAt },
    s: { value: runChip },
    b: {
      value: (run, { locale }) =>
        typeof run.bytes === "number" ? formatBytes(run.bytes, { locale }) : null,
    },
    key: { value: (run) => run.objectKey },
    why: { value: (run) => run.reason },
  },
};

const exporterOf = (one: Schedule, exporters: readonly Exporter[]) =>
  exporters.find(({ key }) => key === one.exporterKey);

const scheduleFor = (exporters: readonly Exporter[]): RecordBinding<Schedule> => ({
  kind: "record",
  source: thisSchedule,
  title: (one) => one.name ?? "",
  subtitle: (one, reading) =>
    [one.exporterKey, one.format?.toUpperCase(), repeats(one, reading), destinationOf(one)]
      .filter(Boolean)
      .join(" · "),
  chips: (one, { words }) => [
    one.isEnabled
      ? { label: words("on"), tone: "success" }
      : { label: words("off"), tone: "neutral" },
    one.includesPersonal
      ? { label: words("personal"), tone: "warning" }
      : { label: words("no-personal"), tone: "neutral" },
  ],
  blocks: {
    callout: { kind: "callout" },
    "overview.this-export-is-switched-off": {
      kind: "callout",
      when: ({ isEnabled }: Schedule) => isEnabled === false,
      values: ({ disabledReason }: Schedule, { words }) => ({
        reason: disabledReason || words("off-by-hand"),
      }),
    },
    "overview.what-is-sent": {
      kind: "fields",
      rows: {
        list: { value: (one: Schedule) => one.exporterKey },
        format: { value: (one: Schedule) => one.format },
        "columns-fixed-when-made": {
          value: (one: Schedule, { words }) =>
            one.columnKeys?.length
              ? namedColumns(one.columnKeys, exporterOf(one, exporters)?.columns ?? [])
              : words("all-columns"),
        },
        "filters-fixed-values": {
          value: (one: Schedule, { words }) => {
            const named = namedFilters(one.filters, declaredFilters(exporterOf(one, exporters)));
            return named.length > 0 ? named : words("none");
          },
        },
        reason: { value: (one: Schedule) => one.reason },
      },
    },
    "overview.when-and-where": {
      kind: "fields",
      rows: {
        repeats: { value: (one: Schedule, reading) => repeats(one, reading) },
        at: { value: (one: Schedule) => clock(one.sendAtMinute) },
        "next-run": { value: (one: Schedule) => (one.isEnabled ? one.nextRunAt : null) },
        destination: { value: (one: Schedule) => destinationOf(one) },
      },
    },
    "overview.callout": { kind: "callout" },
    "runs.what-was-actually-delivered": runs,
  },
});

const CADENCES = { daily: "DAILY", weekly: "WEEKLY", monthly: "MONTHLY" } as const;
const SCHEDULE_FORMATS = { csv: "csv", xlsx: "xlsx", json: "json" } as const;
const MINUTE = /^([01]\d|2[0-3]):([0-5]\d)$/;

const minuteOf = (value: unknown) => {
  const match = MINUTE.exec(text(value));
  return match ? Number(match[1]) * 60 + Number(match[2]) : 0;
};

const createSchedule: FormBinding<unknown> = {
  kind: "form",
  fields: {
    name: { name: "name", rules: { maxLength: 120 } },
    exporterKey: { name: "exporterKey", choices: exporters },
    format: { name: "format", values: SCHEDULE_FORMATS, required: false },
    presetId: { name: "presetId", choices: presets },
    filters: { name: "filters" },
    cadence: { name: "cadence", values: CADENCES, required: false },
    dayOfWeek: {
      name: "dayOfWeek",
      required: false,
      options: ({ locale }) =>
        Array.from({ length: 7 }, (_, day) => ({
          value: String(day),
          label: weekday(day, locale),
        })),
    },
    dayOfMonth: { name: "dayOfMonth", required: false, rules: { min: 1, max: 28 } },
    sendAt: { name: "sendAt", required: false, rules: { pattern: MINUTE.source } },
    destinationId: {
      name: "destinationId",
      choices: {
        operation: listExportDestinations,
        pick: (answer: Answer<"listExportDestinations">) => answer.destinations ?? [],
        choice: (destination: Row<"listExportDestinations", "destinations">) =>
          destination.id
            ? { value: destination.id, label: destination.label ?? destination.id }
            : null,
      },
    },
    reason: { name: "reason", rules: { maxLength: 500 }, required: false },
  },
  // A day is always chosen, so a weekly or monthly one is never sent without it.
  initial: { format: "csv", cadence: "DAILY", dayOfWeek: "1", dayOfMonth: 1, sendAt: "02:00" },
  request: (values: FormValues) => {
    const cadence = (values.cadence as Scheduled["cadence"]) || "DAILY";
    const filters = fromPairs(toPairs(values.filters));
    return {
      body: {
        name: text(values.name),
        exporterKey: text(values.exporterKey),
        cadence,
        destinationId: text(values.destinationId),
        sendAtMinute: minuteOf(values.sendAt),
        ...(values.format ? { format: values.format as Scheduled["format"] } : {}),
        ...(text(values.presetId) ? { presetId: text(values.presetId) } : {}),
        ...(Object.keys(filters).length > 0 ? { filters } : {}),
        ...(cadence === "WEEKLY" ? { dayOfWeek: Number(values.dayOfWeek) } : {}),
        ...(cadence === "MONTHLY" ? { dayOfMonth: Number(values.dayOfMonth) } : {}),
        ...(text(values.reason) ? { reason: text(values.reason) } : {}),
      } satisfies Scheduled,
    };
  },
  blocks: { callout: { kind: "custom", Component: ScheduleNote } },
  // The same file to the same place is there already: the way to it.
  leadsTo: ({ key, details }, { words }) => {
    const twin = details?.schedule as { id?: string; name?: string } | undefined;
    return key === "transfer.schedule.duplicate" && twin?.id
      ? {
          label: words("open-twin", { name: twin.name ?? twin.id }),
          view: "schedule",
          params: { id: twin.id },
        }
      : null;
  },
  after: (answer: Answer<"createExportSchedule">, tools) =>
    tools.go("schedule", { id: answer.schedule!.id! }),
};

/** The other destinations of this organisation. What is sent, and when, stays as it is. */
const move: FormDialogBinding<ScheduleRow> = {
  kind: "form",
  fields: {
    now: { name: "now" },
    destinationId: {
      name: "destinationId",
      choices: {
        operation: listExportDestinations,
        pick: (answer: Answer<"listExportDestinations">) => answer.destinations ?? [],
        choice: (
          { id, label }: Row<"listExportDestinations", "destinations">,
          _page: PageParams,
          about: ScheduleRow,
        ) => (id && id !== about.destination?.id ? { value: id, label: label ?? id } : null),
      },
    },
  },
  initial: (one) => ({ now: destinationOf(one) }),
  request: (values, _page, one) => ({
    params: { id: one.id! },
    body: {
      destinationId: text(values.destinationId),
    } satisfies Body<"updateExportSchedule">,
  }),
};

export const bindingFor = (exporters: readonly Exporter[]): PageBinding => ({
  views: {
    jobs,
    new: create,
    job: { kind: "custom", Component: JobPage },
    dlPreparing: { kind: "custom", Component: DownloadPage },
    presets: columnSets,
    schedules,
    schedule: scheduleFor(exporters),
    schedForm: createSchedule,
  },
  actions: {
    download: { when: collectable, request: ({ id }: Listed) => ({ params: { id: id! } }) },
    // An import is stopped on its own page, which says what becomes of what it wrote.
    cancel: { when: (job: Listed) => running(job) && job.direction !== "IMPORT" },
    "use-in-an-export": { query: ({ id }: Preset) => ({ preset: id! }) },
    "switch-on": { when: (one: ScheduleRow) => one.isEnabled === false },
    "switch-off": { when: (one: ScheduleRow) => one.isEnabled === true },
  },
  dialogs: {
    cancel: {
      kind: "confirm",
      request: ({ id }: Listed) => ({ params: { id: id! } }),
    },
    presetEdit: editPreset,
    presetDelete: {
      kind: "confirm",
      request: ({ id }: Preset) => ({ params: { id: id! } }),
    },
    quota: { kind: "custom", Component: QuotaDialog },
    schedToggle: { kind: "custom", Component: ToggleScheduleDialog },
    creatorLacksRight: { kind: "custom", Component: ToggleScheduleDialog },
    presetSave: savePreset as FormDialogBinding<unknown>,
    schedMove: move as FormDialogBinding<unknown>,
    schedDelete: {
      kind: "confirm",
      request: ({ id }: ScheduleRow) => ({ params: { id: id! } }),
    },
  },
});

export const binding: PageBinding = bindingFor([]);
