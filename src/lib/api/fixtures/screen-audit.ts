import {
  getAuditLog,
  getSupportVisit,
  listAuditActions,
  listAuditLogs,
  listSupportVisits,
} from "../generated/quarkino-operations.ts";
import type { Answer, Row } from "../shapes.ts";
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
  "user.address_delete": "User address delete",
  "user.update": "Changed an account",
  "address.delete": "Deleted an address",
  "media.deleted": "Media deleted",
  "entry_row.write": "Page row write",
};

const labelled = (action: string) => ({
  action,
  actionLabel: ACTION_LABELS[action] ?? action,
  actionLabelKey: ACTION_LABELS[action] ? `audit.action.${action}` : null,
});

const entry = (id: string, action: string, targetType: string, who: Actor | null, at: string) => ({
  id,
  ...labelled(action),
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
  // Done by an operator in somebody's place.
  {
    ...entry(
      "aud_5",
      "user.address_delete",
      "address",
      actor("usr_hossein", "Hossein Moradi"),
      "2026-12-17T08:50:00.000Z",
    ),
    impersonatorId: MARYAM.id,
    impersonator: MARYAM,
  },
  {
    ...entry("aud_6", "media.deleted", "asset", null, "2026-12-16T04:00:00.000Z"),
    metadata: { cause: "purge", mimeType: "application/pdf", sizeBytes: 480_000 },
  },
  {
    ...entry("aud_7", "entry_row.write", "entry", NEGAR, "2026-12-15T10:10:00.000Z"),
    metadata: {
      operation: "delete",
      rowId: "row_1",
      shape: "half_half",
      sortOrder: 2,
      destroyed: [
        { blockTypeId: "text", column: 0, sortOrder: 0, data: { body: "Hello" } },
        { blockTypeId: "image", column: 1, sortOrder: 0, data: {} },
      ],
    },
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
    ...labelled("user.update"),
    targetType: "user",
    targetId: "usr_sara",
    at: "2026-12-20T08:46:00.000Z",
    metadata: {},
  },
  {
    id: "act_2",
    ...labelled("address.delete"),
    targetType: "address",
    targetId: "adr_2",
    at: "2026-12-20T08:48:00.000Z",
    metadata: {},
  },
  {
    id: "act_3",
    ...labelled("user.update"),
    targetType: "user",
    targetId: null,
    at: "2026-12-20T08:50:00.000Z",
    metadata: {},
  },
];

export function auditAnswers(): FixtureAnswer[] {
  return [
    [listAuditLogs, (request) => paged("logs", ENTRIES, request)],
    [
      listAuditActions,
      () =>
        ok({
          actions: Object.keys(ACTION_LABELS).toSorted(),
          actionLabels: Object.keys(ACTION_LABELS).toSorted().map(labelled),
          targetTypes: ["address", "asset", "entry", "ip_block", "role", "setting"],
        }),
    ],
    [
      getAuditLog,
      ({ params }) => {
        const act = ACTS.find(({ id }) => id === params.id);
        const found =
          ENTRIES.find(({ id }) => id === params.id) ??
          (act && {
            ...entry(
              act.id,
              act.action,
              act.targetType,
              actor("usr_sara", "Sara Mohammadi"),
              act.at,
            ),
            impersonatorId: MARYAM.id,
            impersonator: MARYAM,
          });
        return found
          ? ok({
              log: {
                impersonatorId: null,
                impersonator: null,
                actor: null,
                actorId: null,
                targetId: null,
                ...found,
                organizationId: "org_main",
              },
            } satisfies Answer<"getAuditLog">)
          : refuse(404, "NOT_FOUND", "audit.log_not_found", "There is no such entry.");
      },
    ],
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
