import {
  cancelExportJob,
  createExportPreset,
  createExportSchedule,
  deleteExportPreset,
  deleteExportSchedule,
  downloadExport,
  downloadExportJob,
  getExportJob,
  getExportPreset,
  getExportQuota,
  getExportSchedule,
  listExportJobs,
  listExportPresets,
  listExportScheduleRuns,
  listExportSchedules,
  listExporters,
  requestExport,
  updateExportPreset,
  updateExportSchedule,
} from "../generated/quarkino-operations.ts";
import type { Answer, Body, Row } from "../shapes.ts";
import { file, ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Preset = Row<"listExportPresets", "presets">;
type Schedule = Row<"listExportSchedules", "schedules">;
type Run = Row<"listExportScheduleRuns", "runs">;
type Exporter = Row<"listExporters", "exporters">;

const job = (id: string, more: Partial<DetailedJob>): DetailedJob => ({
  id,
  definitionKey: "people.customers",
  direction: "EXPORT",
  format: "CSV",
  status: "READY",
  progress: 100,
  includesPersonal: false,
  columnKeys: ["name", "status"],
  filters: {},
  errorKey: null,
  expiresAt: "2099-01-01T00:00:00.000Z",
  failedCount: null,
  fileName: null,
  filePurgedAt: null,
  finishedAt: "2026-12-12T10:42:00.000Z",
  rowCount: null,
  sizeBytes: null,
  startedAt: "2026-12-12T10:40:00.000Z",
  createdAt: "2026-12-12T10:39:00.000Z",
  ...more,
});

/** A big file of places, taken in the background. */
const PLACES: Partial<DetailedJob> = {
  definitionKey: "geo.divisions",
  direction: "IMPORT",
  format: "XLSX",
  fileName: "places.xlsx",
  rowCount: 18400,
  applyMode: null,
  expiresAt: null,
  createdAt: "2026-11-28T09:00:00.000Z",
};

const JOBS: DetailedJob[] = [
  job("tj_running", {
    status: "RUNNING",
    progress: 62,
    fileName: "customers-2026-12-19.csv",
    includesPersonal: true,
    rowCount: 6200,
    finishedAt: null,
    expiresAt: null,
    createdAt: "2026-12-19T09:00:00.000Z",
  }),
  job("tj_ready", {
    fileName: "customers-2026-12-12.csv",
    rowCount: 9840,
    sizeBytes: 1258291,
    savedView: { id: "svw_active", name: "Active customers" },
  }),
  job("tj_failed", {
    definitionKey: "system.audit_logs",
    status: "FAILED",
    progress: 40,
    errorKey: "transfer.failed_unknown",
    fileName: null,
    expiresAt: null,
    createdAt: "2026-12-18T09:00:00.000Z",
  }),
  job("tj_forbidden", {
    definitionKey: "inventory.stock_levels",
    status: "FAILED",
    errorKey: "transfer.export_forbidden",
    expiresAt: null,
    createdAt: "2026-12-16T09:00:00.000Z",
  }),
  job("tj_old", {
    definitionKey: "inventory.stock_movements",
    fileName: "stock_movements-2026-11-30.csv",
    rowCount: 1204,
    expiresAt: "2026-12-07T00:00:00.000Z",
    filePurgedAt: "2026-12-07T15:00:00.000Z",
    createdAt: "2026-11-30T09:00:00.000Z",
  }),
  job("tj_import", {
    definitionKey: "catalog.products",
    direction: "IMPORT",
    status: "PREVIEWED",
    fileName: "products.csv",
    rowCount: 120,
    expiresAt: null,
    createdAt: "2026-12-17T09:00:00.000Z",
  }),
  job("tj_applied", {
    definitionKey: "catalog.redirects",
    direction: "IMPORT",
    status: "READY",
    fileName: "redirects.csv",
    rowCount: 210,
    failedCount: 3,
    expiresAt: null,
    createdAt: "2026-11-29T09:00:00.000Z",
    applyMode: "best_effort",
    importResult: {
      mode: "best_effort",
      counts: { created: 184, updated: 19, skipped: 4, failed: 3 },
      failedRows: 3,
      abortedWithoutWriting: false,
    },
  }),
  // The ways an import stands or ends, each a job of its own.
  job("tj_places_run", {
    ...PLACES,
    status: "RUNNING",
    progress: 34,
    finishedAt: null,
    importPreview: { totalRows: 18400, counts: { create: 17910, update: 220, skip: 270 } },
  }),
  job("tj_places_stopped", {
    ...PLACES,
    importResult: {
      mode: "best_effort",
      cancelled: true,
      counts: { created: 6160, updated: 80, skipped: 160, failed: 0 },
      failedRows: 0,
      abortedWithoutWriting: false,
      skipCounts: { "transfer.import.division.skip.edited": 160 },
      skips: [{ rowNumber: 408, column: "name_fa", key: "transfer.import.division.skip.edited" }],
    },
  }),
  job("tj_places_cancelled", {
    ...PLACES,
    status: "FAILED",
    errorKey: "transfer.import.cancelled",
  }),
  job("tj_places_stalled", { ...PLACES, status: "FAILED", errorKey: "transfer.failed_stalled" }),
  job("tj_places_forbidden", {
    ...PLACES,
    status: "QUEUED",
    progress: 0,
    errorKey: "transfer.import_forbidden",
  }),
  job("tj_customers", {
    definitionKey: "people.customers",
    direction: "IMPORT",
    fileName: "customers.csv",
    rowCount: 240,
    failedCount: 0,
    expiresAt: null,
    importResult: {
      mode: "best_effort",
      counts: { created: 32, updated: 201, skipped: 7, failed: 0 },
      failedRows: 0,
      abortedWithoutWriting: false,
      kept: [
        {
          rowNumber: 5,
          column: "addressLine1",
          action: "update",
          key: "transfer.import.customer.address_kept",
        },
      ],
      keptCounts: { "transfer.import.customer.address_kept": 3 },
    },
  }),
];

/**
 * The jobs of one session, which exports and imports share: an import is read as a
 * job like any other. What a run becomes is kept beside it, for the read after next.
 */
export interface JobStore {
  jobs: DetailedJob[];
  next: Map<string, Partial<DetailedJob>>;
}
export type DetailedJob = NonNullable<Answer<"getExportJob">["job"]>;

export const jobStore = (): JobStore => ({ jobs: structuredClone(JOBS), next: new Map() });

/** Sets a job going: it is read as running once, and then as what it came to. */
export function runJob({ jobs, next }: JobStore, id: string, became: Partial<DetailedJob>) {
  const found = jobs.find((one) => one.id === id);
  if (!found) return;
  Object.assign(found, { status: "RUNNING", progress: 46, errorKey: null, finishedAt: null });
  next.set(id, { progress: 100, finishedAt: "2026-12-19T10:00:00.000Z", ...became });
}

const EXPORTERS: Exporter[] = [
  {
    key: "geo.divisions",
    label: "Places",
    description: "The places an operator loaded from a spreadsheet.",
    formats: ["csv", "xlsx"],
    mayIncludePersonal: false,
    filterSchema: { type: "object", additionalProperties: false, properties: {} },
    columns: [
      { key: "key", label: "Key", type: "text" },
      { key: "name_en", label: "Name (English)", type: "text" },
      { key: "level", label: "Level", type: "text" },
    ],
  },
  {
    key: "people.customers",
    savedViewResource: "users",
    label: "Customers",
    description: "Everyone with an account.",
    formats: ["csv", "xlsx", "jsonl", "json"],
    mayIncludePersonal: true,
    filterSchema: {
      type: "object",
      properties: {
        status: {
          type: "string",
          label: "Status",
          labelKey: "transfer.filter.status",
          options: [
            { value: "ACTIVE", label: "Active", labelKey: "transfer.option.active" },
            { value: "SUSPENDED", label: "Suspended", labelKey: "transfer.option.suspended" },
          ],
        },
        createdFrom: {
          type: "string",
          label: "Created from",
          labelKey: "transfer.filter.createdFrom",
        },
      },
    },
    columns: [
      { key: "name", label: "Name", type: "text" },
      { key: "email", label: "Email", type: "text", personal: true },
      { key: "status", label: "Status", type: "text" },
    ],
  },
  {
    key: "system.audit_logs",
    label: "Audit log",
    description: "What was done, and by whom.",
    formats: ["csv", "xlsx", "jsonl"],
    mayIncludePersonal: false,
    filterSchema: {
      type: "object",
      properties: {
        targetType: { type: "string", label: "Target type", labelKey: null },
        targetId: { type: "string", label: "Target id", labelKey: null },
      },
    },
    columns: [
      { key: "action", label: "Action", type: "text" },
      { key: "createdAt", label: "When", type: "date" },
    ],
  },
  {
    key: "people.of_organization",
    label: "People",
    description: "Who dealt with this organisation, and how.",
    formats: ["csv", "xlsx"],
    mayIncludePersonal: true,
    filterSchema: {
      type: "object",
      properties: { q: { type: "string", label: "Search", labelKey: "transfer.filter.q" } },
    },
    columns: [
      { key: "firstRelationAt", label: "Customer since", type: "date" },
      { key: "orders", label: "Orders", type: "integer" },
      { key: "firstName", label: "First name", type: "text", personal: true },
      { key: "email", label: "Email", type: "text", personal: true },
    ],
  },
  {
    key: "commerce.orders",
    label: "Orders",
    description: "Every order placed.",
    formats: ["csv", "xlsx", "json"],
    mayIncludePersonal: false,
    filterSchema: {
      type: "object",
      properties: {
        status: {
          type: "string",
          label: "Status",
          labelKey: "transfer.filter.status",
          options: [
            { value: "PENDING", label: "Waiting for payment", labelKey: "transfer.option.pending" },
            { value: "PAID", label: "Paid", labelKey: "transfer.option.paid" },
          ],
        },
      },
    },
    columns: [
      { key: "number", label: "Order number", type: "text" },
      { key: "placedAt", label: "Placed", type: "date" },
      { key: "total", label: "Total", type: "money" },
    ],
  },
];

const preset = (id: string, name: string, exporterKey: string, columnKeys: string[]): Preset => ({
  id,
  name,
  exporterKey,
  columnKeys,
  createdAt: "2026-10-01T09:00:00.000Z",
  updatedAt: "2026-10-02T09:00:00.000Z",
});

const PRESETS: Preset[] = [
  preset("pre_1", "Accountant’s columns", "commerce.orders", ["number", "placedAt", "total"]),
  preset("pre_2", "Newsletter contacts", "people.customers", ["name", "email"]),
];

const schedule = (id: string, name: string, more: Partial<Schedule>): Schedule => ({
  id,
  name,
  exporterKey: "commerce.orders",
  format: "csv",
  cadence: "DAILY",
  sendAtMinute: 120,
  dayOfWeek: null,
  dayOfMonth: null,
  columnKeys: ["number", "placedAt"],
  filters: { status: "PAID" },
  reason: null,
  includesPersonal: false,
  isEnabled: true,
  disabledAt: null,
  disabledReason: null,
  destination: { id: "dst_1", kind: "S3", label: "Warehouse bucket" },
  lastRunAt: "2026-12-20T02:00:00.000Z",
  nextRunAt: "2026-12-22T02:00:00.000Z",
  createdAt: "2026-10-01T09:00:00.000Z",
  updatedAt: "2026-10-01T09:00:00.000Z",
  ...more,
});

const SCHEDULES: Schedule[] = [
  schedule("sch_1", "Orders for the warehouse", {}),
  schedule("sch_2", "Weekly customers", {
    exporterKey: "people.customers",
    cadence: "WEEKLY",
    dayOfWeek: 6,
    sendAtMinute: 150,
    isEnabled: false,
    disabledAt: "2026-12-01T09:00:00.000Z",
    disabledReason: "The person who set it up no longer has the permission users.export.",
    disabledReasonKey: "transfer.schedule.reason.creator_lost_right",
    disabledReasonParams: { permission: "users.export" },
    destination: { id: "dst_2", kind: "S3", label: "Accounting archive" },
  }),
];

const RUNS: Run[] = [
  {
    id: "run_1",
    status: "DELIVERED",
    dueAt: "2026-12-20T02:00:00.000Z",
    startedAt: "2026-12-20T02:00:05.000Z",
    finishedAt: "2026-12-20T02:01:00.000Z",
    bytes: 18432,
    objectKey: "exports/2026-12-20-orders-1.csv",
    reason: null,
    transferJobId: "tj_ready",
  },
  {
    id: "run_2",
    status: "FAILED",
    dueAt: "2026-12-19T02:00:00.000Z",
    startedAt: "2026-12-19T02:00:05.000Z",
    finishedAt: "2026-12-19T02:00:09.000Z",
    bytes: null,
    objectKey: null,
    reason: "The bucket refused the key.",
    transferJobId: null,
  },
];

const jobMissing = () =>
  refuse(404, "NOT_FOUND", "transfer.job_not_found", "There is no such export job.");
const presetMissing = () =>
  refuse(404, "NOT_FOUND", "transfer.preset_not_found", "There is no such column set.");
const scheduleMissing = () =>
  refuse(404, "NOT_FOUND", "transfer.schedule.not_found", "There is no such scheduled export.");

/** What the quota says: the figure and the line it is measured against. */
const QUOTA: Answer<"getExportQuota"> = {
  operatorId: "usr_op",
  periodDays: 30,
  since: "2026-11-21T00:00:00.000Z",
  rows: 7420,
  threshold: 10000,
  jobs: 11,
  exceeded: false,
  definitionKeys: ["people.customers", "commerce.orders"],
  requestLimit: { max: 30, timeWindow: "1 hour" },
};

export function exportAnswers(store: JobStore): FixtureAnswer[] {
  const { jobs, next } = store;
  const read = new Set<string>();
  let presets = structuredClone(PRESETS);
  let schedules = structuredClone(SCHEDULES);

  return [
    [
      listExportJobs,
      (request) =>
        paged(
          "jobs",
          jobs
            .filter(({ status }) => !request.query.status || status === request.query.status)
            // What a file would do, and did, is on the job itself and not in the list.
            .map((one) =>
              Object.fromEntries(
                Object.entries(one).filter(([key]) => !/^import(Preview|Result)$/.test(key)),
              ),
            ),
          request,
        ),
    ],
    [
      getExportJob,
      ({ params }) => {
        const found = jobs.find(({ id }) => id === params.id);
        if (!found) return jobMissing();
        const became = next.get(found.id!);
        if (became && read.delete(found.id!)) {
          Object.assign(found, became);
          next.delete(found.id!);
        } else if (became) read.add(found.id!);
        return ok({ job: structuredClone(found) });
      },
    ],
    [
      requestExport,
      ({ body }) => {
        const wanted = body as Body<"requestExport">;
        if (!EXPORTERS.some(({ key }) => key === wanted.definitionKey)) {
          return refuse(404, "NOT_FOUND", "transfer.exporter_not_found", "There is no such list.");
        }
        const made = job(`tj_${jobs.length + 1}`, {
          definitionKey: wanted.definitionKey,
          status: "QUEUED",
          progress: 0,
          finishedAt: null,
          startedAt: null,
          expiresAt: null,
        });
        jobs.unshift(made);
        return ok({ job: made }, 202);
      },
    ],
    [
      cancelExportJob,
      ({ params }) => {
        const found = jobs.find(({ id }) => id === params.id);
        if (!found) return jobMissing();
        const live = found.status === "QUEUED" || found.status === "RUNNING";
        if (live) found.status = "CANCELLED";
        return ok({ cancelled: live });
      },
    ],
    [
      downloadExportJob,
      ({ params }) => {
        const found = jobs.find(({ id }) => id === params.id);
        return found?.status === "READY" && !found.filePurgedAt
          ? file(found.fileName ?? "export.csv", "name,status\nAda,active\n")
          : jobMissing();
      },
    ],
    [
      downloadExport,
      ({ params }) =>
        params.token === "good"
          ? file("returns_by_reason-2026-12-19.xlsx", "reason,count\nSize,4\n")
          : params.token === "old"
            ? refuse(404, "NOT_FOUND", "transfer.download_expired", "That file has expired.")
            : refuse(
                403,
                "FORBIDDEN",
                "transfer.download_refused",
                "That download link is not valid.",
              ),
    ],
    [getExportQuota, () => ok(QUOTA)],
    [listExporters, () => ok({ exporters: EXPORTERS })],
    [listExportPresets, () => ok({ presets })],
    [
      getExportPreset,
      ({ params }) => {
        const found = presets.find(({ id }) => id === params.id);
        return found ? ok({ preset: found }) : presetMissing();
      },
    ],
    [
      createExportPreset,
      ({ body }) => {
        const wanted = body as Body<"createExportPreset">;
        const made = preset(
          `pre_${presets.length + 1}`,
          wanted.name,
          wanted.exporterKey,
          wanted.columnKeys,
        );
        presets = [...presets, made];
        return ok({ preset: made }, 201);
      },
    ],
    [
      updateExportPreset,
      ({ params, body }) => {
        const found = presets.find(({ id }) => id === params.id);
        if (!found) return presetMissing();
        const next: Preset = { ...found, ...(body as Partial<Preset>), updatedAt: found.updatedAt };
        presets = presets.map((one) => (one.id === found.id ? next : one));
        return ok({ preset: next });
      },
    ],
    [
      deleteExportPreset,
      ({ params }) => {
        if (!presets.some(({ id }) => id === params.id)) return presetMissing();
        presets = presets.filter(({ id }) => id !== params.id);
        return ok(null, 204);
      },
    ],
    [listExportSchedules, () => ok({ schedules })],
    [
      getExportSchedule,
      ({ params }) => {
        const found = schedules.find(({ id }) => id === params.id);
        return found ? ok({ schedule: found }) : scheduleMissing();
      },
    ],
    [
      createExportSchedule,
      ({ body }) => {
        const wanted = body as Body<"createExportSchedule">;
        const twin = schedules.find(
          (one) =>
            one.exporterKey === wanted.exporterKey && one.destination?.id === wanted.destinationId,
        );
        if (twin) {
          return refuse(
            409,
            "CONFLICT",
            "transfer.schedule.duplicate",
            `The same export already exists under another name: ${twin.name}.`,
            { schedule: { id: twin.id, name: twin.name } },
          );
        }
        const made = schedule(`sch_${schedules.length + 1}`, wanted.name, {
          exporterKey: wanted.exporterKey,
          cadence: wanted.cadence,
          sendAtMinute: wanted.sendAtMinute ?? 120,
          dayOfWeek: wanted.dayOfWeek ?? null,
          dayOfMonth: wanted.dayOfMonth ?? null,
          format: wanted.format ?? "csv",
          destination: { id: wanted.destinationId, kind: "S3", label: "Warehouse bucket" },
        });
        schedules = [...schedules, made];
        return ok({ schedule: made }, 201);
      },
    ],
    [
      updateExportSchedule,
      ({ params, body }) => {
        const found = schedules.find(({ id }) => id === params.id);
        if (!found) return scheduleMissing();
        const { destinationId, isEnabled } = body as Partial<Body<"createExportSchedule">> & {
          isEnabled?: boolean;
        };
        if (isEnabled && found.disabledReason) {
          return refuse(
            409,
            "CONFLICT",
            "transfer.schedule.creator_lacks_right",
            "The person who made it no longer holds users.export here.",
          );
        }
        const next: Schedule = {
          ...found,
          ...(isEnabled !== undefined && { isEnabled }),
          ...(destinationId && {
            destination: { id: destinationId, kind: "S3", label: "Accounting archive" },
          }),
        };
        schedules = schedules.map((one) => (one.id === found.id ? next : one));
        return ok({ schedule: next });
      },
    ],
    [
      deleteExportSchedule,
      ({ params }) => {
        if (!schedules.some(({ id }) => id === params.id)) return scheduleMissing();
        schedules = schedules.filter(({ id }) => id !== params.id);
        return ok(null, 204);
      },
    ],
    [
      listExportScheduleRuns,
      ({ params }) =>
        schedules.some(({ id }) => id === params.id) ? ok({ runs: RUNS }) : scheduleMissing(),
    ],
  ];
}
