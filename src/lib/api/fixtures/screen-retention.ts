import {
  dryRunRetention,
  getRetentionReport,
  purgeRetentionNow,
} from "../generated/quarkino-operations.ts";
import type { Answer } from "../shapes.ts";
import { ok, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Report = Answer<"getRetentionReport">;
type Dry = Answer<"dryRunRetention">;

const notCovered: Report["notCovered"] = [
  {
    key: "generated-files",
    title: "Generated export files",
    detail: "Files are deleted on their own clock; their rows stay.",
  },
  {
    key: "count-bounded",
    title: "Count-bounded tables",
    detail: "The cap is applied by the writing code; there is no cutoff.",
  },
];

const report: Report = {
  rows: [
    {
      model: "LoginAttempt",
      owner: "kernel",
      job: "security-retention",
      windowDays: 180,
      settingKey: "security_log_retention_days",
      lastRun: { at: "2026-12-20T03:00:00.000Z", deleted: 412 },
    },
    {
      model: "EntryVisit",
      owner: "kernel",
      job: "entry_visits",
      windowDays: 90,
      settingKey: "visit_retention_days",
      lastRun: { at: "2026-12-20T03:00:00.000Z", deleted: null },
    },
    {
      model: "OtpToken",
      owner: "kernel",
      job: null,
      windowDays: 7,
      settingKey: null,
      lastRun: null,
    },
  ],
  notCovered,
};

const dry: Dry = {
  runAt: "2026-12-20T11:42:00.000Z",
  totalRows: 48210,
  rows: [
    {
      model: "LoginAttempt",
      owner: "kernel",
      job: "security-retention",
      windowDays: 180,
      cutoff: "2026-06-22T00:00:00.000Z",
      count: 420,
      cascaded: null,
      cascadedBy: [],
      reason: null,
      sample: ["sample-id-1", "sample-id-2"],
      sampleTruncated: false,
    },
    {
      model: "EntryVisit",
      owner: "kernel",
      job: "entry_visits",
      windowDays: 90,
      cutoff: "2026-09-20T00:00:00.000Z",
      count: 46480,
      cascaded: null,
      cascadedBy: [],
      reason: null,
      sample: ["sample-id-3", "sample-id-4"],
      sampleTruncated: true,
    },
    {
      model: "RefreshToken",
      owner: "kernel",
      job: null,
      windowDays: null,
      cutoff: null,
      count: null,
      cascaded: 1310,
      cascadedBy: ["account-deletion"],
      reason: "Deleted with the accounts they belong to",
      sample: [],
      sampleTruncated: false,
    },
  ],
  notCovered,
};

type Purged = Answer<"purgeRetentionNow">;

/** What a purge run now deletes: the preview's own rows, by their own jobs. */
const purged = (): Purged => {
  const rows = dry.rows.flatMap((row) =>
    row.job && row.windowDays !== null && row.cutoff
      ? [
          {
            key: row.job,
            model: row.model,
            windowDays: row.windowDays,
            cutoff: row.cutoff,
            deleted: row.count ?? 0,
          },
        ]
      : [],
  );
  return {
    startedAt: "2026-12-21T09:58:00.000Z",
    finishedAt: "2026-12-21T09:58:04.000Z",
    totalDeleted: rows.reduce((sum, row) => sum + row.deleted, 0),
    rows,
  };
};

export function retentionAnswers(): FixtureAnswer[] {
  // The fixture keeps the lock after one purge, so a second press shows the
  // refusal an operator meets when the schedule's own purge is running.
  let locked = false;
  return [
    [getRetentionReport, () => ok(report)],
    [dryRunRetention, () => ok(dry)],
    [
      purgeRetentionNow,
      () => {
        if (locked) {
          return refuse(409, "CONFLICT", "retention.purge_running", "A purge is already running.");
        }
        locked = true;
        return ok(purged());
      },
    ],
  ];
}
