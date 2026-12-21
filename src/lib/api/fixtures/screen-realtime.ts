import { getRealtimeOverview } from "../generated/quarkino-operations.ts";
import type { Answer } from "../shapes.ts";
import { ok, type FixtureAnswer } from "./screen-answers.ts";

type Overview = Answer<"getRealtimeOverview">;
type Process = Overview["processes"][number];

const NONE = {
  droppedFeatureOff: 0,
  droppedSlowReader: 0,
  droppedStoreUnreachable: 0,
  laggingDisconnects: 0,
  published: 0,
  refusedPerPerson: 0,
  refusedPerProcess: 0,
};

/** Invented processes: counts only, as the real answer is. */
const processes: Process[] = [
  {
    id: "proc_a",
    host: "host-a",
    pid: 41,
    role: "api",
    current: true,
    startedAt: "2026-12-20T06:00:00.000Z",
    reportedAt: "2026-12-20T09:59:58.000Z",
    connections: 88,
    byTransport: { sse: 70, ws: 18 },
    topics: 90,
    byKind: [
      { kind: "kernel.inbox", subscriptions: 80 },
      { kind: "orders.status", subscriptions: 10 },
    ],
    queue: { events: 2, bytes: 1229, highWaterBytes: 40960 },
    redisConnections: 2,
    lastHour: {
      ...NONE,
      published: 5200,
      droppedSlowReader: 12,
      laggingDisconnects: 1,
      refusedPerPerson: 3,
    },
  },
  {
    id: "proc_b",
    host: "host-b",
    pid: 17,
    role: "api",
    current: false,
    startedAt: "2026-12-20T06:00:00.000Z",
    reportedAt: "2026-12-20T09:59:56.000Z",
    connections: 54,
    byTransport: { sse: 48, ws: 6 },
    topics: 55,
    byKind: [{ kind: "kernel.inbox", subscriptions: 51 }],
    queue: { events: 0, bytes: 0, highWaterBytes: 0 },
    redisConnections: 2,
    lastHour: { ...NONE, published: 3110 },
  },
  {
    id: "proc_c",
    host: "host-c",
    pid: 9,
    role: "worker",
    current: false,
    startedAt: "2026-12-20T06:00:00.000Z",
    reportedAt: "2026-12-20T09:59:59.000Z",
    connections: 0,
    byTransport: { sse: 0, ws: 0 },
    topics: 0,
    byKind: [],
    queue: { events: 0, bytes: 0, highWaterBytes: 0 },
    redisConnections: 1,
    lastHour: NONE,
  },
];

const overview: Overview = {
  enabled: true,
  complete: true,
  processes,
  totals: {
    processes: 3,
    connections: 142,
    byTransport: { sse: 118, ws: 24 },
    byKind: [
      { kind: "kernel.inbox", subscriptions: 131 },
      { kind: "orders.status", subscriptions: 10 },
    ],
    lastHour: {
      ...NONE,
      published: 8310,
      droppedSlowReader: 12,
      laggingDisconnects: 1,
      refusedPerPerson: 3,
    },
  },
  settings: {
    maxConnectionsPerUser: 5,
    maxConnectionsPerProcess: 2000,
    maxTopicsPerConnection: 50,
    heartbeatSeconds: 25,
    maxConnectionMinutes: 60,
    recheckSeconds: 60,
  },
};

export function realtimeAnswers(): FixtureAnswer[] {
  return [[getRealtimeOverview, () => ok(overview)]];
}
