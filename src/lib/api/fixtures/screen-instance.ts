import {
  getSystemInfo,
  listSystemExtensionPoints,
  listSystemQueueFailedJobs,
  listSystemQueues,
  retrySystemQueueFailedJob,
} from "../generated/quarkino-operations.ts";
import type { Answer, Row } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Queue = Row<"listSystemQueues", "queues">;
type Job = Row<"listSystemQueueFailedJobs", "jobs">;
type Point = Row<"listSystemExtensionPoints", "points">;

const INFO: Answer<"getSystemInfo"> = {
  version: "2.0.0+trial.7",
  core: "2.0.0",
  build: "trial.7",
  commit: "3f9a1c2",
  buildDate: "2026-09-14T08:20:00.000Z",
  node: "24.8.0",
  migrations: { lastApplied: "20260912_add_reminders", pending: 0, unknown: 0, failed: 0 },
  lastUpgrade: {
    status: "COMPLETED",
    fromVersion: "1.9.2",
    toVersion: "2.0.0",
    startedAt: "2026-09-14T09:00:00.000Z",
    finishedAt: "2026-09-14T09:02:10.000Z",
    failedPhase: null,
    failedMigration: null,
    notification: "delivered",
  },
  modules: [
    { id: "kernel", features: ["auth", "settings"] },
    { id: "commerce", features: ["catalog", "cart", "checkout"] },
  ],
  deprecatedExtensionPoints: [
    {
      id: "commerce.priceRules",
      kind: "slot",
      deprecatedIn: "2.0.0",
      replacement: "commerce.priceAdjusters",
      uses: 1,
      by: ["trial"],
    },
  ],
};

const point = (id: string, kind: Point["kind"], more: Partial<Point> = {}): Point => ({
  id,
  kind,
  owner: id.split(".")[0]!,
  stability: "stable",
  since: "2.0.0",
  deprecatedIn: null,
  replacement: null,
  ...more,
});

const EXTENSIONS: Answer<"listSystemExtensionPoints"> = {
  points: [
    point("kernel.navItems", "slot"),
    point("commerce.priceRules", "slot", {
      stability: "deprecated",
      deprecatedIn: "2.0.0",
      replacement: "commerce.priceAdjusters",
    }),
    point("order.placed", "event", { owner: "commerce" }),
    point("search.query", "filter", { owner: "kernel", stability: "experimental" }),
  ],
  slots: [
    {
      slot: "navItems",
      status: "open",
      entry: "NavItemPlacement",
      definedIn: "src/services/admin-nav/define.ts",
      task: "M72 T72.2",
      entries: [
        { key: "system.instance", owner: "kernel" },
        { key: "commerce.orders", owner: "commerce" },
      ],
    },
    {
      slot: "priceRules",
      status: "open",
      entry: "PriceRule",
      definedIn: "src/modules/commerce/price-rules.ts",
      task: "M76 T76.2",
      entries: [],
    },
  ],
};

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

export function instanceAnswers(): FixtureAnswer[] {
  let jobs: Job[] = [
    {
      id: "4182",
      name: "export.orders",
      attempts: 3,
      createdAt: ago(190),
      failedAt: ago(180),
      error: "ENOSPC: no space left on device",
    },
  ];
  const queue = (
    name: string,
    owner: string,
    [waiting, active, delayed]: [number, number, number],
    more: Partial<Queue> = {},
  ): Queue => ({
    name,
    owner,
    paused: false,
    oldestWaitingAt: null,
    counts: { waiting, active, delayed, failed: name === "exports" ? jobs.length : 0 },
    ...more,
  });
  const queues = (): Queue[] => [
    queue("notifications", "kernel", [12, 2, 40], { oldestWaitingAt: ago(0.1) }),
    queue("exports", "kernel", [0, 0, 0]),
    queue("media-renditions", "kernel", [380, 0, 0], { oldestWaitingAt: ago(22) }),
    queue("reminders", "commerce", [0, 0, 4], { paused: true }),
  ];
  const missing = () => refuse(404, "NOT_FOUND", "system.queue_not_found", "No such queue.");

  return [
    [getSystemInfo, () => ok(INFO)],
    [listSystemQueues, () => ok({ queues: queues() })],
    [
      listSystemQueueFailedJobs,
      (request) =>
        queues().some(({ name }) => name === request.params.queue)
          ? paged("jobs", request.params.queue === "exports" ? jobs : [], request)
          : missing(),
    ],
    [
      retrySystemQueueFailedJob,
      ({ params }) => {
        const job = jobs.find(({ id }) => id === params.jobId);
        if (!job) return missing();
        jobs = jobs.filter((one) => one !== job);
        return ok({ job }, 202);
      },
    ],
    [listSystemExtensionPoints, () => ok(EXTENSIONS)],
  ];
}
