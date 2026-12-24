import { locales } from "@/i18n/config";
import {
  getNotificationEvent,
  listNotificationChannelPatterns,
  listNotificationChannels,
  listNotificationReminderOccurrences,
  listNotificationReminders,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import { formatList, formatNumber, formatLanguage, toLatinDigits } from "@/lib/format";
import type { StatusTone } from "@/components/ui/status-chip";
import type {
  ChoiceSource,
  ConfirmDialogBinding,
  FormDialogBinding,
  ListBinding,
  PageBinding,
  Reading,
  RecordBinding,
  TableBlockBinding,
} from "@/lib/pages/binding";
import { perAnswer } from "@/lib/pages/per-answer";

import {
  BindPatternDialog,
  DeleteChannelDialog,
  DeliveryDialog,
  EditChannel,
  EventTestDialog,
  NewChannel,
  OrderDialog,
  PreviewDialog,
  ResetDialog,
  Template,
  TestDialog,
  TestSendDialog,
  VerifyDialog,
} from "./lazy";
import { Configuration } from "./Configuration";
import { deliveries } from "./deliveries";
import { EventAbout } from "./EventAbout";
import { Events } from "./Events";
import {
  audienceChip,
  health,
  inTrouble,
  kindChip,
  KINDS,
  offset,
  readableDescription,
  stepName,
  textsOf,
  thisChannel,
  thisEvent,
  thisReminder,
  when,
  type Channel,
  type NotificationEvent,
  type Reminder,
  type Route,
  type Step,
  type TextOf,
} from "./notifications";
import { Routes } from "./Routes";
import { Variables } from "./Variables";

type Pattern = Row<"listNotificationChannelPatterns", "patterns">;
type Occurrence = Row<"listNotificationReminderOccurrences", "occurrences">;

/* ---- Channels ----------------------------------------------------------- */

// In the board's order: the ones that need someone first.
const STATES: Record<string, (channel: Channel) => boolean> = {
  trouble: inTrouble,
  inactive: (channel) => !channel.isActive,
  active: (channel) => channel.isActive,
};

const destinations = (channel: Channel, { words, locale }: Reading) => {
  const taken = channel.destinationMatch ?? [];
  return taken.length === 0
    ? null
    : taken.includes("*")
      ? words("every-destination")
      : formatList(taken, { locale });
};

const channels: ListBinding<Channel> = {
  kind: "list",
  operation: listNotificationChannels,
  pick: (answer: Answer<"listNotificationChannels">) => answer.channels,
  rowId: (channel) => channel.id,
  rowName: (channel) => channel.name,
  rowParams: ({ id }) => ({ id }),
  counts: [{ words: "count-total" }, { words: "count-active", filters: { state: "active" } }],
  searchText: (channel) => `${channel.name} ${channel.type}`,
  // The states as the board's tabs, each with how many channels it holds.
  tabsFrom: "state",
  filters: {
    kind: {
      key: "kind",
      options: ({ words }) => KINDS.map((kind) => ({ value: kind, label: words(`kind.${kind}`) })),
      holds: (channel, value) => channel.kind === value,
    },
    state: {
      key: "state",
      options: ({ words }) =>
        Object.keys(STATES).map((state) => ({ value: state, label: words(`state.${state}`) })),
      holds: (channel, value) => STATES[value]?.(channel) ?? true,
    },
  },
  columns: {
    name: {
      value: (channel, reading) => {
        const list = destinations(channel, reading);
        return {
          title: channel.name,
          subtitle: list === null ? null : reading.words("destinations", { list }),
        };
      },
    },
    kind: { value: (channel, reading) => kindChip(channel.kind, reading) },
    type: { value: (channel) => channel.type },
    health: { value: health },
    def: { value: (channel) => channel.isDefault },
    on: { value: (channel) => channel.isActive },
  },
};

const counted = (value: number | undefined, { locale }: Reading) =>
  value === undefined ? null : formatNumber(value, { locale });

const patterns: TableBlockBinding<Pattern> = {
  kind: "table",
  operation: listNotificationChannelPatterns,
  pick: (answer: Answer<"listNotificationChannelPatterns">) => answer.patterns,
  rowId: (pattern) => pattern.id,
  rowName: (pattern) => `${pattern.eventKey} · ${pattern.locale}`,
  empty: "no-patterns",
  columns: {
    ev: { value: (pattern) => pattern.eventKey },
    aud: { value: (pattern, reading) => audienceChip(pattern.audience, reading) },
    loc: { value: (pattern) => pattern.locale },
    ref: { value: (pattern) => pattern.patternRef },
    p: {
      value: ({ params }, { words, locale }) =>
        params.length === 0
          ? null
          : formatList(
              params.map(({ param, variable }) => words("parameter", { param, variable })),
              { locale },
            ),
    },
  },
};

const channel: RecordBinding<Channel> = {
  kind: "record",
  source: thisChannel,
  title: (one) => one.name,
  subtitle: (one, reading) => {
    const list = destinations(one, reading);
    return list === null ? one.type : `${one.type} · ${reading.words("destinations", { list })}`;
  },
  chips: (one, reading) => {
    const { words } = reading;
    return [
      one.isActive
        ? { label: words("state.active"), tone: "success" }
        : { label: words("state.inactive"), tone: "neutral" },
      ...(one.isDefault
        ? [
            {
              label: words("default-for", { kind: words(`kind.${one.kind}`) }),
              tone: "info" as const,
            },
          ]
        : []),
      health(one, reading),
    ];
  },
  blocks: {
    callout: {
      kind: "callout",
      when: (one: Channel) =>
        one.deliveryHealth?.state === "degraded" &&
        one.deliveryHealth.accepted !== undefined &&
        one.deliveryHealth.delivered !== undefined,
      values: ({ deliveryHealth, health: connection }: Channel, reading) => ({
        accepted: counted(deliveryHealth?.accepted, reading) ?? "",
        delivered: counted(deliveryHealth?.delivered, reading) ?? "",
        error: connection?.lastError || reading.words("no-error"),
      }),
    },
    "overview.stats": {
      kind: "stats",
      items: {
        accepted: {
          value: (one: Channel, reading) => counted(one.deliveryHealth?.accepted, reading),
        },
        delivered: {
          value: (one: Channel, reading) => counted(one.deliveryHealth?.delivered, reading),
        },
        "awaiting-receipt": {
          value: (one: Channel, reading) => counted(one.deliveryHealth?.pending, reading),
        },
        undelivered: {
          value: (one: Channel, reading) => counted(one.deliveryHealth?.undelivered, reading),
        },
      },
    },
    "overview.configuration": { kind: "custom", Component: Configuration },
    "overview.connection-health": {
      kind: "fields",
      rows: {
        state: {
          value: ({ health: connection }: Channel, { words }) => {
            const status = connection?.status;
            const tones: Record<string, StatusTone> = { open: "danger", probing: "warning" };
            return status && { label: words(`health.${status}`), tone: tones[status] ?? "success" };
          },
        },
        "success-rate": {
          value: ({ health: connection }: Channel, { words }) =>
            connection?.successCount === undefined || connection.failureCount === undefined
              ? null
              : words("attempts", {
                  succeeded: connection.successCount,
                  failed: connection.failureCount,
                }),
        },
        "last-success": {
          value: (one: Channel, reading) => when(one.health?.lastSuccessAt, reading),
        },
        "last-failure": {
          value: ({ health: connection }: Channel, reading) => {
            const at = when(connection?.lastFailureAt, reading);
            return at && connection?.lastError ? `${at} · ${connection.lastError}` : at;
          },
        },
      },
    },
    "approved-patterns.patterns": patterns,
  },
};

const deactivate: ConfirmDialogBinding<Channel> = {
  kind: "confirm",
  request: ({ id }) => ({
    params: { id },
    body: { isActive: false } satisfies Body<"updateNotificationChannel">,
  }),
};

const unbindPattern: ConfirmDialogBinding<Pattern> = {
  kind: "confirm",
  request: (pattern) => ({ params: { patternId: pattern.id } }),
};

/* ---- Events ------------------------------------------------------------- */

const texts: TableBlockBinding<TextOf> = {
  kind: "table",
  operation: getNotificationEvent,
  pick: perAnswer((event: NotificationEvent) => textsOf(event, locales)),
  rowId: ({ kind, audience, locale }) => `${kind}:${audience}:${locale}`,
  rowName: ({ kind, audience, locale }, { words, locale: reader }) =>
    words("text-of", {
      kind: words(`kind.${kind}`),
      language: formatLanguage(locale, { locale: reader }),
      audience: words(`audience.${audience}`),
    }),
  rowParams: ({ kind }) => ({ channelKind: kind }),
  empty: "no-texts",
  columns: {
    k: { value: ({ kind }, reading) => kindChip(kind, reading) },
    l: { value: ({ locale }, { locale: reader }) => formatLanguage(locale, { locale: reader }) },
    a: { value: ({ audience }, { words }) => words(`audience.${audience}`) },
  },
};

const event: RecordBinding<NotificationEvent> = {
  kind: "record",
  source: thisEvent,
  title: (one) => one.label,
  subtitle: (one) => [one.key, readableDescription(one.description)].filter(Boolean).join(" · "),
  chips: (one, { words }) => [
    one.isEnabled
      ? { label: words("on"), tone: "success" }
      : { label: words("off"), tone: "neutral" },
    ...(one.smsForm
      ? [
          {
            label: words("sms-form", { form: words(`sms.${one.smsForm}`) }),
            tone: "info" as const,
          },
        ]
      : []),
  ],
  blocks: {
    "routes.routes": { kind: "custom", Component: Routes },
    "routes.variables": { kind: "custom", Component: Variables },
    // The server has a name for the group only in the list of events.
    "routes.about": { kind: "custom", Component: EventAbout },
    "texts.texts": texts,
  },
};

const eventSettings: FormDialogBinding<NotificationEvent> = {
  kind: "form",
  fields: {
    on: { name: "isEnabled" },
    sms: {
      name: "smsForm",
      values: { "pattern-only": "pattern", "text-only": "text", either: "either" },
    },
  },
  initial: ({ isEnabled, smsForm }) => ({ isEnabled, smsForm }),
  request: ({ isEnabled, smsForm }, _page, { key }) => ({
    params: { key },
    body: {
      isEnabled: isEnabled === true,
      ...(smsForm ? { smsForm: smsForm as NonNullable<NotificationEvent["smsForm"]> } : {}),
    } satisfies Body<"updateNotificationEvent">,
  }),
};

const eventOff: ConfirmDialogBinding<NotificationEvent> = {
  kind: "confirm",
  typed: ({ key }) => key,
  request: ({ key }) => ({
    params: { key },
    body: { isEnabled: false } satisfies Body<"updateNotificationEvent">,
  }),
};

/** No channel of its own: the server picks an active one. A select has no empty value. */
const ANY = "any";

const channelsOfKind: ChoiceSource = {
  operation: listNotificationChannels,
  pick: (answer: Answer<"listNotificationChannels">) => answer.channels,
  choice: (one: Channel, _page, { kind }: Pick<Route, "kind">) =>
    one.kind === kind ? { value: one.id, label: one.name } : null,
};

const route: FormDialogBinding<Step> = {
  kind: "form",
  fields: {
    on: { name: "isEnabled" },
    ch: {
      name: "channelId",
      choices: {
        ...channelsOfKind,
        pick: perAnswer((answer: Answer<"listNotificationChannels">) => [null, ...answer.channels]),
        choice: (one: Channel | null, _page, { kind }: Step, { words }) =>
          one === null
            ? { value: ANY, label: words("any-channel") }
            : one.kind === kind
              ? { value: one.id, label: one.name }
              : null,
      },
    },
  },
  initial: ({ isEnabled, channelId }) => ({ isEnabled, channelId: channelId ?? ANY }),
  request: ({ isEnabled, channelId }, _page, step) => ({
    params: { channelKind: step.kind },
    body: {
      audience: step.audience,
      position: step.position,
      isEnabled: isEnabled === true,
      channelId: channelId && channelId !== ANY ? String(channelId) : null,
    } satisfies Body<"updateNotificationEventChannel">,
  }),
};

const addStep: FormDialogBinding<Route> = {
  kind: "form",
  fields: {
    ch: {
      name: "channelId",
      choices: {
        ...channelsOfKind,
        choice: (one: Channel, _page, { kind, steps }: Route) =>
          one.kind === kind && !steps.some(({ channelId }) => channelId === one.id)
            ? { value: one.id, label: one.name }
            : null,
      },
    },
  },
  request: ({ channelId }, _page, { kind, audience }) => ({
    params: { channelKind: kind },
    body: { audience, channelId: String(channelId) } satisfies Body<"addNotificationRouteStep">,
  }),
};

const removeStep: ConfirmDialogBinding<Step> = {
  kind: "confirm",
  values: (step, reading) => ({ name: stepName(step, reading) }),
  request: ({ stepId }) => ({ params: { stepId: stepId! } }),
};

/* ---- Reminders ---------------------------------------------------------- */

const offsets = ({ usesOffsets, offsetsMinutes }: Reminder, reading: Reading) =>
  usesOffsets ? offsetsMinutes.map((one) => offset(one, reading)) : [reading.words("own-timing")];

const reminders: ListBinding<Reminder> = {
  kind: "list",
  operation: listNotificationReminders,
  pick: (answer: Answer<"listNotificationReminders">) => answer.reminders,
  rowId: (one) => one.key,
  rowName: (one) => one.label,
  rowParams: ({ key }) => ({ key }),
  counts: [{ words: "count-reminders" }],
  columns: {
    r: { value: (one) => ({ title: one.label, subtitle: readableDescription(one.description) }) },
    ev: { value: (one) => one.eventKey },
    off: {
      value: (one, reading) =>
        offsets(one, reading).map((label) => ({ label, tone: "neutral" as const })),
    },
    batch: { value: (one) => one.batchLimit },
    // Both ways through its settings: one that is on needs a time to go with it.
    on: { value: (one) => one.isEnabled, toggle: { on: "set-up", off: "set-up" } },
  },
};

const OCCURRENCE_TONES: Record<Occurrence["status"], StatusTone> = {
  PENDING: "info",
  SENT: "success",
  SKIPPED: "warning",
  CANCELLED: "neutral",
};

const occurrences: TableBlockBinding<Occurrence> = {
  kind: "table",
  operation: listNotificationReminderOccurrences,
  rowId: (one) => one.id,
  rowName: (one) => `${one.subjectType} ${one.subjectId}`,
  empty: "no-occurrences",
  columns: {
    sub: { value: (one) => `${one.subjectType} ${one.subjectId}` },
    off: { value: (one, reading) => offset(one.offsetMinutes, reading) },
    due: { value: (one) => one.dueAt, sort: "dueAt" },
    s: {
      value: ({ status }, { words }) => ({
        label: words(`status.${status}`),
        tone: OCCURRENCE_TONES[status],
      }),
    },
    why: { value: (one) => one.reason },
  },
};

const reminder: RecordBinding<Reminder> = {
  kind: "record",
  source: thisReminder,
  title: (one) => one.label,
  subtitle: (one) =>
    [one.key, one.eventKey, readableDescription(one.description)].filter(Boolean).join(" · "),
  chips: (one, { words }) => [
    one.isEnabled
      ? { label: words("on"), tone: "success" }
      : { label: words("off"), tone: "neutral" },
  ],
  blocks: {
    "settings.fields": {
      kind: "fields",
      rows: {
        offsets: {
          value: (one: Reminder, reading) =>
            formatList(offsets(one, reading), { locale: reading.locale }),
        },
        "per-scan": { value: (one: Reminder) => one.batchLimit },
        "last-changed": { value: (one: Reminder, reading) => when(one.updatedAt, reading) },
      },
    },
    "occurrences.what-became-of-them": occurrences,
  },
};

/** What was typed, as whole minutes. Persian digits count too. */
const minutes = (value: unknown) =>
  (Array.isArray(value) ? value : []).map((one) => Number(toLatinDigits(String(one)).trim()));

const setUp: FormDialogBinding<Reminder> = {
  kind: "form",
  fields: {
    on: { name: "isEnabled" },
    off: { name: "offsetsMinutes", rules: { max: 6 } },
    batch: { name: "batchLimit", rules: { min: 1, max: 1000 } },
  },
  initial: ({ isEnabled, offsetsMinutes, batchLimit }) => ({
    isEnabled,
    offsetsMinutes: offsetsMinutes.map(String),
    batchLimit,
  }),
  request: ({ isEnabled, offsetsMinutes, batchLimit }, _page, { key, usesOffsets }) => ({
    params: { key },
    body: {
      isEnabled: isEnabled === true,
      // One that keeps its own timing is refused any.
      ...(usesOffsets ? { offsetsMinutes: minutes(offsetsMinutes) } : {}),
      ...(typeof batchLimit === "number" ? { batchLimit } : {}),
    } satisfies Body<"updateNotificationReminder">,
  }),
};

const reminderOff: ConfirmDialogBinding<Reminder> = {
  kind: "confirm",
  request: ({ key }) => ({
    params: { key },
    body: { isEnabled: false } satisfies Body<"updateNotificationReminder">,
  }),
};

export const binding: PageBinding = {
  recordName: (one: Channel | NotificationEvent | Reminder) =>
    "name" in one ? one.name : one.label,
  views: {
    channels,
    channel,
    channelNew: { kind: "custom", Component: NewChannel },
    channelEdit: { kind: "custom", Component: EditChannel },
    events: { kind: "custom", Component: Events },
    event,
    template: { kind: "custom", Component: Template },
    reminders,
    reminder,
    deliveries,
  },
  actions: {
    deactivate: { when: (one: Channel) => one.isActive },
    "switch-the-event-off": { when: (one: NotificationEvent) => one.isEnabled },
    "switch-off": { when: (one: Reminder) => one.isEnabled },
    "remove-step": { when: (step: Step) => !step.primary && step.stepId !== undefined },
    "edit-text": { query: ({ audience, locale }: TextOf) => ({ audience, locale }) },
  },
  dialogs: {
    verify: { kind: "custom", Component: VerifyDialog },
    test: { kind: "custom", Component: TestDialog },
    deleteChannel: { kind: "custom", Component: DeleteChannelDialog },
    deactivate,
    bindPattern: { kind: "custom", Component: BindPatternDialog },
    unbindPattern,
    eventSettings,
    eventOff,
    eventTest: { kind: "custom", Component: EventTestDialog },
    route,
    order: { kind: "custom", Component: OrderDialog },
    addStep,
    removeStep,
    preview: { kind: "custom", Component: PreviewDialog },
    testSend: { kind: "custom", Component: TestSendDialog },
    reset: { kind: "custom", Component: ResetDialog },
    reminder: setUp,
    reminderOff,
    delivery: { kind: "custom", Component: DeliveryDialog },
  },
};
