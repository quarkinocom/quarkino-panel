import {
  cancelBroadcast,
  createBroadcast,
  deleteBroadcast,
  getBroadcast,
  getBroadcastMessage,
  listBroadcastDeliveries,
  listBroadcasts,
  previewBroadcast,
  sendBroadcast,
  updateBroadcast,
} from "../generated/quarkino-operations.ts";
import type { Answer, Row } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Broadcast = Row<"listBroadcasts", "broadcasts">;
type Audience = Row<"listBroadcasts", "availableAudiences">;
type Delivery = Row<"listBroadcastDeliveries", "items">;

const AUDIENCES: Audience[] = [
  {
    key: "all_users",
    label: "All users",
    labelKey: "broadcast.audience.all_users",
    description: "Every active account.",
    descriptionKey: "broadcast.audience.all_users.description",
    takesParams: false,
    paramOptions: {},
  },
  {
    key: "with_identity",
    label: "People with a sign-in provider",
    labelKey: "broadcast.audience.with_identity",
    description: "Accounts linked to one provider.",
    descriptionKey: "broadcast.audience.with_identity.description",
    takesParams: true,
    paramOptions: { provider: [{ value: "google", label: "Google" }] },
  },
];

const counts = (sent: number, pending: number, skipped: number, failed: number, final = false) => ({
  total: sent + pending + skipped + failed,
  sent,
  pending,
  skipped,
  failed,
  final,
});

const broadcast = (id: string, title: string, more: Partial<Broadcast> = {}): Broadcast => ({
  id,
  title,
  status: "DRAFT",
  class: "service",
  channelId: "ntc_mail",
  channelKind: "email",
  audience: { key: "all_users", params: {}, available: true, label: "All users" },
  content: { en: { subject: "Hello", text: "A message." } },
  scheduledAt: null,
  counts: counts(0, 0, 0, 0),
  failure: null,
  createdById: "usr_sara",
  createdBy: { id: "usr_sara", displayName: "Sara Mohammadi", avatarUrl: null, deleted: false },
  sentById: null,
  sentBy: null,
  cancelledById: null,
  cancelledBy: null,
  queuedAt: null,
  startedAt: null,
  finishedAt: null,
  cancelledAt: null,
  createdAt: "2026-12-20T08:00:00.000Z",
  updatedAt: "2026-12-20T08:00:00.000Z",
  ...more,
});

/** Invented broadcasts: nothing here reaches anybody. */
const seed = (): Broadcast[] => [
  broadcast("bc_holiday", "Holiday notice", { class: "marketing" }),
  broadcast("bc_hours", "New opening hours", {
    status: "SENDING",
    counts: counts(2610, 1524, 84, 12),
    queuedAt: "2026-12-21T08:00:00.000Z",
    startedAt: "2026-12-21T08:01:00.000Z",
    sentById: "usr_sara",
  }),
  broadcast("bc_winter", "Winter offer", {
    status: "SENT",
    class: "marketing",
    counts: counts(3900, 0, 200, 30, true),
    createdAt: "2026-12-10T08:00:00.000Z",
  }),
  broadcast("bc_join", "Join our channel", {
    class: "marketing",
    channelId: "ntc_bot",
    channelKind: "chat",
    audience: {
      key: "with_identity",
      params: { provider: "google" },
      available: true,
      label: "People with a sign-in provider",
    },
    content: {
      en: { text: "Join us.", buttons: [{ text: "Join", url: "https://example.com/join" }] },
      fa: { text: "به ما بپیوندید.", buttons: [{ text: "عضویت", data: "join" }] },
    },
    createdAt: "2026-12-19T08:00:00.000Z",
  }),
  broadcast("bc_gone", "Cancelled one", {
    status: "CANCELLED",
    cancelledAt: "2026-12-12T08:00:00.000Z",
    counts: counts(10, 0, 90, 0, true),
    createdAt: "2026-12-05T08:00:00.000Z",
  }),
];

const deliveries = (skipped: boolean): Delivery[] =>
  skipped
    ? [
        {
          ...failed,
          id: "dl_2",
          status: "SKIPPED",
          reason: "no email address for the email kind",
          failureClass: null,
          attempts: 0,
        },
      ]
    : [failed];

const failed: Delivery = {
  id: "dl_1",
  userId: "usr_amir",
  status: "FAILED",
  reason: "Mailbox full",
  failureClass: "terminal",
  channelType: "smtp",
  locale: "en",
  attempts: 3,
  createdAt: "2026-12-21T08:05:00.000Z",
};

export function broadcastAnswers(): FixtureAnswer[] {
  let rows = seed();
  let made = 0;
  const find = (id: string | undefined) => rows.find((one) => one.id === id);
  const keep = (next: Broadcast) => {
    rows = rows.map((one) => (one.id === next.id ? next : one));
    return next;
  };
  const missing = () =>
    refuse(404, "NOT_FOUND", "broadcast.not_found", "There is no such broadcast.");
  const notDraft = () =>
    refuse(409, "CONFLICT", "broadcast.not_a_draft", "Only a draft can be changed or sent.");
  const audienceOf = (given: unknown): Broadcast["audience"] | null => {
    const { key, params = {} } = (given ?? {}) as Partial<Broadcast["audience"]>;
    const found = AUDIENCES.find((one) => one.key === key);
    return found ? { key: found.key, params, available: true, label: found.label } : null;
  };
  const unknownAudience = () =>
    refuse(422, "VALIDATION_FAILED", "broadcast.audience_unknown", "That audience is not offered.");
  /** As core: a service message only with the answer that it sells nothing. */
  const unconfirmed = (body: unknown) => {
    const { class: kind, confirmService } = body as { class?: string; confirmService?: boolean };
    return kind === "service" && confirmService !== true;
  };
  /** What a broadcast keeps of a request: the answer is not stored. */
  const told = (body: unknown): Partial<Broadcast> => {
    const kept: Partial<Broadcast> & { confirmService?: unknown } = { ...(body as object) };
    delete kept.confirmService;
    return kept;
  };
  const serviceUnconfirmed = () =>
    refuse(
      422,
      "VALIDATION_FAILED",
      "broadcast.service_needs_confirmation",
      "Confirm that a service message sells nothing, or choose marketing.",
      {
        errors: [
          {
            path: "confirmService",
            key: "broadcast.service_needs_confirmation",
            message: "Confirm that a service message sells nothing, or choose marketing.",
          },
        ],
      },
    );

  return [
    [
      listBroadcasts,
      (request) => {
        const { status } = request.query;
        const page = paged(
          "broadcasts",
          rows.filter((one) => !status || one.status === status),
          request,
        );
        return ok({ ...(page.body as object), availableAudiences: AUDIENCES });
      },
    ],
    [
      getBroadcast,
      ({ params }) => {
        const found = find(params.id);
        if (!found) return missing();
        const skippedByReason = found.counts.final
          ? null
          : found.counts.skipped === 0
            ? []
            : [
                { reason: "no email address for the email kind", count: 51 },
                { reason: "recipient switched off broadcasts on email", count: 33 },
              ];
        return ok({ broadcast: found, skippedByReason });
      },
    ],
    [
      getBroadcastMessage,
      ({ params, query }) => {
        const found = find(params.id);
        if (!found) return missing();
        const locale = found.content[String(query.locale)] ? String(query.locale) : "en";
        const said = found.content[locale]!;
        const refused = found.id === "bc_gone";
        return ok({
          message: {
            channelKind: found.channelKind,
            locale,
            subject: refused ? null : (said.subject ?? null),
            text: refused ? null : said.text,
            html: found.channelKind === "email" && !refused ? `<p>${said.text}</p>` : null,
            buttons: refused ? [] : (said.buttons ?? []),
            assetId: said.assetId ?? null,
            refusal: refused ? "its template renders no unsubscribe link" : null,
          },
        });
      },
    ],
    [
      deleteBroadcast,
      ({ params }) => {
        const found = find(params.id);
        if (!found) return missing();
        if (found.status !== "DRAFT") return notDraft();
        rows = rows.filter((one) => one.id !== found.id);
        return ok(null, 204);
      },
    ],
    [
      createBroadcast,
      ({ body }) => {
        const audience = audienceOf(body.audience);
        if (!audience) return unknownAudience();
        if (unconfirmed(body)) return serviceUnconfirmed();
        const kept = told(body);
        made += 1;
        const created = broadcast(`bc_new_${made}`, String(body.title), { ...kept, audience });
        rows = [created, ...rows];
        return ok({ broadcast: created }, 201);
      },
    ],
    [
      updateBroadcast,
      ({ params, body }) => {
        const found = find(params.id);
        if (!found) return missing();
        if (found.status !== "DRAFT") return notDraft();
        const audience = body.audience ? audienceOf(body.audience) : found.audience;
        if (!audience) return unknownAudience();
        if (unconfirmed(body)) return serviceUnconfirmed();
        const kept = told(body);
        return ok({ broadcast: keep({ ...found, ...kept, audience }) });
      },
    ],
    [
      sendBroadcast,
      ({ params }) => {
        const found = find(params.id);
        if (!found) return missing();
        if (found.status !== "DRAFT") return notDraft();
        const sent = keep({ ...found, status: "QUEUED", queuedAt: "2026-12-21T09:00:00.000Z" });
        return ok({ audienceCount: 4218, broadcast: sent } satisfies Answer<"sendBroadcast">, 202);
      },
    ],
    [
      cancelBroadcast,
      ({ params }) => {
        const found = find(params.id);
        if (!found) return missing();
        if (!["QUEUED", "SENDING", "FAILED"].includes(found.status))
          return refuse(409, "CONFLICT", "broadcast.not_cancellable", "It is not being sent.");
        return ok({
          broadcast: keep({
            ...found,
            status: "CANCELLED",
            cancelledAt: "2026-12-21T09:00:00.000Z",
          }),
          cancelled: true,
          stopped: 120,
        });
      },
    ],
    [
      previewBroadcast,
      ({ params, body }) => {
        const found = find(params.id);
        if (!found) return missing();
        return ok({
          preview: {
            status: "QUEUED",
            channelKind: found.channelKind,
            locale: String(body.locale ?? "en"),
            destination: "operator@example.test",
          },
          estimate: {
            recipients: 4218,
            metered: true,
            unitCostMinor: null,
            unitKind: null,
            currencyCode: null,
            unitsPerMessage: 2,
            costMinor: null,
          },
        });
      },
    ],
    [
      listBroadcastDeliveries,
      ({ params, query }) =>
        find(params.id)
          ? ok({ items: deliveries(query.status === "SKIPPED"), nextCursor: null, limit: 20 })
          : missing(),
    ],
  ];
}
