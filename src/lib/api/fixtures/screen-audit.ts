import {
  getSupportVisit,
  listAuditLogs,
  listSupportVisits,
} from "../generated/quarkino-operations.ts";
import type { Row } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Entry = Row<"listAuditLogs", "logs">;
type Visit = Row<"listSupportVisits", "visits">;
type Act = Row<"getSupportVisit", "actions">;
type Actor = NonNullable<Entry["actor"]>;

const actor = (id: string, displayName: string, deleted = false): Actor => ({
  id,
  displayName,
  avatarUrl: null,
  deleted,
});

const MARYAM = actor("usr_maryam", "Maryam Hosseini");
const NEGAR = actor("usr_negar", "Negar Rezaei");

/** As the server words them, in the request's language. An action it has no words for is its key. */
const ACTION_LABELS: Record<string, string> = {
  "role.capabilities_change": "Changed what a role may do",
  "ip_block.lift": "Lifted an address block",
  "setting.update": "Changed a setting",
  "export.request": "Asked for an export",
};

const entry = (id: string, action: string, targetType: string, who: Actor | null, at: string) => ({
  id,
  action,
  actionLabel: ACTION_LABELS[action] ?? action,
  actionLabelKey: ACTION_LABELS[action] ? `audit.action.${action}` : null,
  targetType,
  targetId: `${targetType}_1`,
  actor: who,
  actorId: who?.id ?? null,
  createdAt: at,
  metadata: {},
});

const ENTRIES: Entry[] = [
  entry("aud_1", "role.capabilities_change", "role", NEGAR, "2026-12-20T10:42:00.000Z"),
  entry("aud_2", "ip_block.lift", "ip_block", MARYAM, "2026-12-20T09:15:00.000Z"),
  {
    ...entry(
      "aud_3",
      "setting.update",
      "setting",
      actor("usr_gone", "Former member", true),
      "2026-12-19T09:15:00.000Z",
    ),
  },
  {
    ...entry("aud_4", "export.request", "export", null, "2026-12-18T09:15:00.000Z"),
    actorId: "svc_ledger",
  },
];

const visit = (id: string, more: Partial<Visit>): Visit => ({
  visitId: id,
  operator: MARYAM,
  subject: actor("usr_sara", "Sara Mohammadi"),
  kind: "write",
  live: false,
  startedAt: "2026-12-20T08:45:00.000Z",
  endedAt: "2026-12-20T08:52:00.000Z",
  actionCount: 3,
  recording: { actions: true, reads: false, note: "Acts are recorded; reads are counted only." },
  volume: {
    requestCount: 21,
    recordsRead: 56,
    personalRecordsRead: 20,
    distinctModels: 4,
    durationMs: 420000,
  },
  ...more,
});

const VISITS: Visit[] = [
  visit("vis_1", {}),
  visit("vis_2", {
    kind: "readonly",
    live: true,
    endedAt: null,
    actionCount: 0,
    volume: null,
    startedAt: "2026-12-20T08:40:00.000Z",
  }),
];

const ACTS: Act[] = [
  {
    id: "act_1",
    action: "user.update",
    targetType: "user",
    targetId: "usr_sara",
    at: "2026-12-20T08:46:00.000Z",
    metadata: {},
  },
  {
    id: "act_2",
    action: "address.delete",
    targetType: "address",
    targetId: "adr_2",
    at: "2026-12-20T08:48:00.000Z",
    metadata: {},
  },
  {
    id: "act_3",
    action: "user.update",
    targetType: "user",
    targetId: null,
    at: "2026-12-20T08:50:00.000Z",
    metadata: {},
  },
];

export function auditAnswers(): FixtureAnswer[] {
  return [
    [listAuditLogs, (request) => paged("logs", ENTRIES, request)],
    [listSupportVisits, (request) => paged("visits", VISITS, request)],
    [
      getSupportVisit,
      (request) => {
        const found = VISITS.find(({ visitId }) => visitId === request.params.visitId);
        if (!found) {
          return refuse(404, "NOT_FOUND", "audit.visit_not_found", "There is no such visit.");
        }
        const page = paged("actions", found.visitId === "vis_1" ? ACTS : [], request);
        return ok({ ...(page.body as object), visit: found });
      },
    ],
  ];
}
