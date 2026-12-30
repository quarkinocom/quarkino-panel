import {
  getSystemInfo,
  listSystemQueueFailedJobs,
  listSystemQueues,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Row } from "@/lib/api/shapes";
import { formatDate } from "@/lib/format";
import type {
  Chip,
  ListBinding,
  PageBinding,
  Reading,
  RecordBinding,
  TableBlockBinding,
} from "@/lib/pages/binding";

import { JobDialog } from "./JobDialog";
import { PointDialog } from "./PointDialog";
import { everyPoint, isStuck, KINDS, moduleTitle, type Job, type Point } from "./system";

type Info = Answer<"getSystemInfo">;
type Upgrade = NonNullable<Info["lastUpgrade"]>;
type Queue = Row<"listSystemQueues", "queues">;

const UPGRADES: Record<Upgrade["status"], Chip["tone"]> = {
  RUNNING: "info",
  COMPLETED: "success",
  FAILED: "danger",
  INTERRUPTED: "warning",
};

const day = (value: string | null | undefined, { locale }: Reading) =>
  value ? formatDate(value, { locale }) : null;

/**
 * The contract promises the counts, but a queue the backend could not count
 * still has a row: its figures are missing, drawn as a dash, rather than the
 * reason the whole block fails.
 */
const countsOf = (queue: Queue): Queue["counts"] | undefined => (queue as Partial<Queue>).counts;
const count = (queue: Queue, key: keyof Queue["counts"]) => countsOf(queue)?.[key] ?? null;

function stateOf(queue: Queue, { words }: Reading): Chip | null {
  if (queue.paused) return { label: words("queue.paused"), tone: "neutral" };
  // Before the failed ones, which have a column of their own.
  if (isStuck(queue)) return { label: words("queue.stuck"), tone: "warning" };
  // Without its counts, whether a queue flows is not known, and is not said.
  if (!countsOf(queue)) return null;
  return queue.counts.failed > 0
    ? { label: words("queue.failed", { count: queue.counts.failed }), tone: "danger" }
    : { label: words("queue.flowing"), tone: "success" };
}

const modules: TableBlockBinding<Info["modules"][number]> = {
  kind: "table",
  operation: getSystemInfo,
  pick: (info: Info) => info.modules,
  rowId: (one) => one.id,
  rowName: (one) => one.id,
  empty: "no-modules",
  columns: {
    m: { value: (one, { words }) => moduleTitle(one.id, words) },
    f: { value: (one) => one.features.map((key) => ({ label: key, tone: "neutral" as const })) },
  },
};

const queues: TableBlockBinding<Queue> = {
  kind: "table",
  operation: listSystemQueues,
  pick: (answer: Answer<"listSystemQueues">) => answer.queues,
  rowId: (queue) => queue.name,
  rowName: (queue) => queue.name,
  rowParams: ({ name }) => ({ queue: name }),
  empty: "no-queues",
  columns: {
    q: { value: (queue) => ({ title: queue.name, subtitle: queue.owner }) },
    w: { value: (queue) => count(queue, "waiting") },
    a: { value: (queue) => count(queue, "active") },
    d: { value: (queue) => count(queue, "delayed") },
    f: { value: (queue) => count(queue, "failed") },
    o: { value: (queue) => queue.oldestWaitingAt },
    s: { value: stateOf },
  },
};

const points: TableBlockBinding<Point> = {
  kind: "table",
  ...everyPoint,
  rowId: (point) => `${point.kind}/${point.id}`,
  rowName: (point) => point.id,
  empty: "no-points",
  columns: {
    id: { value: (point) => point.id },
    k: { value: ({ kind }, { words }) => ({ label: words(KINDS[kind]), tone: "info" }) },
    o: { value: (point) => point.owner },
    v: { value: (point) => point.since },
    s: {
      value: ({ stability }, { words }) => ({
        label: words(`stability.${stability}`),
        tone:
          stability === "stable" ? "success" : stability === "deprecated" ? "warning" : "neutral",
      }),
    },
  },
};

const overview: RecordBinding<Info> = {
  kind: "record",
  // Its one table is a part of what the tab says, and not what the tab holds.
  badges: { "build-and-modules": false },
  source: { operation: getSystemInfo },
  counts: {
    operation: listSystemQueues,
    pick: (answer: Answer<"listSystemQueues">) => ({ queues: answer.queues.length }),
  },
  // The page’s heading takes a string, so the version is isolated by hand:
  // right-to-left would read `2.0.0+trial.7` as `trial.7+2.0.0`.
  chips: ({ version }) => [{ label: `\u2068${version}\u2069`, tone: "info" }],
  blocks: {
    "build-and-modules.stats": {
      kind: "stats",
      items: {
        version: { value: (info: Info) => info.version },
        "pending-migrations": { value: (info: Info) => info.migrations.pending },
        "unknown-migrations": {
          value: (info: Info) => info.migrations.unknown,
          // What the figure means is said in its card, and warns once it is above zero.
          chip: (info: Info, { words }): Chip => ({
            label: words("unknown-note"),
            tone: info.migrations.unknown > 0 ? "warning" : "neutral",
          }),
        },
        "enabled-modules": { value: (info: Info) => info.modules.length },
      },
    },
    "build-and-modules.build": {
      kind: "fields",
      rows: {
        core: { value: (info: Info) => info.core },
        "project-build": { value: (info: Info) => info.build },
        commit: { value: (info: Info) => info.commit },
        "build-date": { value: (info: Info, reading) => day(info.buildDate, reading) },
        node: { value: (info: Info) => info.node },
        "last-migration": { value: (info: Info) => info.migrations.lastApplied },
      },
    },
    "build-and-modules.last-upgrade": {
      kind: "fields",
      rows: {
        status: {
          value: ({ lastUpgrade: last }: Info, { words }) =>
            last && { label: words(`upgrade.${last.status}`), tone: UPGRADES[last.status] },
        },
        from: { value: (info: Info) => info.lastUpgrade?.fromVersion },
        to: { value: (info: Info) => info.lastUpgrade?.toVersion },
        finished: { value: (info: Info, reading) => day(info.lastUpgrade?.finishedAt, reading) },
        notification: {
          value: ({ lastUpgrade: last }: Info, { words }) =>
            last?.notification && words(`notification.${last.notification}`),
        },
      },
    },
    "build-and-modules.modules-and-their-features": modules,
    "build-and-modules.deprecated": {
      kind: "callout",
      when: (info: Info) => info.deprecatedExtensionPoints.length > 0,
      values: (info: Info, { locale }) => ({
        points: new Intl.ListFormat(locale).format(
          info.deprecatedExtensionPoints.map(({ id }) => id),
        ),
      }),
    },
    "queues.background-queues": queues,
    "extension-points.catalogue-of-points": points,
  },
};

const failed: ListBinding<Job> = {
  kind: "list",
  operation: listSystemQueueFailedJobs,
  rowId: (job) => job.id,
  rowName: (job) => job.id,
  counts: [{ words: "count-failed" }],
  columns: {
    n: { value: (job) => ({ title: job.name, subtitle: job.id }) },
    a: { value: (job) => job.attempts },
    e: { value: (job) => job.error },
    f: { value: (job) => job.failedAt },
  },
};

export const binding: PageBinding = {
  views: { overview, failed },
  actions: {
    "what-was-composed-into-it": { when: (point: Point) => point.slot !== undefined },
  },
  dialogs: {
    retry: {
      kind: "confirm",
      values: ({ id }: Job) => ({ id }),
      request: ({ id }: Job) => ({ params: { jobId: id } }),
      overtaken: ["system.job_not_failed"],
    },
    job: { kind: "custom", Component: JobDialog },
    point: { kind: "custom", Component: PointDialog },
  },
};
