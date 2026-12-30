import {
  addNotificationRouteStep,
  bindNotificationChannelPattern,
  createNotificationChannel,
  deleteNotificationChannel,
  getNotificationChannel,
  getNotificationDelivery,
  getNotificationEvent,
  getNotificationReminder,
  getNotificationTemplate,
  listChatBotUpdates,
  listNotificationChannelPatterns,
  listNotificationChannels,
  listNotificationDeliveries,
  listNotificationEvents,
  listNotificationProviders,
  listNotificationReminderOccurrences,
  listNotificationReminders,
  previewNotificationTemplate,
  registerChatBotWebhook,
  removeNotificationRouteStep,
  resetNotificationTemplate,
  retryChatBotUpdate,
  saveNotificationTemplate,
  setNotificationRouteOrder,
  settleChatBotUpdate,
  testNotificationChannel,
  testNotificationEvent,
  testSendNotificationTemplate,
  unbindNotificationChannelPattern,
  updateNotificationChannel,
  updateNotificationEvent,
  updateNotificationEventChannel,
  updateNotificationReminder,
  verifyNotificationChannel,
} from "../generated/quarkino-operations.ts";
import type { Answer, Body, Row } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer, type FixtureRequest } from "./screen-answers.ts";

type Channel = Answer<"getNotificationChannel">;
type Pattern = Row<"listNotificationChannelPatterns", "patterns">;
type NotificationEvent = Answer<"getNotificationEvent">;
type Group = Row<"listNotificationEvents", "groups">;
type Template = Answer<"getNotificationTemplate">;
type Reminder = Answer<"getNotificationReminder">["reminder"];
type Occurrence = Row<"listNotificationReminderOccurrences", "occurrences">;
type Delivery = Answer<"getNotificationDelivery">["delivery"];
type Trial = Answer<"testNotificationChannel">;
type BotUpdate = Row<"listChatBotUpdates", "updates">;

const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();

type Declared = NonNullable<Channel["configFields"]>;

/** What Quarkino Core's providers declare, as the server answers it. */
const at = (key: string) => `notification.config.${key}`;
const shaped = (key: string) => `notification.config.pattern.${key}`;
const SMTP: Declared = [
  {
    name: "host",
    labelKey: at("smtp_host"),
    type: "string",
    kind: "text",
    required: true,
    scopesSecret: true,
  },
  {
    name: "port",
    labelKey: at("smtp_port"),
    type: "number",
    kind: "number",
    required: true,
    min: 1,
    max: 65535,
  },
  {
    name: "user",
    labelKey: at("smtp_user"),
    type: "string",
    kind: "text",
    required: true,
    scopesSecret: true,
  },
  {
    name: "password",
    labelKey: at("smtp_password"),
    type: "string",
    kind: "secret",
    required: true,
    secret: true,
  },
  {
    name: "fromEmail",
    labelKey: at("smtp_from_email"),
    type: "string",
    kind: "text",
    required: true,
    identity: true,
  },
  {
    name: "fromName",
    labelKey: at("smtp_from_name"),
    type: "string",
    kind: "text",
    required: false,
    identity: true,
  },
  {
    name: "replyTo",
    labelKey: at("smtp_reply_to"),
    type: "string",
    kind: "text",
    required: false,
    identity: true,
  },
];
const PRICE: Declared = [
  {
    name: "pricePerMessageMinor",
    labelKey: at("sms_price_per_message_minor"),
    type: "number",
    kind: "number",
    required: false,
    min: 0,
  },
  {
    name: "currencyCode",
    labelKey: at("sms_currency"),
    type: "string",
    kind: "text",
    required: false,
    pattern: "^[A-Z]{3}$",
    patternMessageKey: shaped("currency_code"),
  },
];
const IPPANEL: Declared = [
  {
    name: "apiKey",
    labelKey: at("ippanel_api_key"),
    type: "string",
    kind: "secret",
    required: true,
    secret: true,
  },
  {
    name: "fromNumber",
    labelKey: at("ippanel_from_number"),
    type: "string",
    kind: "text",
    required: true,
    identity: true,
    pattern: "^\\+[1-9][A-Za-z0-9]{3,20}$",
    patternMessageKey: shaped("ippanel_from_number"),
  },
  ...PRICE,
];
const TWILIO: Declared = [
  {
    name: "accountSid",
    labelKey: at("twilio_account_sid"),
    type: "string",
    kind: "text",
    required: true,
    pattern: "^AC[0-9a-fA-F]{32}$",
    patternMessageKey: shaped("twilio_account_sid"),
    scopesSecret: true,
  },
  {
    name: "authToken",
    labelKey: at("twilio_auth_token"),
    type: "string",
    kind: "secret",
    required: true,
    secret: true,
  },
  {
    name: "fromNumber",
    labelKey: at("twilio_from_number"),
    type: "string",
    kind: "text",
    required: true,
    identity: true,
    pattern: "^\\+[1-9]\\d{6,14}$",
    patternMessageKey: shaped("e164_number"),
  },
  ...PRICE,
  {
    name: "webhookSecret",
    labelKey: at("twilio_webhook_secret"),
    type: "string",
    kind: "secret",
    required: false,
    secret: true,
  },
];
/** A provider only a module brings, which the panel has no words for. */
const PLUGIN: Declared = [
  {
    name: "apiKey",
    labelKey: "example_sms.api_key",
    type: "string",
    kind: "secret",
    required: true,
    secret: true,
  },
  {
    name: "senderLine",
    labelKey: "example_sms.sender_line",
    type: "string",
    kind: "text",
    required: true,
  },
  {
    name: "region",
    labelKey: "example_sms.region",
    type: "string",
    kind: "select",
    required: false,
    options: ["eu", "asia"],
  },
];
const PROVIDERS: Readonly<Record<string, { kind: Channel["kind"]; fields: Declared }>> = {
  EMAIL_SMTP: { kind: "email", fields: SMTP },
  SMS_IPPANEL: { kind: "sms", fields: IPPANEL },
  SMS_TWILIO: { kind: "sms", fields: TWILIO },
  SMS_EXAMPLE: { kind: "sms", fields: PLUGIN },
  WEB_PUSH: {
    kind: "push",
    fields: [
      {
        name: "subject",
        labelKey: at("vapid_subject"),
        type: "string",
        kind: "text",
        required: true,
        pattern: "^(mailto:|https?://)",
        patternMessageKey: shaped("vapid_subject"),
      },
      {
        name: "publicKey",
        labelKey: at("vapid_public_key"),
        type: "string",
        kind: "text",
        required: true,
      },
      {
        name: "privateKey",
        labelKey: at("vapid_private_key"),
        type: "string",
        kind: "secret",
        required: true,
        secret: true,
      },
    ],
  },
  PUSH_FCM: {
    kind: "push",
    fields: [
      {
        name: "projectId",
        labelKey: at("fcm_project_id"),
        type: "string",
        kind: "text",
        required: true,
        pattern: "^[a-z][a-z0-9-]{4,28}[a-z0-9]$",
        patternMessageKey: shaped("fcm_project_id"),
      },
      {
        name: "clientEmail",
        labelKey: at("fcm_client_email"),
        type: "string",
        kind: "text",
        required: true,
        pattern: "^[^@\\s]+@[a-z0-9-]+\\.iam\\.gserviceaccount\\.com$",
        patternMessageKey: shaped("fcm_client_email"),
      },
      {
        name: "privateKey",
        labelKey: at("fcm_private_key"),
        type: "string",
        kind: "secret",
        required: true,
        secret: true,
      },
    ],
  },
  CHAT_BOT_API: {
    kind: "chat",
    fields: [
      {
        name: "dialect",
        labelKey: "chat_bots.channel.dialect",
        type: "string",
        kind: "text",
        required: true,
        pattern: "^(telegram|bale)$",
        patternMessageKey: "chat_bots.channel.dialect_pattern",
        scopesSecret: true,
      },
      {
        name: "token",
        labelKey: "chat_bots.channel.token",
        type: "string",
        kind: "secret",
        required: true,
        secret: true,
      },
      {
        name: "walletToken",
        labelKey: "chat_bots.channel.wallet_token",
        type: "string",
        kind: "secret",
        required: false,
        secret: true,
      },
      {
        name: "webhookSecret",
        labelKey: "chat_bots.channel.webhook_secret",
        type: "string",
        kind: "secret",
        required: false,
        secret: true,
        systemOwned: true,
      },
      {
        name: "webhookUrl",
        labelKey: "chat_bots.channel.webhook_url",
        type: "string",
        kind: "text",
        required: false,
        systemOwned: true,
      },
    ],
  },
  // The inbox has nothing to set up.
  INBOX: { kind: "inbox", fields: [] },
};

type Limits = Answer<"listNotificationProviders">["channels"][number]["limits"];

/** What each kind holds a message to, as the server's render path enforces it. */
const LIMITS: Partial<Record<string, Limits>> = {
  sms: {
    bodyMaxChars: 480,
    smsParts: { gsm7: { single: 160, each: 153 }, ucs2: { single: 70, each: 67 } },
    buttonsMax: null,
    buttonDataMaxBytes: null,
  },
  chat: { bodyMaxChars: null, smsParts: null, buttonsMax: 8, buttonDataMaxBytes: 64 },
};
const NO_LIMITS: Limits = {
  bodyMaxChars: null,
  smsParts: null,
  buttonsMax: null,
  buttonDataMaxBytes: null,
};

const PROVIDER_NAMES: Record<string, string> = {
  EMAIL_SMTP: "Email (SMTP)",
  SMS_IPPANEL: "SMS (IPPanel)",
  SMS_TWILIO: "SMS (Twilio)",
  WEB_PUSH: "Browser notifications (Web Push)",
  PUSH_FCM: "Phone app notifications (Firebase)",
  CHAT_BOT_API: "Messenger bot (Telegram or Bale)",
  INBOX: "In-app inbox",
};

/** Every provider, by the kind of channel it carries, as `GET /admin/notifications/providers/` answers. */
const catalogue = (): Answer<"listNotificationProviders"> => {
  const kinds = [...new Set(Object.values(PROVIDERS).map(({ kind }) => kind))];
  return {
    channels: kinds.map((kind) => ({
      kind,
      limits: LIMITS[kind] ?? NO_LIMITS,
      featureOff: null,
      providers: Object.entries(PROVIDERS)
        .filter(([, provider]) => provider.kind === kind)
        .map(([type, provider]) => ({
          type,
          kind,
          labelKey: `notification.provider.${type}`,
          localizedLabel: PROVIDER_NAMES[type] ?? type,
          configFields: provider.fields,
        })),
    })),
  };
};

const CHANNELS: readonly Channel[] = [
  {
    id: "ntc_mail",
    name: "Main email",
    type: "EMAIL_SMTP",
    kind: "email",
    isActive: true,
    isDefault: true,
    available: true,
    config: {
      host: "smtp.example.test",
      port: 587,
      user: "mailer",
      fromEmail: "shop@example.test",
      replyTo: "care@example.test",
      hasPassword: true,
      identities: {},
    },
    configFields: SMTP,
    destinationMatch: [],
    health: { status: "closed", successCount: 240, failureCount: 2, lastSuccessAt: ago(0.1) },
    deliveryHealth: { state: "unreported", reports: false },
    createdAt: ago(2400),
  },
  {
    id: "ntc_sms",
    name: "Pattern SMS",
    type: "SMS_IPPANEL",
    kind: "sms",
    isActive: true,
    isDefault: true,
    available: true,
    config: {
      fromNumber: "+983000505",
      pricePerMessageMinor: 1200,
      currencyCode: "IRR",
      hasApiKey: true,
      identities: {},
    },
    configFields: IPPANEL,
    destinationMatch: ["+98"],
    health: {
      status: "closed",
      successCount: 1240,
      failureCount: 51,
      lastSuccessAt: ago(0.2),
      lastFailureAt: ago(9),
      lastError: "The operator did not answer.",
    },
    deliveryHealth: {
      state: "degraded",
      reports: true,
      accepted: 1240,
      delivered: 1004,
      pending: 98,
      undelivered: 138,
    },
    createdAt: ago(2100),
  },
  {
    id: "ntc_world",
    name: "International SMS",
    type: "SMS_TWILIO",
    kind: "sms",
    isActive: true,
    isDefault: false,
    available: true,
    config: {
      accountSid: null,
      fromNumber: null,
      pricePerMessageMinor: null,
      currencyCode: null,
      hasAuthToken: false,
      hasWebhookSecret: false,
      identities: {},
    },
    configFields: TWILIO,
    destinationMatch: ["*"],
    health: { status: "open", successCount: 0, failureCount: 12, lastFailureAt: ago(1) },
    createdAt: ago(900),
  },
  {
    id: "ntc_bot",
    name: "Support bot",
    type: "CHAT_BOT",
    kind: "chat",
    isActive: false,
    isDefault: false,
    available: false,
    config: {},
    createdAt: ago(700),
  },
];

/** Three of the groups, as the server words them; the rest are their keys. */
const GROUP_NAMES: Record<string, string> = {
  account_security: "Account security",
  order_lifecycle: "Order lifecycle",
  marketing: "Offers",
};

const event = (
  key: string,
  label: string,
  group: NonNullable<NotificationEvent["group"]>,
  channels: NotificationEvent["channels"],
  more: Partial<NotificationEvent> = {},
): NotificationEvent => ({
  key,
  label,
  labelKey: `notification.event.${key}`,
  group,
  groupLabel: GROUP_NAMES[group] ?? group,
  groupLabelKey: `notification.group.${group}`,
  channels,
  description: null,
  isEnabled: true,
  audienceUser: true,
  audienceAdmin: false,
  variables: [],
  ...more,
  variableInfo: infoOf(more.variables ?? []),
});

/** What the server says of each variable: its label's key and what a value looks like. */
const EXAMPLES: Record<string, string> = {
  code: "482913",
  customerName: "Sara",
  orderNumber: "Q-10482",
  orderTotal: "1,250,000",
};
function infoOf(names: readonly string[]): NotificationEvent["variableInfo"] {
  return names.map((name) => ({
    name,
    labelKey: `notification.variable.${name}`,
    example: EXAMPLES[name] ?? null,
  }));
}

const EVENTS: readonly NotificationEvent[] = [
  event(
    "auth.otp",
    "Sign-in code",
    "account_security",
    [
      {
        id: "nrs_otp",
        channelKind: "sms",
        audience: "USER",
        channelId: "ntc_sms",
        isEnabled: true,
        position: 0,
      },
    ],
    { smsForm: "pattern", variables: ["code"] },
  ),
  event(
    "order.placed",
    "Order placed",
    "order_lifecycle",
    [
      {
        id: "nrs_mail",
        channelKind: "email",
        audience: "USER",
        channelId: null,
        isEnabled: true,
        position: 0,
      },
      {
        id: "nrs_first",
        channelKind: "sms",
        audience: "USER",
        channelId: "ntc_sms",
        isEnabled: true,
        position: 0,
      },
      {
        id: "nrs_second",
        channelKind: "sms",
        audience: "USER",
        channelId: "ntc_world",
        isEnabled: true,
        position: 1,
      },
      {
        id: "nrs_inbox",
        channelKind: "inbox",
        audience: "ADMIN",
        channelId: null,
        isEnabled: false,
        position: 0,
      },
    ],
    {
      smsForm: "either",
      audienceAdmin: true,
      variables: ["customerName", "orderNumber", "orderTotal"],
    },
  ),
  event("cart.abandoned", "Abandoned cart", "marketing", [], { isEnabled: false }),
  event(
    "order.shipped",
    "Order shipped",
    "order_lifecycle",
    [
      {
        id: "nrs_shipped",
        channelKind: "sms",
        audience: "USER",
        channelId: null,
        isEnabled: true,
        position: 0,
      },
    ],
    { smsForm: "pattern", variables: ["orderNumber"] },
  ),
];

const UPDATES: readonly BotUpdate[] = [
  {
    id: "cbu_1",
    channelId: "ntc_bot",
    updateId: "88001",
    kind: "payment",
    status: "KEPT",
    attempts: 1,
    reason: "No order waits for this payment.",
    detail: {
      amountMinor: 250000,
      currencyCode: "IRT",
      chargeId: "ch_1",
      providerChargeId: "pch_1",
      reference: "REF-77",
    },
    userId: null,
    receivedAt: ago(2),
    handledAt: null,
  },
  {
    id: "cbu_2",
    channelId: "ntc_bot",
    updateId: "88002",
    kind: "message",
    status: "HANDLED",
    attempts: 1,
    reason: null,
    detail: null,
    userId: "usr_negar",
    receivedAt: ago(3),
    handledAt: ago(3),
  },
];

const GROUPS: readonly Omit<Group, "events">[] = [
  {
    key: "account_security",
    label: "Account security",
    description: "Signing in and keeping the account.",
    labelKey: "notification.group.account_security",
    descriptionKey: "notification.group.account_security.description",
    mandatory: true,
    marketing: false,
  },
  {
    key: "order_lifecycle",
    label: "Order lifecycle",
    description: "From the order to the door.",
    labelKey: "notification.group.order_lifecycle",
    descriptionKey: "notification.group.order_lifecycle.description",
    mandatory: false,
    marketing: false,
  },
  {
    key: "marketing",
    label: "Offers",
    description: "What a customer may refuse.",
    labelKey: "notification.group.marketing",
    descriptionKey: "notification.group.marketing.description",
    mandatory: false,
    marketing: true,
  },
];

const REMINDERS: readonly Reminder[] = [
  {
    key: "order.unpaid",
    label: "Unpaid order",
    description: "After an order is placed and not paid.",
    eventKey: "order.unpaid_reminder",
    isEnabled: true,
    usesOffsets: true,
    offsetsMinutes: [60, 1440],
    batchLimit: 200,
    updatedAt: ago(340),
  },
  {
    key: "reservation.expiring",
    label: "Hold expiring",
    description: "Before a hold ends.",
    eventKey: "reservation.expiring",
    isEnabled: false,
    usesOffsets: false,
    offsetsMinutes: [],
    batchLimit: 100,
    updatedAt: ago(1200),
  },
];

const occurrence = (
  id: string,
  subjectId: string,
  status: Occurrence["status"],
  reason: string | null,
): Occurrence => ({
  id,
  subjectType: "order",
  subjectId,
  offsetMinutes: 60,
  dueAt: ago(status === "PENDING" ? -1 : 6),
  status,
  reason,
  sentAt: status === "SENT" ? ago(6) : null,
  createdAt: ago(7),
});

const OCCURRENCES: readonly Occurrence[] = [
  occurrence("nro_1", "QK-10482", "PENDING", null),
  occurrence("nro_2", "QK-10470", "SENT", null),
  occurrence("nro_3", "QK-10451", "CANCELLED", "It was paid."),
];

const delivery = (
  id: string,
  hours: number,
  more: Partial<Delivery> & Pick<Delivery, "eventKey" | "status">,
): Delivery => ({
  id,
  channelKind: "sms",
  channelType: "SMS_PATTERNS",
  channelId: "ntc_sms",
  audience: "USER",
  recipient: "+98 912 ••• ••00",
  recipientKind: "phone",
  userId: "usr_1",
  locale: "fa",
  attempts: more.attemptLog?.length ?? 0,
  attemptLog: [],
  error: null,
  failureClass: null,
  isTest: false,
  broadcastId: null,
  originType: null,
  originId: null,
  createdAt: ago(hours),
  sentAt: more.status === "SENT" ? ago(hours) : null,
  ...more,
});

const tried = (
  hours: number,
  more: Partial<Delivery["attemptLog"][number]> = {},
): Delivery["attemptLog"][number] => ({
  routePosition: 0,
  attemptNumber: 1,
  channelType: "SMS_PATTERNS",
  outcome: "OK",
  failureClass: null,
  error: null,
  units: 1,
  costMinor: 1200,
  currencyCode: "IRT",
  receiptState: "delivered",
  createdAt: ago(hours),
  ...more,
});

const DELIVERIES: readonly Delivery[] = [
  delivery("ntd_queued", 0.01, { eventKey: "auth.otp", status: "QUEUED" }),
  delivery("ntd_failed", 1, {
    eventKey: "order.placed",
    status: "FAILED",
    originType: "order",
    originId: "QK-10377",
    failureClass: "terminal",
    error: "The gateway refused the number.",
    channelType: "SMS_TEXT",
    channelId: "ntc_world",
    attemptLog: [
      tried(1, {
        outcome: "REFUSED",
        failureClass: "retry_elsewhere",
        error: "The gateway did not answer.",
        units: 0,
        costMinor: 0,
        currencyCode: null,
        receiptState: "not_supported",
      }),
      tried(1, {
        routePosition: 1,
        channelType: "SMS_TEXT",
        outcome: "FAILED",
        failureClass: "terminal",
        error: "The gateway refused the number.",
        units: 0,
        costMinor: 0,
        currencyCode: null,
        receiptState: "not_supported",
      }),
    ],
  }),
  delivery("ntd_sent", 3, {
    eventKey: "order.placed",
    status: "SENT",
    originType: "order",
    originId: "QK-10376",
    attemptLog: [tried(3, { units: 2, costMinor: 2400 })],
  }),
  delivery("ntd_test", 26, {
    eventKey: "order.placed",
    status: "SENT",
    isTest: true,
    channelKind: "email",
    channelType: "EMAIL_SMTP",
    channelId: "ntc_mail",
    recipient: "o•••@example.test",
    recipientKind: "email",
    userId: "u1",
    locale: "en",
    attemptLog: [
      tried(26, {
        channelType: "EMAIL_SMTP",
        units: 0,
        costMinor: 0,
        currencyCode: null,
        receiptState: "not_supported",
      }),
    ],
  }),
];

/** A configuration as the server answers it: of a secret, only that there is one. */
const answered = (config: Channel["config"], fields: Channel["configFields"]): Channel["config"] =>
  Object.fromEntries(
    Object.entries(config).map(([key, value]) =>
      fields?.some(({ name, secret }) => secret && name === key)
        ? [`has${key.charAt(0).toUpperCase()}${key.slice(1)}`, true]
        : [key, value],
    ),
  );

const missing = () => refuse(404, "NOT_FOUND", "notification.not_found", "There is no such thing.");

/** Notifications: the channels, what each event sends through them, and the reminders. */
export function notificationAnswers(): FixtureAnswer[] {
  let channels = [...CHANNELS];
  let events = [...EVENTS];
  let reminders = [...REMINDERS];
  let updates: BotUpdate[] = [...UPDATES];
  /** Only one that failed or was kept can be tried again or put aside. */
  const moveUpdate = (id: string, status: BotUpdate["status"]) => {
    const found = updates.find((one) => one.id === id);
    if (!found) return missing();
    if (found.status !== "KEPT" && found.status !== "FAILED")
      return refuse(409, "CONFLICT", "chat_bots.update_not_open", "This update is not waiting.");
    const update = { ...found, status };
    updates = updates.map((one) => (one.id === id ? update : one));
    return ok({ update });
  };
  let patterns: Pattern[] = [
    {
      id: "ncp_otp",
      channelId: "ntc_sms",
      eventKey: "auth.otp",
      audience: "USER",
      locale: "fa",
      patternRef: "otp-fa-1",
      params: [{ param: "verification-code", variable: "code" }],
    },
  ];
  const written = new Map<string, Template>();
  let made = 0;

  const channelOf = (id: string | undefined) => channels.find((one) => one.id === id);
  const eventOf = (key: string | undefined) => events.find((one) => one.key === key);

  const changeEvent = (key: string, change: (one: NotificationEvent) => NotificationEvent) => {
    events = events.map((one) => (one.key === key ? change(one) : one));
    return ok(eventOf(key));
  };

  const place = ({ params }: FixtureRequest, { audience, locale }: Record<string, unknown>) =>
    `${params.key}:${params.channelKind}:${String(audience ?? "USER")}:${String(locale ?? "en")}`;

  const seeded = (
    { params, locale: asked }: FixtureRequest,
    { audience, locale }: Record<string, unknown>,
  ): Template => ({
    eventKey: params.key!,
    channelKind: params.channelKind as Template["channelKind"],
    audience: (audience ?? "USER") as Template["audience"],
    locale: String(locale ?? asked),
    subject: "Order {{orderNumber}}",
    body:
      params.channelKind === "email"
        ? "<p>Hello {{customerName}}, your order is placed.</p>"
        : "Hello {{customerName}}, your order is placed.",
    isCustomized: false,
    fallsBack: false,
    variables: eventOf(params.key)?.variables ?? [],
    variableInfo: infoOf(eventOf(params.key)?.variables ?? []),
    supportsButtons: params.channelKind === "chat" || params.channelKind === "push",
    supportsPattern: params.channelKind === "sms",
  });

  const trial = (channel: Channel | undefined): Trial => {
    if (!channel?.isActive) return { ok: false, blockedBy: "channel_inactive" };
    return channel.health?.status === "open"
      ? { ok: false, reason: "auth", error: "401 from the gateway", correlationId: "cor_77" }
      : { ok: true, correlationId: "cor_12" };
  };

  return [
    [listNotificationChannels, () => ok({ channels })],
    [listNotificationProviders, () => ok(catalogue())],
    [
      getNotificationChannel,
      ({ params }) => {
        const found = channelOf(params.id);
        return found ? ok(found) : missing();
      },
    ],
    [
      createNotificationChannel,
      ({ body }) => {
        const { type, name, config, ...rest } = body as Body<"createNotificationChannel">;
        const like = PROVIDERS[type];
        if (!like) {
          return refuse(
            422,
            "VALIDATION_ERROR",
            "notification.channel_type_unregistered",
            "Nothing here provides this type.",
          );
        }
        const created: Channel = {
          id: `ntc_new_${++made}`,
          name,
          type,
          kind: like.kind,
          config: answered(config, like.fields),
          configFields: like.fields,
          isActive: true,
          isDefault: false,
          ...rest,
        };
        channels = [...channels, created];
        return ok(created, 201);
      },
    ],
    [
      updateNotificationChannel,
      ({ params, body }) => {
        const found = channelOf(params.id);
        if (!found) return missing();
        const { config, ...rest } = body as Body<"updateNotificationChannel">;
        // As the server holds it: a field the stored secret is scoped to, changed,
        // asks for every secret held again, and refuses on each of them.
        const sent: Record<string, unknown> = config ?? {};
        const fields = (found.configFields ?? []).flatMap((field) =>
          field.name ? [{ ...field, name: field.name }] : [],
        );
        const rebound = fields.filter(
          ({ name, scopesSecret }) =>
            scopesSecret && sent[name] !== undefined && sent[name] !== (found.config[name] ?? null),
        );
        const stale = fields.filter(
          ({ name, secret, systemOwned }) =>
            secret &&
            !systemOwned &&
            found.config[`has${name.charAt(0).toUpperCase()}${name.slice(1)}`] === true &&
            !(typeof sent[name] === "string" && sent[name] !== ""),
        );
        if (rebound.length > 0 && stale.length > 0) {
          const message = "Enter the secret again for the new destination.";
          return {
            ok: false,
            status: 422,
            body: {
              error: {
                code: "VALIDATION_ERROR",
                key: "notification.channel_rebind_needs_secret",
                message,
                details: {
                  fields: Object.fromEntries(
                    [...rebound, ...stale].map(({ name }) => [name, message]),
                  ),
                },
              },
            },
          };
        }
        const changed: Channel = {
          ...found,
          ...rest,
          // Laid over what it holds; `null` takes a setting away.
          config: Object.fromEntries(
            Object.entries({
              ...found.config,
              ...answered(config ?? {}, found.configFields),
            }).filter(([, value]) => value !== null),
          ),
        };
        channels = channels.map((one) => (one.id === found.id ? changed : one));
        return ok(changed);
      },
    ],
    [
      deleteNotificationChannel,
      ({ params }) => {
        const found = channelOf(params.id);
        if (!found) return missing();
        if (found.isDefault)
          return refuse(
            409,
            "CONFLICT",
            "notification.channel_is_default",
            "Make another channel the default first.",
          );
        channels = channels.filter((one) => one !== found);
        return ok(null, 204);
      },
    ],
    [verifyNotificationChannel, ({ params }) => ok(trial(channelOf(params.id)))],
    [testNotificationChannel, ({ params }) => ok(trial(channelOf(params.id)))],
    [
      listNotificationChannelPatterns,
      ({ params }) =>
        params.id === "ntc_sms"
          ? ok({ params: "named", patterns })
          : refuse(
              409,
              "CONFLICT",
              "notification.channel_sends_no_patterns",
              "This channel sends no patterns.",
            ),
    ],
    [
      bindNotificationChannelPattern,
      ({ params, body }) => {
        const sent = body as Body<"bindNotificationChannelPattern">;
        if (sent.patternRef === "unknown")
          return refuse(
            422,
            "VALIDATION_ERROR",
            "notification.pattern_unknown",
            "The gateway does not know this code.",
          );
        const pattern: Pattern = {
          ...sent,
          params: sent.params ?? [],
          id: `ncp_new_${++made}`,
          channelId: params.id!,
        };
        patterns = [
          ...patterns.filter(
            (one) =>
              one.eventKey !== sent.eventKey ||
              one.audience !== sent.audience ||
              one.locale !== sent.locale,
          ),
          pattern,
        ];
        return ok({ check: { status: "waiting", usable: false }, pattern });
      },
    ],
    [
      unbindNotificationChannelPattern,
      ({ params }) => {
        if (!patterns.some((one) => one.id === params.patternId)) return missing();
        patterns = patterns.filter((one) => one.id !== params.patternId);
        return ok(null, 204);
      },
    ],
    [
      listNotificationEvents,
      (request) =>
        paged(
          "groups",
          GROUPS.map((group) => ({
            ...group,
            events: events.filter((one) => one.group === group.key),
          })),
          request,
        ),
    ],
    [
      getNotificationEvent,
      ({ params }) => {
        const found = eventOf(params.key);
        return found ? ok(found) : missing();
      },
    ],
    [
      updateNotificationEvent,
      ({ params, body }) =>
        changeEvent(params.key!, (one) => ({
          ...one,
          ...(body as Body<"updateNotificationEvent">),
        })),
    ],
    [
      updateNotificationEventChannel,
      ({ params, body }) => {
        const {
          audience,
          position = 0,
          ...change
        } = body as Body<"updateNotificationEventChannel">;
        return changeEvent(params.key!, (one) => ({
          ...one,
          channels: one.channels.map((step) =>
            step.channelKind === params.channelKind &&
            step.audience === audience &&
            step.position === position
              ? { ...step, ...change }
              : step,
          ),
        }));
      },
    ],
    [
      setNotificationRouteOrder,
      ({ params, body }) => {
        const { stepIds } = body as Body<"setNotificationRouteOrder">;
        return changeEvent(params.key!, (one) => ({
          ...one,
          channels: one.channels.map((step) =>
            step.id && stepIds.includes(step.id)
              ? { ...step, position: stepIds.indexOf(step.id) }
              : step,
          ),
        }));
      },
    ],
    [
      addNotificationRouteStep,
      ({ params, body }) => {
        const { audience, channelId } = body as Body<"addNotificationRouteStep">;
        const channelKind = params.channelKind as Channel["kind"];
        return changeEvent(params.key!, (one) => ({
          ...one,
          channels: [
            ...one.channels,
            {
              id: `nrs_new_${++made}`,
              channelKind,
              audience,
              channelId,
              isEnabled: true,
              position: one.channels.filter(
                (step) => step.channelKind === channelKind && step.audience === audience,
              ).length,
            },
          ],
        }));
      },
    ],
    [
      removeNotificationRouteStep,
      ({ params }) =>
        changeEvent(params.key!, (one) => ({
          ...one,
          channels: one.channels.filter(({ id }) => id !== params.stepId),
        })),
    ],
    [
      testNotificationEvent,
      ({ params }) => {
        const found = eventOf(params.key);
        if (!found) return missing();
        const answer: Trial = found.isEnabled
          ? { ok: true, correlationId: "cor_31" }
          : { ok: false, blockedBy: "event_disabled" };
        return ok(answer);
      },
    ],
    [
      getNotificationTemplate,
      (request) => {
        const { params, query } = request;
        if (!eventOf(params.key)) return missing();
        return ok(written.get(place(request, query)) ?? seeded(request, query));
      },
    ],
    [
      saveNotificationTemplate,
      (request) => {
        const { body } = request;
        const sent = body as Body<"saveNotificationTemplate">;
        const { variables } = seeded(request, body);
        const strange = [...sent.body.matchAll(/\{\{(\w+)\}\}/g)].find(
          ([, name]) => !variables.includes(name!),
        );
        if (strange) {
          return {
            ok: false,
            status: 422,
            body: {
              error: {
                code: "VALIDATION_ERROR",
                key: "notification.template_unknown_variable",
                message: "The text names a variable this event does not have.",
                details: { fields: { body: `${strange[0]} is not declared.` } },
              },
            },
          };
        }
        const saved: Template = { ...seeded(request, body), ...sent, isCustomized: true };
        written.set(place(request, body), saved);
        return ok(saved);
      },
    ],
    [
      previewNotificationTemplate,
      (request) => {
        const { params, body } = request;
        const { subject, body: text } = { ...seeded(request, body), ...body } as Template;
        const filled = (source: string) =>
          source.replace("{{customerName}}", "Negar").replace("{{orderNumber}}", "QK-10482");
        const shared = { to: "someone@example.test", unresolved: [] };
        const answer: Answer<"previewNotificationTemplate"> =
          params.channelKind === "email"
            ? { ...shared, shape: "email", subject: filled(subject), html: filled(text) }
            : { ...shared, shape: "text", text: filled(text) };
        return ok(answer);
      },
    ],
    [
      resetNotificationTemplate,
      (request) => {
        written.delete(place(request, request.body));
        return ok(seeded(request, request.body));
      },
    ],
    [
      testSendNotificationTemplate,
      ({ params, body }) => {
        const answer: Answer<"testSendNotificationTemplate"> =
          params.channelKind === "sms"
            ? {
                status: "SKIPPED",
                destination: "",
                channelKind: "sms",
                locale: String(body.locale ?? "en"),
                error: "Your account has no verified phone number.",
              }
            : {
                status: "QUEUED",
                destination: "op@example.test",
                channelKind: params.channelKind!,
                locale: String(body.locale ?? "en"),
              };
        return ok(answer);
      },
    ],
    [
      listNotificationDeliveries,
      (request) => {
        const { query } = request;
        const wanted = (["eventKey", "channelKind", "status", "userId"] as const).filter(
          (key) => query[key],
        );
        return paged(
          "deliveries",
          DELIVERIES.filter((one) => wanted.every((key) => one[key] === query[key])).map((one) =>
            // Only one delivery on its own has its tries, and why it failed.
            Object.fromEntries(
              Object.entries(one).filter(([key]) => key !== "attemptLog" && key !== "error"),
            ),
          ),
          request,
        );
      },
    ],
    [
      getNotificationDelivery,
      ({ params }) => {
        const found = DELIVERIES.find(({ id }) => id === params.id);
        return found ? ok({ delivery: found }) : missing();
      },
    ],
    [
      listChatBotUpdates,
      (request) => {
        const { status } = request.query;
        return paged(
          "updates",
          updates.filter((one) => !status || one.status === status),
          request,
        );
      },
    ],
    [
      registerChatBotWebhook,
      ({ params }) =>
        ok({
          channelId: params.channelId!,
          dialect: "telegram",
          proof: "header",
          url: `https://api.example.test/webhooks/chat/${params.channelId}`,
        }),
    ],
    [retryChatBotUpdate, ({ params }) => moveUpdate(params.id!, "PENDING")],
    [settleChatBotUpdate, ({ params }) => moveUpdate(params.id!, "SETTLED")],
    [listNotificationReminders, () => ok({ reminders })],
    [
      getNotificationReminder,
      ({ params }) => {
        const reminder = reminders.find((one) => one.key === params.key);
        return reminder ? ok({ reminder }) : missing();
      },
    ],
    [
      updateNotificationReminder,
      ({ params, body }) => {
        const found = reminders.find((one) => one.key === params.key);
        if (!found) return missing();
        const reminder: Reminder = { ...found, ...(body as Body<"updateNotificationReminder">) };
        if (reminder.isEnabled && reminder.usesOffsets && reminder.offsetsMinutes.length === 0)
          return refuse(
            422,
            "VALIDATION_ERROR",
            "notification.reminder_needs_offsets",
            "A reminder that is on needs at least one offset.",
          );
        reminders = reminders.map((one) => (one === found ? reminder : one));
        return ok({ reminder });
      },
    ],
    [
      listNotificationReminderOccurrences,
      (request) =>
        paged("occurrences", request.params.key === "order.unpaid" ? OCCURRENCES : [], request),
    ],
  ];
}
