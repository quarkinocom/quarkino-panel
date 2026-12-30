import {
  createReportAnnotation,
  createReportSchedule,
  deleteReportAnnotation,
  deleteReportSchedule,
  drillThroughReport,
  exportReport,
  getReportRun,
  getReportSchedule,
  listReports,
  listReportScheduleRuns,
  listReportSchedules,
  replaceReportSchedule,
  runReport,
  setReportScheduleEnabled,
  updateReportAnnotation,
} from "../generated/quarkino-operations.ts";
import type { Answer, Body, Row } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer, type FixtureRequest } from "./screen-answers.ts";

type Report = Row<"listReports", "reports">;
type Result = Extract<Answer<"runReport">, { columns: unknown }>;
type Column = Result["columns"][number];
type Note = NonNullable<Result["annotations"]>[number];
type Schedule = Row<"listReportSchedules", "schedules">;
type Run = Row<"listReportScheduleRuns", "runs">;
type Actor = NonNullable<Note["author"]>;

const NOW = "2026-12-21T09:58:00.000Z";
const OPERATOR: Actor = {
  id: "usr_fixture",
  displayName: "Fixture Operator",
  avatarUrl: null,
  deleted: false,
};
const AMIR: Actor = { ...OPERATOR, id: "usr_amir", displayName: "Amir Kazemi" };

const money = (key: string, label: string): Column => ({
  key,
  label,
  type: "money",
  currencyKey: "currency",
});
const plain = (key: string, label: string, type: Column["type"] = "text"): Column => ({
  key,
  label,
  type,
});

const REPORTS: Report[] = [
  {
    key: "commerce.revenue_over_time",
    label: "Revenue over time",
    description: "Settled orders by period and currency.",
    category: "commerce",
    permission: "reports.revenue",
    defaultRangeDays: 90,
    granularities: ["day", "month", "quarter", "year"],
    filterSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        currency: {
          type: "string",
          label: "Currency",
          labelKey: "report.filter.currency",
          description: "Narrow to one currency.",
          descriptionKey: "report.filter.currency.description",
        },
      },
    },
    columns: [
      plain("period", "Period"),
      plain("orders", "Orders", "integer"),
      money("netMinor", "Net"),
      plain("currency", "Currency"),
    ],
    series: [{ key: "net", label: "Net", axis: "time", unit: "money", minorUnits: true }],
    alertMetrics: ["windowNetMinor", "windowOrders"],
    alertMetricLabels: [
      { key: "windowNetMinor", label: "Net revenue", labelKey: "report.metric.windowNetMinor" },
      { key: "windowOrders", label: "Orders", labelKey: "report.metric.windowOrders" },
    ],
    drillThrough: null,
    heavy: false,
    scoped: true,
    openPeriodTtlSeconds: 300,
  },
  {
    key: "commerce.tax_by_period",
    label: "VAT by period",
    labelKey: null,
    description: "Net and tax per period, per currency.",
    descriptionKey: null,
    category: "tax",
    permission: "tax.report",
    filterSchema: { type: "object", properties: {} },
    defaultRangeDays: 90,
    granularities: ["month"],
    columns: [
      plain("period", "Period"),
      plain("currency", "Currency"),
      plain("orders", "Orders", "integer"),
      money("netMinor", "Net"),
      money("taxMinor", "Tax"),
    ],
    series: [],
    alertMetrics: [],
    heavy: false,
    scoped: false,
    openPeriodTtlSeconds: 300,
  },
  {
    key: "commerce.best_sellers",
    label: "Best sellers",
    description: "What sold most in the window.",
    category: "commerce",
    permission: "reports.revenue",
    defaultRangeDays: 30,
    granularities: ["month"],
    filterSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        measure: {
          type: "string",
          label: "Ranked by",
          labelKey: "report.filter.measure",
          enum: ["units", "revenue"],
          options: [
            { value: "units", label: "Units sold", labelKey: "report.option.units" },
            { value: "revenue", label: "Revenue", labelKey: "report.option.revenue" },
          ],
          default: "units",
        },
        limit: {
          type: "integer",
          label: "Rows",
          labelKey: "report.filter.limit",
          minimum: 1,
          maximum: 200,
          default: 20,
        },
      },
    },
    columns: [
      plain("title", "Product"),
      plain("entryId", "Product id"),
      plain("orders", "Orders", "integer"),
      money("netMinor", "Net"),
      plain("currency", "Currency"),
    ],
    series: [{ key: "measure", label: "By product", axis: "category", unit: "number" }],
    alertMetrics: [],
    drillThrough: {
      keys: ["entryId", "currency"],
      measures: ["orders", "netMinor"],
      columns: [
        plain("orderNumber", "Order"),
        plain("paidAt", "Paid", "date"),
        money("netMinor", "Net"),
        { ...plain("email", "Customer email"), personal: true },
      ],
    },
    heavy: false,
    scoped: true,
    openPeriodTtlSeconds: 300,
  },
  {
    key: "people.customer_value",
    label: "Top customers",
    description: "Who spent most in the window.",
    category: "people",
    permission: "reports.customers",
    defaultRangeDays: 365,
    granularities: ["year"],
    filterSchema: { type: "object", additionalProperties: false, properties: {} },
    columns: [
      { ...plain("email", "Customer email"), personal: true },
      plain("orders", "Orders", "integer"),
      money("spentMinor", "Spent"),
      plain("currency", "Currency"),
    ],
    series: [],
    alertMetrics: [],
    drillThrough: null,
    heavy: true,
    scoped: false,
    openPeriodTtlSeconds: 3600,
  },
];

/** The catalogue's own headings, in its order. */
const CATEGORIES = [
  { key: "commerce", label: "Sales", labelKey: "report.category.commerce" },
  { key: "tax", label: "Tax", labelKey: "report.category.tax" },
  { key: "people", label: "Customers", labelKey: "report.category.people" },
];

/** Settled in more currencies than one. */
const VAT_REPORT = "commerce.tax_by_period";
const VAT = [
  { period: "2026-11", currency: "AED", orders: 12, netMinor: 920_000, taxMinor: 46_000 },
  { period: "2026-12", currency: "EUR", orders: 41, netMinor: 740_000, taxMinor: 140_600 },
];

const MONTHS = [
  { period: "2026-10", orders: 118, netMinor: 940_000, currency: "EUR" },
  { period: "2026-11", orders: 131, netMinor: 1_020_000, currency: "EUR" },
  { period: "2026-12", orders: 164, netMinor: 1_310_000, currency: "EUR" },
];
const PRODUCTS = [
  { title: "Walnut desk", entryId: "ent_desk", orders: 41, netMinor: 820_000, currency: "EUR" },
  { title: "Oak chair", entryId: "ent_chair", orders: 33, netMinor: 264_000, currency: "EUR" },
  // Deleted since: its figure is still right, and nothing says whose orders they were.
  { title: null, entryId: null, orders: 2, netMinor: 9_000, currency: "EUR" },
];
const CUSTOMERS = [
  { email: "negar@example.com", orders: 12, spentMinor: 410_000, currency: "EUR" },
  { email: "amir@example.com", orders: 7, spentMinor: 188_000, currency: "EUR" },
];

const seedNotes = (): Note[] => [
  {
    id: "rem_1",
    reportKey: "commerce.revenue_over_time",
    granularity: "month",
    periodStart: "2026-12-01",
    periodEnd: "2026-12-31",
    body: "Yalda sale from 16 December.",
    author: OPERATOR,
    authorId: OPERATOR.id,
    isPinned: true,
    parentId: null,
    threadRootId: null,
    mentionsNotDelivered: [],
    createdAt: "2026-12-18T08:00:00.000Z",
    updatedAt: "2026-12-18T08:00:00.000Z",
  },
  {
    id: "rem_2",
    reportKey: "commerce.revenue_over_time",
    granularity: "month",
    periodStart: "2026-11-01",
    periodEnd: "2026-11-30",
    body: "The card gateway was down for a day.",
    author: AMIR,
    authorId: AMIR.id,
    isPinned: false,
    parentId: null,
    threadRootId: null,
    mentionsNotDelivered: [],
    createdAt: "2026-12-02T08:00:00.000Z",
    updatedAt: "2026-12-02T08:00:00.000Z",
  },
];

const LOST_RIGHT = "transfer.schedule.reason.creator_lost_right";
/** The organisation the operator acts in, and one more they may read. */
const HERE = { id: "org_ws-north", name: "North" };
const SOUTH = { id: "org_ws-south", name: "South" };

const seedSchedules = (): Schedule[] => [
  {
    id: "rsc_weekly",
    name: "Weekly revenue",
    reportKey: "commerce.revenue_over_time",
    cadence: "WEEKLY",
    dayOfWeek: 1,
    dayOfMonth: null,
    sendAtMinute: 360,
    rangeDays: 7,
    granularity: "day",
    calendar: null,
    filters: { currency: "EUR" },
    organization: HERE,
    format: "CSV",
    isEnabled: true,
    nextRunAt: "2026-12-28T02:30:00.000Z",
    lastRunAt: "2026-12-21T02:30:00.000Z",
    lastRun: {
      status: "SENT",
      finishedAt: "2026-12-21T02:31:00.000Z",
      errorKey: null,
      reason: null,
      delivered: 1,
      refused: 0,
    },
    disabledAt: null,
    disabledReason: null,
    createdById: OPERATOR.id,
    createdBy: OPERATOR,
    recipients: [{ userId: "usr_amir", email: "amir@example.com" }],
    anomalyRule: {
      metric: "windowNetMinor",
      comparison: "previous_period",
      band: { belowPercent: 20 },
      reAlert: "once_until_recovered",
    },
  },
  {
    id: "rsc_monthly",
    name: "Best sellers for buying",
    reportKey: "commerce.best_sellers",
    cadence: "MONTHLY",
    dayOfWeek: null,
    dayOfMonth: 1,
    sendAtMinute: 480,
    rangeDays: 30,
    granularity: null,
    calendar: null,
    filters: {},
    format: "XLSX",
    isEnabled: false,
    nextRunAt: "2027-01-01T04:30:00.000Z",
    lastRunAt: null,
    // A skipped firing leaves `lastRunAt` alone, and is still the last run.
    lastRun: {
      status: "SKIPPED",
      finishedAt: "2026-12-01T04:30:00.000Z",
      errorKey: "report_schedule.run_skipped",
      reason: "its creator may no longer run this report",
      delivered: 0,
      refused: 1,
    },
    disabledAt: "2026-12-10T04:30:00.000Z",
    disabledReason: "its creator may no longer run this report",
    disabledReasonKey: LOST_RIGHT,
    disabledReasonParams: { permission: "catalog.report" },
    organization: HERE,
    createdById: AMIR.id,
    createdBy: AMIR,
    recipients: [{ userId: "usr_amir", email: "amir@example.com" }],
    anomalyRule: null,
  },
  {
    id: "rsc_south",
    name: "Monthly VAT",
    reportKey: VAT_REPORT,
    cadence: "MONTHLY",
    dayOfWeek: null,
    dayOfMonth: 1,
    sendAtMinute: 420,
    rangeDays: 30,
    granularity: null,
    calendar: null,
    filters: {},
    format: "CSV",
    isEnabled: true,
    nextRunAt: "2027-01-01T03:30:00.000Z",
    lastRunAt: null,
    lastRun: null,
    disabledAt: null,
    disabledReason: null,
    organization: SOUTH,
    createdById: AMIR.id,
    createdBy: AMIR,
    recipients: [{ userId: "usr_amir", email: "amir@example.com" }],
    anomalyRule: null,
  },
];

const RUNS: Run[] = [
  {
    id: "rsr_2",
    dueAt: "2026-12-21T02:30:00.000Z",
    startedAt: "2026-12-21T02:30:04.000Z",
    finishedAt: "2026-12-21T02:30:21.000Z",
    status: "PARTIAL",
    delivered: 1,
    refused: 1,
    reason: "amir@example.com may not run this report",
  },
  {
    id: "rsr_1",
    dueAt: "2026-12-14T02:30:00.000Z",
    startedAt: "2026-12-14T02:30:03.000Z",
    finishedAt: "2026-12-14T02:30:18.000Z",
    status: "SENT",
    delivered: 2,
    refused: 0,
    reason: null,
  },
];

const noReport = () =>
  refuse(404, "NOT_FOUND", "report.unknown_report", "There is no such report.");
const noSchedule = () =>
  refuse(404, "NOT_FOUND", "report_schedule.not_found", "There is no such schedule.");
const noNote = () => refuse(404, "NOT_FOUND", "remark.not_found", "There is no such note.");
const gone = () => ok(null, 204);

type Refusal = ReturnType<typeof refuse>;
const isRefusal = (value: Schedule | Refusal): value is Refusal => "body" in value;

/** A short link's page asks for this one by its key; the list of reports is short without it. */
const CAMPAIGNS = {
  key: "links.short_link_campaigns",
  label: "Short-link campaigns",
  columns: [
    { key: "key", label: "Short link", type: "text" },
    { key: "campaign", label: "Campaign", type: "text" },
    { key: "clicks", label: "Clicks", type: "integer" },
  ],
} satisfies Pick<Result, "key" | "label" | "columns">;

const campaigns = ({ query }: FixtureRequest): Result => {
  const rows = [
    { campaign: "instagram", clicks: 31 },
    { campaign: "", clicks: 14 },
    { campaign: "(other)", clicks: 6 },
  ].map((row) => ({ key: query.key ?? "spring", ...row }));
  return {
    ...CAMPAIGNS,
    calendar: "gregory",
    timeZone: "UTC",
    granularity: "day",
    filters: { key: query.key },
    window: { from: query.from ?? "2026-12-01", to: query.to ?? "2026-12-30" },
    rowCount: rows.length,
    rows,
    page: 1,
    pageSize: 20,
    total: rows.length,
    series: [],
    meta: {},
    cache: { cached: false, cachedAt: NOW, ageSeconds: 0, periodClosed: false, ttlSeconds: 900 },
  };
};

export function reportAnswers(): FixtureAnswer[] {
  let notes = seedNotes();
  let schedules = seedSchedules();
  /** How often the one background run has been asked after. */
  let asked = 0;

  const reportOf = (key: string | undefined) => REPORTS.find((one) => one.key === key);

  const result = (report: Report, { query }: FixtureRequest, whole = false): Result => {
    const revenue = report.key === "commerce.revenue_over_time";
    const all: Result["rows"] = revenue
      ? MONTHS
      : report.key === "commerce.best_sellers"
        ? PRODUCTS
        : report.key === VAT_REPORT
          ? VAT
          : CUSTOMERS;
    const page = Number(query.page ?? 1);
    const pageSize = Number(query.pageSize ?? 20);
    const fresh = query.refresh === "hard";
    const compared = revenue && query.compare !== undefined && query.compare !== "none";
    return {
      key: report.key!,
      label: report.label!,
      columns: report.columns!,
      calendar: query.calendar ?? "gregory",
      timeZone: "Asia/Tehran",
      granularity: "month",
      filters: {},
      window: { from: query.from ?? "2026-10-01", to: query.to ?? "2026-12-21" },
      rowCount: all.length,
      rows: whole ? all : all.slice((page - 1) * pageSize, page * pageSize),
      ...(!whole && { page, pageSize, total: all.length }),
      series: revenue
        ? [
            {
              ...report.series![0],
              currency: "EUR",
              points: MONTHS.map(({ period, netMinor }) => ({ t: period, v: netMinor })),
            },
          ]
        : report.key === "commerce.best_sellers"
          ? [
              {
                ...report.series![0],
                points: PRODUCTS.map(({ title, orders }) => ({ t: title ?? "—", v: orders })),
              },
            ]
          : [],
      meta: revenue
        ? {
            seriesCurrency: "EUR",
            windowCurrency: "EUR",
            windowNetMinor: 3_270_000,
            windowOrders: 413,
            discretionaryDiscountNote: "Discretionary discounts are part of the coupon figure.",
          }
        : {},
      ...(report.key === VAT_REPORT && {
        totalsByCurrency: VAT.map(({ currency, netMinor, taxMinor }) => ({
          currency,
          netMinor,
          taxMinor,
          undatedRefundedMinor: 0,
        })),
      }),
      ...(compared && {
        comparison: {
          mode: query.compare,
          window: { from: "2026-07-11", to: "2026-09-30" },
          deltas: [
            {
              key: "windowNetMinor",
              current: 3_270_000,
              previous: 3_000_000,
              delta: 270_000,
              percent: 9,
            },
            { key: "windowOrders", current: 413, previous: 0, delta: 413, percent: null },
          ],
          series: [
            {
              ...report.series![0],
              currency: "EUR",
              points: [
                { t: "2026-07", v: 980_000 },
                { t: "2026-08", v: 1_000_000 },
                { t: "2026-09", v: 1_020_000 },
              ],
            },
          ],
        },
      }),
      ...(!whole && { annotations: notes.filter(({ reportKey }) => reportKey === report.key) }),
      cache: {
        cached: !fresh,
        cachedAt: fresh ? NOW : "2026-12-21T09:40:00.000Z",
        ageSeconds: fresh ? 0 : 1080,
        ttlSeconds: 300,
        periodClosed: false,
      },
    };
  };

  /** The parts of a schedule a body gives, checked the way the server checks them. */
  const scheduled = (
    body: Readonly<Record<string, unknown>>,
    keep: Schedule,
  ): Schedule | Refusal => {
    const given = body as unknown as Body<"createReportSchedule">;
    const report = reportOf(given.reportKey);
    if (!report) return noReport();
    if (given.granularity && !report.granularities!.includes(given.granularity)) {
      return refuse(
        400,
        "BAD_REQUEST",
        "report_schedule.unsupported_granularity",
        "This report cannot group that way.",
      );
    }
    if (schedules.some(({ id, name }) => id !== keep.id && name === given.name)) {
      const twin = schedules.find(({ name }) => name === given.name)!;
      return refuse(409, "CONFLICT", "report_schedule.duplicate", "There is such a schedule.", {
        schedule: { id: twin.id, name: twin.name },
      });
    }
    if (given.recipientIds.includes("usr_reza")) {
      const name = "Reza Akbari";
      return refuse(
        400,
        "BAD_REQUEST",
        "report_schedule.recipient_not_permitted",
        `${name} may not run this report.`,
        { recipients: [{ userId: "usr_reza", name }] },
      );
    }
    const { recipientIds, ...own } = given;
    return {
      ...keep,
      dayOfMonth: null,
      dayOfWeek: null,
      rangeDays: null,
      granularity: null,
      calendar: null,
      filters: {},
      sendAtMinute: 360,
      format: "CSV",
      anomalyRule: null,
      ...own,
      recipients: recipientIds.map((userId) => ({
        userId,
        email: `${userId.replace("usr_", "")}@example.com`,
      })),
    };
  };
  return [
    [listReports, () => ok({ reports: REPORTS, categories: CATEGORIES })],
    [
      getReportRun,
      ({ params, query, body, locale }) => {
        if (params.id !== "run_1")
          return refuse(404, "NOT_FOUND", "report.run_not_found", "There is no such run.");
        asked += 1;
        const report = REPORTS[2]!;
        if (asked < 2) return ok({ id: "run_1", key: report.key, status: "running" });
        return ok({
          id: "run_1",
          key: report.key,
          status: "ready",
          result: result(report, { params, query, body, locale }, true),
        });
      },
    ],
    [
      drillThroughReport,
      (request) => {
        const report = reportOf(request.params.key);
        if (!report?.drillThrough) return noReport();
        const { query } = request;
        const cell = { entryId: query["cell.entryId"], currency: query["cell.currency"] };
        const about = { key: report.key, measure: query.measure, asAt: query.at, cell };
        const product = PRODUCTS.find(({ entryId }) => entryId === cell.entryId);
        if (product?.entryId === "ent_chair") {
          return ok({
            ...about,
            reconstructed: false,
            reason: "figures_disagree",
            note: "The figures have moved.",
          });
        }
        const page = Number(query.page ?? 1);
        const pageSize = Number(query.pageSize ?? 20);
        const records = Array.from({ length: product?.orders ?? 0 }, (_, index) => ({
          orderNumber: `Q-${1000 + index}`,
          paidAt: "2026-12-20T10:00:00.000Z",
          netMinor: 20_000,
          currency: "EUR",
          email: "negar@example.com",
        }));
        return ok({
          ...about,
          reconstructed: true,
          value: product?.orders ?? 0,
          columns: report.drillThrough.columns,
          records: records.slice((page - 1) * pageSize, page * pageSize),
          total: records.length,
          page,
          pageSize,
        });
      },
    ],
    [
      runReport,
      (request) => {
        if (request.params.key === CAMPAIGNS.key) return ok(campaigns(request));
        const report = reportOf(request.params.key);
        if (!report) return noReport();
        const { from, to } = request.query;
        if (from && to && from > to) {
          return {
            ok: false,
            status: 422,
            body: {
              error: {
                code: "VALIDATION_ERROR",
                key: "report.window_reversed",
                message: "The window starts after it ends.",
                details: { fields: { from: "The window starts after it ends." } },
              },
            },
          };
        }
        if (report.heavy) {
          return ok({ handle: { id: "run_1", key: report.key, status: "queued" } }, 202);
        }
        return ok(result(report, request));
      },
    ],
    [
      exportReport,
      ({ params, body }) => {
        const report = reportOf(params.key);
        if (!report) return noReport();
        const personal = report.columns!.filter((one) => one.personal).map(({ key }) => key);
        if (!body.reason && (body.columns as string[]).some((key) => personal.includes(key))) {
          return refuse(400, "BAD_REQUEST", "transfer.reason_required", "Say why it is needed.");
        }
        return ok({ job: { id: "job_report", status: "waiting", progress: 0 } }, 202);
      },
    ],
    [
      createReportAnnotation,
      ({ params, body }) => {
        if (!reportOf(params.key)) return noReport();
        const annotation: Note = {
          ...(body as Body<"createReportAnnotation">),
          id: `rem_${notes.length + 1}`,
          reportKey: params.key,
          author: OPERATOR,
          authorId: OPERATOR.id,
          mentionsNotDelivered: [],
          parentId: null,
          threadRootId: null,
          createdAt: NOW,
          updatedAt: NOW,
        };
        notes = [annotation, ...notes];
        return ok({ annotation }, 201);
      },
    ],
    [
      updateReportAnnotation,
      ({ params, body }) => {
        const found = notes.find(({ id }) => id === params.id);
        if (!found) return noNote();
        const annotation = { ...found, ...body, updatedAt: NOW };
        notes = notes.map((one) => (one === found ? annotation : one));
        return ok({ annotation });
      },
    ],
    [
      deleteReportAnnotation,
      ({ params }) => {
        if (!notes.some(({ id }) => id === params.id)) return noNote();
        notes = notes.filter(({ id }) => id !== params.id);
        return gone();
      },
    ],
    [listReportSchedules, (request) => paged("schedules", schedules, request)],
    [
      listReportScheduleRuns,
      (request) => paged("runs", request.params.id === "rsc_weekly" ? RUNS : [], request),
    ],
    [
      getReportSchedule,
      ({ params }) => {
        const schedule = schedules.find(({ id }) => id === params.id);
        return schedule ? ok({ schedule }) : noSchedule();
      },
    ],
    [
      createReportSchedule,
      ({ body }) => {
        const schedule = scheduled(body, {
          id: `rsc_${schedules.length + 1}`,
          isEnabled: true,
          nextRunAt: "2026-12-28T02:30:00.000Z",
          lastRunAt: null,
          lastRun: null,
          disabledAt: null,
          disabledReason: null,
          createdById: OPERATOR.id,
          createdBy: OPERATOR,
        });
        if (isRefusal(schedule)) return schedule;
        schedules = [schedule, ...schedules];
        return ok({ schedule }, 201);
      },
    ],
    [
      replaceReportSchedule,
      ({ params, body }) => {
        const found = schedules.find(({ id }) => id === params.id);
        if (!found) return noSchedule();
        const schedule = scheduled(body, found);
        if (isRefusal(schedule)) return schedule;
        schedules = schedules.map((one) => (one === found ? schedule : one));
        return ok({ schedule });
      },
    ],
    [
      setReportScheduleEnabled,
      ({ params, body }) => {
        const found = schedules.find(({ id }) => id === params.id);
        if (!found) return noSchedule();
        const isEnabled = body.enabled === true;
        if (isEnabled && found.disabledReasonKey === LOST_RIGHT) {
          return refuse(
            409,
            "CONFLICT",
            "report_schedule.creator_lacks_right",
            "They no longer hold catalog.report here. Somebody who holds it must make a new one.",
          );
        }
        const schedule: Schedule = {
          ...found,
          isEnabled,
          disabledAt: isEnabled ? null : NOW,
          disabledReason: isEnabled ? null : "switched off by an operator",
        };
        schedules = schedules.map((one) => (one === found ? schedule : one));
        return ok({ schedule });
      },
    ],
    [
      deleteReportSchedule,
      ({ params }) => {
        if (!schedules.some(({ id }) => id === params.id)) return noSchedule();
        schedules = schedules.filter(({ id }) => id !== params.id);
        return gone();
      },
    ],
  ];
}
