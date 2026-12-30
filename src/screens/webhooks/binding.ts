import {
  getWebhookSubscription,
  listWebhookDeliveries,
  listWebhookEvents,
  listWebhookSubscriptions,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import { formatDate, formatDateTime, metaLine } from "@/lib/format";
import type { FormValues } from "@/lib/forms/types";
import type {
  ChoiceSource,
  FieldBinding,
  FieldBindings,
  FormBinding,
  FormDialogBinding,
  ListBinding,
  PageBinding,
  Reading,
  RecordBinding,
  TableBlockBinding,
} from "@/lib/pages/binding";

import { DeleteDialog } from "./DeleteDialog";
import { DeliveryDialog } from "./DeliveryDialog";
import { EventsView } from "./EventsView";
import { SchemaDialog } from "./SchemaDialog";
import { SecretDialog, type Issued } from "./SecretDialog";
import { SubscribedEvents } from "./SubscribedEvents";
import { SubscriptionHistory } from "./SubscriptionHistory";
import {
  stateOf,
  statusChip,
  statusOf,
  type Delivery,
  type EventKind,
  type Item,
  type Subscription,
} from "./webhooks";

type Changes = Body<"updateWebhookSubscription">;

const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");
const events = (value: unknown): string[] => [
  ...new Set(Array.isArray(value) ? value.map((one) => String(one)) : []),
];
const day = (value: string | null | undefined, { locale }: Reading) =>
  value ? formatDateTime(value, { locale }) : null;

/** The events somebody can subscribe to: `webhook.test` is only ever sent by hand. */
const eventChoices: FieldBinding["choices"] = {
  operation: listWebhookEvents,
  pick: (answer: Answer<"listWebhookEvents">) => answer.events,
  choice: (one: EventKind) => (one.subscribable ? { value: one.key, label: one.key } : null),
};

const fields: FieldBindings = {
  url: { name: "url", rules: { minLength: 9, maxLength: 2048 } },
  desc: { name: "description", rules: { maxLength: 500 } },
  on: { name: "enabled" },
  events: { name: "events", choices: eventChoices },
};

const list: ListBinding<Item> = {
  kind: "list",
  operation: listWebhookSubscriptions,
  rowId: (one) => one.id,
  rowName: (one) => one.url,
  rowParams: ({ id }) => ({ id }),
  // The subtitle says so too: the chip is not read out.
  chips: ({ words }) => [{ label: words("experimental"), tone: "warning" }],
  counts: [{ words: "count-total" }],
  figures: [
    { name: "on", words: "figure-on", filter: { key: "enabled", value: "true" }, tone: "success" },
    {
      name: "off",
      words: "figure-off",
      filter: { key: "enabled", value: "false" },
      tone: "neutral",
    },
    {
      name: "failing",
      words: "figure-failing",
      filter: { key: "state", value: "failing" },
      tone: "danger",
    },
  ],
  filters: { created: { key: "created", range: true } },
  columns: {
    url: { value: (one) => ({ title: one.url, subtitle: one.description }), sort: "url" },
    ev: { value: (one) => one.events.map((key) => ({ label: key, tone: "neutral" as const })) },
    s: { value: (one, reading) => stateOf(one, reading) },
    ok: { value: (one) => one.lastSuccessAt },
  },
};

/** The three states the contract names, which no operation lists. */
const statuses: ChoiceSource = {
  operation: listWebhookEvents,
  pick: () => ["PENDING", "DELIVERED", "FAILED"],
  choice: (status: Delivery["status"], _page, _about, reading) => ({
    value: status,
    label: statusChip(status, reading).label,
  }),
};

const deliveries: TableBlockBinding<Delivery> = {
  kind: "table",
  operation: listWebhookDeliveries,
  rowId: (one) => one.id,
  rowName: (one) => one.eventKey,
  empty: "no-deliveries",
  narrowedBy: { key: "status", label: "status", all: "every-status", choices: statuses },
  columns: {
    ev: { value: (one) => one.eventKey },
    s: { value: (one, reading) => statusOf(one, reading) },
    code: { value: (one) => one.lastStatusCode?.toString() ?? one.lastError },
    n: { value: (one) => one.attempts },
    next: { value: (one) => one.nextAttemptAt },
    at: { value: (one) => one.occurredAt },
  },
};

const detail: RecordBinding<Subscription> = {
  kind: "record",
  source: {
    operation: getWebhookSubscription,
    pick: (answer: Answer<"getWebhookSubscription">) => answer.webhookSubscription,
  },
  title: (one) => one.url,
  subtitle: (one, reading) =>
    metaLine(
      [
        reading.words("event-count", { count: one.events.length }),
        reading.words("created-on", { when: formatDate(one.createdAt, reading) }),
      ],
      reading,
    ),
  chips: (one, reading) => [
    stateOf(one, reading),
    ...(one.enabled && one.failingSince
      ? [
          {
            label: reading.words("failing-since", { when: day(one.failingSince, reading) ?? "" }),
            tone: "danger" as const,
          },
        ]
      : []),
  ],
  blocks: {
    callout: {
      kind: "callout",
      when: (one: Subscription) => one.enabled && one.failingSince !== null,
      values: (one: Subscription, reading) => ({ when: day(one.failingSince, reading) ?? "" }),
    },
    "overview.history": { kind: "custom", Component: SubscriptionHistory },
    "events.events-of-this-subscription": { kind: "custom", Component: SubscribedEvents },
    "overview.subscription": {
      kind: "fields",
      rows: {
        url: { value: (one: Subscription) => one.url },
        description: { value: (one: Subscription) => one.description },
        events: { value: (one: Subscription) => one.events.join(", ") },
        "signing-secret": {
          value: (one: Subscription, reading) => day(one.previousSecretExpiresAt, reading),
        },
        "last-success": {
          value: (one: Subscription, reading) => day(one.lastSuccessAt, reading),
        },
        "failing-since": {
          value: (one: Subscription, reading) => day(one.failingSince, reading),
        },
      },
    },
    "deliveries.what-was-sent": deliveries,
  },
};

const form: FormBinding<Item> = {
  kind: "form",
  fields,
  initial: { enabled: true },
  request: (values: FormValues) => ({
    body: {
      url: text(values.url),
      ...(text(values.description) ? { description: text(values.description) } : {}),
      enabled: values.enabled !== false,
      events: events(values.events),
    } satisfies Body<"createWebhookSubscription">,
  }),
  // The secret is in this answer and nowhere else. The dialog it opens is the only
  // place it is drawn, and it leads to the subscription once it is stored.
  after: (answer: Answer<"createWebhookSubscription">, tools) =>
    tools.open("secret", {
      secret: answer.secret,
      openId: answer.webhookSubscription.id,
    } satisfies Issued),
};

const edit: FormDialogBinding<Subscription> = {
  kind: "form",
  fields,
  initial: (one) => ({
    url: one.url,
    description: one.description ?? "",
    events: one.events,
    enabled: one.enabled,
  }),
  request: (values, _page, one) => ({
    params: { id: one.id },
    body: {
      url: text(values.url),
      // Empty clears it, which the contract says as `null`.
      description: text(values.description) || null,
      events: events(values.events),
      enabled: values.enabled === true,
    } satisfies Changes,
  }),
};

const rotate: FormDialogBinding<Subscription> = {
  kind: "form",
  overtaken: ["webhook.secret_rotated_meanwhile"],
  fields: { exp: { name: "expirePrevious" } },
  request: ({ expirePrevious }, _page, one) => ({
    params: { id: one.id },
    body: { expirePrevious: expirePrevious === true } satisfies Body<"rotateWebhookSecret">,
  }),
  after: (answer: Answer<"rotateWebhookSecret">, tools) =>
    tools.open("secret", { secret: answer.secret } satisfies Issued),
};

type Target = Pick<Item, "id" | "url">;

export const binding: PageBinding = {
  recordName: (one: Target) => one.url,
  views: {
    list,
    detail,
    form,
    events: { kind: "custom", Component: EventsView },
  },
  actions: {
    "send-a-test-event": { when: (one: Item) => one.enabled },
    "test-event": { when: (one: Subscription) => one.enabled },
    "switch-off": { when: (one: Item | Subscription) => one.enabled },
    "send-again": { when: (one: Delivery) => one.status !== "PENDING" },
  },
  dialogs: {
    secret: { kind: "custom", Component: SecretDialog },
    edit,
    off: {
      kind: "confirm",
      request: ({ id }: Target) => ({
        params: { id },
        body: { enabled: false } satisfies Changes,
      }),
    },
    delete: { kind: "custom", Component: DeleteDialog },
    rotate,
    test: { kind: "confirm", request: ({ id }: Target) => ({ params: { id } }) },
    resend: {
      kind: "confirm",
      overtaken: ["webhook.delivery_pending"],
      request: ({ id }: Delivery) => ({ params: { deliveryId: id } }),
    },
    delivery: { kind: "custom", Component: DeliveryDialog },
    schema: { kind: "custom", Component: SchemaDialog },
  },
};
