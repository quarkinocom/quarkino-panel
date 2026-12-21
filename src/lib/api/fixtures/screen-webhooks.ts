import {
  createWebhookSubscription,
  deleteWebhookSubscription,
  getWebhookSubscription,
  listWebhookDeliveries,
  listWebhookEvents,
  listWebhookSubscriptions,
  resendWebhookDelivery,
  rotateWebhookSecret,
  sendTestWebhook,
  updateWebhookSubscription,
} from "../generated/quarkino-operations.ts";
import type { Answer } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Subscription = Answer<"getWebhookSubscription">["webhookSubscription"];
type Delivery = Answer<"listWebhookDeliveries">["webhookDeliveries"][number];

const EVENTS: Answer<"listWebhookEvents">["events"] = [
  {
    key: "user.created",
    description: "An account was created",
    since: "2.0",
    stability: "stable",
    deprecatedIn: null,
    subscribable: true,
    schema: { type: "object", properties: { userId: { type: "string" } } },
  },
  {
    key: "order.placed",
    description: "An order was placed",
    since: "2.1",
    stability: "experimental",
    deprecatedIn: null,
    subscribable: true,
    schema: { type: "object", properties: { orderId: { type: "string" } } },
  },
  {
    key: "webhook.test",
    description: "Sent by hand to try a subscription",
    since: "2.0",
    stability: "stable",
    deprecatedIn: null,
    subscribable: false,
    schema: { type: "object", properties: { subscriptionId: { type: "string" } } },
  },
];

const hook = (id: string, more: Partial<Subscription>): Subscription => ({
  id,
  url: `https://receiver-${id}.example.com/hook`,
  description: null,
  enabled: true,
  events: ["user.created"],
  disabledAt: null,
  disabledReason: null,
  failingSince: null,
  lastSuccessAt: "2026-12-20T09:00:00.000Z",
  previousSecretExpiresAt: null,
  createdAt: "2026-10-23T08:00:00.000Z",
  updatedAt: "2026-10-23T08:00:00.000Z",
  ...more,
});

/** Invented receivers: nothing here is reachable. */
const seed = (): Subscription[] => [
  hook("wh_1", {
    description: "Sync with the partner system",
    events: ["user.created", "order.placed"],
  }),
  hook("wh_2", {
    failingSince: "2026-12-20T07:00:00.000Z",
    lastSuccessAt: "2026-12-20T06:00:00.000Z",
  }),
  hook("wh_3", { enabled: false, disabledAt: "2026-12-01T00:00:00.000Z", lastSuccessAt: null }),
];

const delivery = (
  id: string,
  status: Delivery["status"],
  more: Partial<Delivery> = {},
): Delivery => ({
  id,
  eventId: `evt_${id}`,
  eventKey: "user.created",
  status,
  attempts: status === "PENDING" ? 1 : 3,
  resends: 0,
  occurredAt: "2026-12-20T07:00:00.000Z",
  createdAt: "2026-12-20T07:00:00.000Z",
  lastAttemptAt: "2026-12-20T07:05:00.000Z",
  lastStatusCode: status === "DELIVERED" ? 200 : 500,
  lastError: status === "FAILED" ? "The receiver answered 500" : null,
  nextAttemptAt: status === "PENDING" ? "2026-12-20T08:00:00.000Z" : null,
  deliveredAt: status === "DELIVERED" ? "2026-12-20T07:05:00.000Z" : null,
  ...more,
});

export function webhookAnswers(): FixtureAnswer[] {
  let subscriptions = seed();
  let made = 10;
  const deliveries = [
    delivery("dlv_1", "DELIVERED"),
    delivery("dlv_2", "FAILED"),
    delivery("dlv_3", "PENDING"),
  ];

  const missing = () =>
    refuse(404, "NOT_FOUND", "webhook.not_found", "There is no such subscription.");
  const find = (id: string | undefined) => subscriptions.find((one) => one.id === id);
  const keep = (next: Subscription): Subscription => {
    subscriptions = subscriptions.map((one) => (one.id === next.id ? next : one));
    return next;
  };
  const notHttps = (url: unknown) =>
    typeof url === "string" && !url.startsWith("https://")
      ? refuse(422, "VALIDATION_FAILED", "webhook.url_not_https", "The URL must be https.")
      : null;

  return [
    [listWebhookSubscriptions, (request) => paged("webhookSubscriptions", subscriptions, request)],
    [listWebhookEvents, () => ok({ events: EVENTS })],
    [
      createWebhookSubscription,
      ({ body }) => {
        const refused = notHttps(body.url);
        if (refused) return refused;
        made += 1;
        const created = hook(`wh_${made}`, {
          url: String(body.url),
          description: (body.description as string | null | undefined) ?? null,
          enabled: body.enabled !== false,
          events: body.events as string[],
          lastSuccessAt: null,
        });
        subscriptions = [created, ...subscriptions];
        // The secret is in this one answer. It is a made-up string, not a secret.
        return ok({ secret: "whsec_example-not-a-secret", webhookSubscription: created }, 201);
      },
    ],
    [
      getWebhookSubscription,
      ({ params }) => {
        const found = find(params.id);
        return found ? ok({ webhookSubscription: found }) : missing();
      },
    ],
    [
      updateWebhookSubscription,
      ({ params, body }) => {
        const found = find(params.id);
        if (!found) return missing();
        const refused = notHttps(body.url);
        if (refused) return refused;
        const next = { ...found, ...(body as Partial<Subscription>) };
        // Switching it on forgets that it was ever off or failing.
        if (body.enabled === true) {
          Object.assign(next, { disabledAt: null, disabledReason: null, failingSince: null });
        }
        return ok({ webhookSubscription: keep(next) });
      },
    ],
    [
      deleteWebhookSubscription,
      ({ params }) => {
        if (!find(params.id)) return missing();
        subscriptions = subscriptions.filter((one) => one.id !== params.id);
        return ok(null, 204);
      },
    ],
    [
      listWebhookDeliveries,
      (request) =>
        find(request.params.id) ? paged("webhookDeliveries", deliveries, request) : missing(),
    ],
    [
      resendWebhookDelivery,
      ({ params }) => {
        const found = find(params.id);
        const target = deliveries.find((one) => one.id === params.deliveryId);
        if (!found || !target) return missing();
        if (!found.enabled) {
          return refuse(409, "CONFLICT", "webhook.subscription_disabled", "It is switched off.");
        }
        if (target.status === "PENDING") {
          return refuse(409, "CONFLICT", "webhook.delivery_pending", "It is still to be tried.");
        }
        return ok(
          { webhookDelivery: { ...target, status: "PENDING", resends: target.resends + 1 } },
          202,
        );
      },
    ],
    [
      rotateWebhookSecret,
      ({ params, body }) => {
        const found = find(params.id);
        if (!found) return missing();
        const next = keep({
          ...found,
          previousSecretExpiresAt: body.expirePrevious ? null : "2026-12-21T09:00:00.000Z",
        });
        return ok({ secret: "whsec_example-rotated-not-a-secret", webhookSubscription: next });
      },
    ],
    [
      sendTestWebhook,
      ({ params }) => {
        const found = find(params.id);
        if (!found) return missing();
        if (!found.enabled) {
          return refuse(409, "CONFLICT", "webhook.subscription_disabled", "It is switched off.");
        }
        return ok(
          { webhookDelivery: delivery("dlv_test", "PENDING", { eventKey: "webhook.test" }) },
          202,
        );
      },
    ],
  ];
}
