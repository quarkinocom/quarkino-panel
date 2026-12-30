import {
  addNotificationRouteStep,
  getNotificationChannel,
  getNotificationEvent,
  getNotificationReminder,
  listChatBotUpdates,
  listNotificationEvents,
  listNotificationReminders,
  setNotificationRouteOrder,
  testNotificationEvent,
  updateNotificationEvent,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import { formatDateTime } from "@/lib/format";
import type { Chip, ColumnBindings, Reading, RecordSource, RowSource } from "@/lib/pages/binding";
import { humanised } from "@/lib/pages/described-fields";
import type { PageAction, PageCard, PageColumn } from "@/lib/pages/schema";

export type Channel = Answer<"getNotificationChannel">;
export type Kind = Channel["kind"];
export type ConfigField = NonNullable<Channel["configFields"]>[number];
export type NotificationEvent = Answer<"getNotificationEvent">;
export type EventGroup = Row<"listNotificationEvents", "groups">;
export type Audience = Body<"updateNotificationEventChannel">["audience"];
export type Reminder = Answer<"getNotificationReminder">["reminder"];

export const thisChannel: RecordSource<Channel> = { operation: getNotificationChannel };
export const thisEvent: RecordSource<NotificationEvent> = { operation: getNotificationEvent };
export const thisReminder: RecordSource<Reminder> = {
  operation: getNotificationReminder,
  pick: (answer: Answer<"getNotificationReminder">) => answer.reminder,
};

/* ---- Variables ---------------------------------------------------------- */

export type VariableInfo = NotificationEvent["variableInfo"][number];

/**
 * An event's variables, in its own order, with what the server says of each.
 *
 * The server names each one's label by a key of its own catalogue
 * (`notification.variable.<name>`) and serves the words nowhere the panel can
 * read them, so a variable is called by its name, `{{name}}` — which is also
 * what is written into the text — and shown with an example where the server
 * has an honest one.
 */
export const variablesOf = ({
  variables,
  variableInfo,
}: {
  variables: readonly string[];
  variableInfo?: readonly VariableInfo[] | null;
}): { name: string; example: string | null }[] =>
  variables.map((name) => ({
    name,
    example: variableInfo?.find((info) => info.name === name)?.example ?? null,
  }));

/** A variable as a text names it. */
export const placeholderOf = (name: string) => `{{${name}}}`;

export const when = (at: string | null | undefined, { locale }: Reading) =>
  at ? formatDateTime(at, { locale }) : null;

/* ---- Kinds and audiences ------------------------------------------------ */

export const KINDS: readonly Kind[] = ["email", "sms", "push", "chat", "inbox"];

const KIND_TONES: Record<Kind, Chip["tone"]> = {
  email: "info",
  sms: "info",
  push: "neutral",
  chat: "neutral",
  inbox: "neutral",
};

export const kindChip = (kind: Kind, { words }: Reading): Chip => ({
  label: words(`kind.${kind}`),
  tone: KIND_TONES[kind],
});

export const audienceChip = (audience: Audience, { words }: Reading): Chip => ({
  label: words(`audience.${audience}`),
  tone: audience === "USER" ? "info" : "neutral",
});

/* ---- Channels ----------------------------------------------------------- */

export function health(channel: Channel, { words }: Reading): Chip {
  if (channel.available === false) return { label: words("health.unavailable"), tone: "neutral" };
  const status = channel.health?.status;
  if (status === "open") return { label: words("health.open"), tone: "danger" };
  if (status === "probing") return { label: words("health.probing"), tone: "warning" };
  const delivery = channel.deliveryHealth?.state;
  if (delivery === "degraded") return { label: words("health.degraded"), tone: "warning" };
  if (delivery === "healthy") return { label: words("health.healthy"), tone: "success" };
  return { label: words("health.unreported"), tone: "neutral" };
}

export const inTrouble = (channel: Channel) =>
  channel.health?.status === "open" ||
  channel.health?.status === "probing" ||
  channel.deliveryHealth?.state === "degraded";

/** The fields an operator fills. The rest the server writes itself. */
export const ownFields = (fields: readonly ConfigField[] | undefined) =>
  (fields ?? []).flatMap((field) =>
    field.name && !field.systemOwned ? [{ ...field, name: field.name }] : [],
  );

/** A secret never comes back. In its place the server says whether it holds one. */
export const holdsSecret = (config: Channel["config"], name: string) =>
  config[`has${name.charAt(0).toUpperCase()}${name.slice(1)}`] === true;

/** A field's name in words. One only a module declares is its name, made readable. */
export const fieldLabel = (name: string, { words }: Reading, has: (key: string) => boolean) =>
  has(`field.${name}`) ? words(`field.${name}`) : humanised(name);

/** The design has it in a menu above the list, and a list has only buttons there. */
export const TO_BOTS: PageAction = {
  id: "bots",
  label: "words.bots",
  icon: "message",
  operation: listChatBotUpdates,
  to: "view:bots",
};
export const TO_REMINDERS: PageAction = {
  id: "reminders",
  label: "words.reminders",
  icon: "clock",
  operation: listNotificationReminders,
  to: "view:reminders",
};

/* ---- Events ------------------------------------------------------------- */

/** An event with what only its group says. */
export type EventRow = NotificationEvent & {
  mandatory: boolean;
  marketing: boolean;
};

/** The server answers groups, each with its events. */
export const eventGroups: RowSource<EventGroup> = {
  operation: listNotificationEvents,
  rowId: (group) => group.key,
  rowName: (group) => group.label,
};

export const eventRows: RowSource<EventRow> = {
  operation: listNotificationEvents,
  rowId: (event) => event.key,
  rowName: (event) => event.label,
  rowParams: ({ key }) => ({ key }),
};

export const flatten = (groups: readonly EventGroup[]): EventRow[] =>
  groups.flatMap(({ mandatory, marketing, events }) =>
    events.map((event) => ({ ...event, mandatory, marketing })),
  );

/** Whether any of its routes would carry it. One without cannot be switched on. */
export const hasRoute = ({ channels }: Pick<NotificationEvent, "channels">) =>
  channels.some(({ isEnabled }) => isEnabled !== false);

/** The events narrowed to, as the board's tabs have them. */
export const EVENT_STATES: Record<string, (event: EventRow) => boolean> = {
  off: ({ isEnabled }) => !isEnabled,
  on: ({ isEnabled }) => isEnabled,
  mandatory: ({ mandatory }) => mandatory,
};

export const EVENT_COLUMNS: readonly PageColumn[] = [
  { id: "event", label: "words.col.event", kind: "title" },
  { id: "group", label: "words.col.group", kind: "chips" },
  { id: "audience", label: "words.col.audience", kind: "chips" },
  { id: "routes", label: "words.col.routes", kind: "chips" },
  { id: "sms", label: "words.col.sms", kind: "text" },
  { id: "on", label: "words.col.on", kind: "toggle" },
];

export const EVENT_CARD: PageCard = {
  title: "event",
  chips: ["group"],
  meta: ["routes"],
  end: "on",
};

export const EVENT_ACTIONS: readonly PageAction[] = [
  {
    id: "open",
    label: "words.open",
    icon: "eye",
    operation: getNotificationEvent,
    to: "view:event",
  },
  {
    id: "event-settings",
    label: "words.event-settings",
    icon: "sliders",
    operation: updateNotificationEvent,
    to: "dialog:eventSettings",
  },
  {
    id: "send-me-a-test",
    label: "words.send-test",
    icon: "send",
    operation: testNotificationEvent,
    to: "dialog:eventTest",
  },
  {
    id: "switch-the-event-on",
    label: "words.switch-on",
    icon: "toggle",
    operation: updateNotificationEvent,
    to: "dialog:eventOn",
  },
  {
    id: "switch-the-event-off",
    label: "words.switch-off",
    icon: "toggle",
    tone: "danger",
    operation: updateNotificationEvent,
    to: "dialog:eventOff",
  },
];

/** The kinds an event has a route on, each once. */
const routedKinds = (event: NotificationEvent) =>
  KINDS.filter((kind) =>
    event.channels.some((route) => route.channelKind === kind && route.isEnabled !== false),
  );

export const eventColumns: ColumnBindings<EventRow> = {
  // What sends it and who gets it, in the core's own words, beside its switch.
  event: {
    value: (event) => ({ title: event.label, subtitle: event.description || event.key }),
    sort: "key",
  },
  group: {
    value: (event, { words }) => [
      { label: event.groupLabel, tone: "neutral" },
      ...(event.mandatory ? [{ label: words("mandatory"), tone: "danger" as const }] : []),
      ...(event.marketing ? [{ label: words("marketing"), tone: "warning" as const }] : []),
    ],
  },
  audience: {
    value: (event, reading) => [
      ...(event.audienceUser ? [audienceChip("USER", reading)] : []),
      ...(event.audienceAdmin ? [audienceChip("ADMIN", reading)] : []),
    ],
  },
  routes: {
    value: (event, reading) =>
      hasRoute(event)
        ? routedKinds(event).map((kind) => kindChip(kind, reading))
        : [{ label: reading.words("routes-off"), tone: "warning" as const }],
  },
  sms: { value: (event, { words }) => event.smsForm && words(`sms.${event.smsForm}`) },
  on: {
    value: (event) => event.isEnabled,
    toggle: { on: "switch-the-event-on", off: "switch-the-event-off" },
  },
};

/* ---- Routes ------------------------------------------------------------- */

/** One step of a route, with what says which one it is. */
export interface Step {
  /** Left out where the server names none, and then it cannot be moved or removed. */
  stepId?: string;
  kind: Kind;
  audience: Audience;
  channelId: string | null;
  channelName: string;
  channelType?: string;
  isEnabled: boolean;
  position: number;
  /** Its place in the route, counted from one. */
  number: number;
  primary: boolean;
}

/** The steps of one kind for one audience, the primary first. */
export interface Route {
  kind: Kind;
  audience: Audience;
  steps: readonly Step[];
}

export const routeName = (
  { kind, audience }: Pick<Route, "kind" | "audience">,
  { words }: Reading,
) => words("route-of", { kind: words(`kind.${kind}`), audience: words(`audience.${audience}`) });

export function routesOf(
  event: NotificationEvent,
  channels: readonly Channel[],
  { words }: Reading,
): Route[] {
  const found = new Map<string, Step[]>();
  for (const one of event.channels) {
    const { channelKind: kind, audience = "BOTH", channelId = null } = one;
    if (!kind) continue;
    const channel = channels.find(({ id }) => id === channelId);
    const place = `${kind}:${audience}`;
    found.set(place, [
      ...(found.get(place) ?? []),
      {
        stepId: one.id,
        kind,
        audience,
        channelId,
        channelName: channel?.name ?? words(channelId === null ? "any-channel" : "unknown-channel"),
        channelType: channel?.type,
        isEnabled: one.isEnabled !== false,
        position: one.position ?? 0,
        number: 0,
        primary: false,
      },
    ]);
  }
  return [...found.values()]
    .map((steps) =>
      steps
        .toSorted((one, other) => one.position - other.position)
        .map((step, index) => ({ ...step, number: index + 1, primary: index === 0 })),
    )
    .map((steps) => ({ kind: steps[0]!.kind, audience: steps[0]!.audience, steps }))
    .toSorted((one, other) => KINDS.indexOf(one.kind) - KINDS.indexOf(other.kind));
}

export const stepName = (step: Step, { words }: Reading) =>
  words("step-name", { step: step.number, channel: step.channelName });

export const stepColumns: ColumnBindings<Step> = {
  pos: { value: (step) => step.number },
  ch: { value: (step) => ({ title: step.channelName, subtitle: step.channelType }) },
  role: {
    value: (step, { words }) =>
      step.primary
        ? { label: words("primary"), tone: "info" }
        : { label: words("fallback"), tone: "neutral" },
  },
  on: {
    value: (step) => step.isEnabled,
    toggle: { on: "route-settings", off: "route-settings" },
  },
};

/** A route as its own test is told of it: only the first step that is on is tried. */
export const TEST_ROUTE: PageAction = {
  id: "test-route",
  label: "words.test-route",
  icon: "send",
  operation: testNotificationEvent,
  to: "dialog:routeTest",
};
/** What each route offers. The page draws every one, so the config has no one place for them. */
export const ORDER_STEPS: PageAction = {
  id: "order-steps",
  label: "words.order-steps",
  icon: "sort",
  operation: setNotificationRouteOrder,
  to: "dialog:order",
};
export const ADD_STEP: PageAction = {
  id: "add-step",
  label: "words.add-step",
  icon: "plus",
  operation: addNotificationRouteStep,
  to: "dialog:addStep",
};

/* ---- Texts -------------------------------------------------------------- */

/** One text of an event: a kind, an audience and a language. */
export interface TextOf {
  kind: Kind;
  audience: Audience;
  locale: string;
}

/** The texts the event's routes send, in each of the panel's languages. */
export const textsOf = (event: NotificationEvent, languages: readonly string[]): TextOf[] => {
  const places = new Map<string, Omit<TextOf, "locale">>();
  for (const { channelKind: kind, audience = "BOTH" } of event.channels)
    if (kind) places.set(`${kind}:${audience}`, { kind, audience });
  return [...places.values()]
    .toSorted((one, other) => KINDS.indexOf(one.kind) - KINDS.indexOf(other.kind))
    .flatMap((place) => languages.map((locale) => ({ ...place, locale })));
};

/** What the page of one text, and the dialogs over it, are about. */
export interface OpenText extends TextOf {
  eventKey: string;
  name: string;
}

/* ---- Reminders ---------------------------------------------------------- */

const HOUR = 60;
const DAY = 24 * HOUR;

/** 1440 minutes are a day to whoever reads them. */
export function offset(minutes: number, { words }: Reading): string {
  if (minutes % DAY === 0) return words("days", { n: minutes / DAY });
  if (minutes % HOUR === 0) return words("hours", { n: minutes / HOUR });
  return words("minutes", { n: minutes });
}

/**
 * The server's description of an event or reminder, as words to read.
 *
 * Core writes these as notes to its own developers: an issue number in front,
 * `code` in backticks. Neither is for an operator, so the issue references are
 * dropped and the code is said as the plain words it is. Nothing is rendered as
 * markup. Empty once that is done, it is not said at all.
 */
export function readableDescription(description: string | null | undefined): string | undefined {
  if (!description) return undefined;
  const words = description
    .replace(/\(\s*#\d+(?:\s*[,;]\s*#?\d+)*\s*\)/g, "")
    .replace(/`+([^`]*)`+/g, "$1")
    .replace(/`/g, "")
    .replace(/\s+([.,;:])/g, "$1")
    .replace(/\s{2,}/g, " ")
    .trim();
  return words || undefined;
}
