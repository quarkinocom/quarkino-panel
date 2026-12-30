import {
  getHelpdeskDepartmentSettings,
  getHelpdeskWidget,
  listDepartments,
  listHelpdeskOperators,
  listHelpdeskWidgets,
  putHelpdeskDepartmentSettings,
  updateHelpdeskWidget,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import { formatDate, formatList } from "@/lib/format";
import type { FormValues } from "@/lib/forms/types";
import type {
  Chip,
  ChoiceSource,
  FieldBinding,
  FieldChoice,
  FormBinding,
  FormDialogBinding,
  ListBinding,
  PageBinding,
  Reading,
  RecordBinding,
} from "@/lib/pages/binding";
import { defaultTimeZone, locales } from "@/i18n/config";

import { named, nameOf } from "../helpdesk/desk";
import { DATES, WEEK } from "./field-controls";
import { datesOf, officeHoursOf, weekOf, type DateHours, type Week } from "./hours";
import { Install, SigningNote } from "./install";
import { SecretDialog } from "./SecretDialog";
import { TeamAgentsHead, TeamQueueHead, TeamsTabs, WidgetsTabs } from "./settings-tabs";
import {
  FEATURES,
  LOOK,
  TEXT_LENGTHS,
  TEXTS,
  widgetValues,
  writtenWidget,
  type Opened,
  type Widget,
} from "./widgets";

type Team = Row<"listDepartments", "departments">;
type Operator = Row<"listHelpdeskOperators", "operators">;
type Settings = Answer<"getHelpdeskDepartmentSettings">;

const figure = (value: unknown): number | null => (typeof value === "number" ? value : null);

/* ---- Teams ---------------------------------------------------------------- */

const teams: ListBinding<Team> = {
  kind: "list",
  operation: listDepartments,
  Above: TeamsTabs,
  rowId: ({ id }) => id,
  rowName: ({ name }, reading) => named(name, reading),
  rowParams: ({ id }) => ({ id }),
  columns: {
    name: { value: ({ name, key }, reading) => ({ title: named(name, reading), subtitle: key }) },
    active: {
      value: ({ isActive }, { words }): Chip =>
        isActive
          ? { label: words("active"), tone: "success" }
          : { label: words("inactive"), tone: "neutral" },
    },
  },
};

/** The three every instance has. Those a plugin adds come after them, by their own names. */
const STRATEGIES = {
  "by-hand": "manual",
  "in-turn": "round_robin",
  "fewest-first": "least_loaded",
} as const;

const PROBLEMS = [
  "hours-unreadable",
  "hours-backwards",
  "hours-overlap",
  "date-missing",
  "date-twice",
] as const;
const problems = ({ words }: Reading) => ({
  problems: Object.fromEntries(PROBLEMS.map((problem) => [problem, words(problem)])),
});

const zoneChoices = (): FieldChoice[] =>
  Intl.supportedValuesOf("timeZone").map((zone) => ({ value: zone, label: zone }));

/** What of the form differs from what is there: a field left alone is not sent. */
function changesOf(values: FormValues, { settings }: Settings) {
  const zone = typeof values.timeZone === "string" ? values.timeZone : defaultTimeZone;
  const hours = officeHoursOf(zone, values.weekly as Week, values.holidays as DateHours[]);
  const stored = settings.officeHours;
  const before = stored && officeHoursOf(stored.timeZone, weekOf(stored), datesOf(stored));
  const queue = figure(values.maxQueueLength);
  const chats = figure(values.maxConcurrentChats);
  return {
    ...(values.routingStrategy !== settings.routingStrategy && {
      routingStrategy: String(values.routingStrategy),
    }),
    ...(JSON.stringify(hours) !== JSON.stringify(before) && { officeHours: hours }),
    ...(queue !== settings.maxQueueLength && { maxQueueLength: queue }),
    ...(chats !== settings.maxConcurrentChats && { maxConcurrentChats: chats }),
  } satisfies Body<"putHelpdeskDepartmentSettings">;
}

const team: FormBinding<Settings> = {
  kind: "form",
  Above: TeamQueueHead,
  fields: {
    routingStrategy: {
      name: "routingStrategy",
      values: STRATEGIES,
      choices: {
        operation: getHelpdeskDepartmentSettings,
        pick: ({ strategies }: Settings) =>
          strategies.filter((one) => !Object.values<string>(STRATEGIES).includes(one)),
        choice: (name: string, _page, _about, { words }) => ({
          value: name,
          label: words("strategy-own", { name }),
        }),
      },
      errors: ["helpdesk.routing_strategy_unknown"],
    },
    tz: { name: "timeZone", options: zoneChoices, keepsOwn: true },
    weekly: {
      name: "weekly",
      control: WEEK,
      config: problems,
      // Its place inside the hours is marked by the control itself.
      errors: ["officeHours", "helpdesk.office_hours_invalid"],
    },
    holidays: { name: "holidays", control: DATES, config: problems },
    maxQueueLength: { name: "maxQueueLength", rules: { min: 0, max: 10_000 } },
    maxConcurrentChats: { name: "maxConcurrentChats", rules: { min: 1, max: 100 } },
  },
  edit: {
    source: { operation: getHelpdeskDepartmentSettings },
    operation: putHelpdeskDepartmentSettings,
    name: () => "",
    initial: ({ settings }) => ({
      routingStrategy: settings.routingStrategy,
      timeZone: settings.officeHours?.timeZone ?? defaultTimeZone,
      weekly: weekOf(settings.officeHours),
      holidays: datesOf(settings.officeHours),
      maxQueueLength: settings.maxQueueLength,
      maxConcurrentChats: settings.maxConcurrentChats,
    }),
    request: (values, _page, record) => ({ body: changesOf(values, record) }),
  },
};

const STATUS_TONE: Readonly<Record<string, Chip["tone"]>> = {
  ONLINE: "success",
  AWAY: "warning",
  OFFLINE: "neutral",
};

const agents: ListBinding<Operator> = {
  kind: "list",
  operation: listHelpdeskOperators,
  query: ({ id = "" }) => ({ filters: { departmentId: id } }),
  Above: TeamAgentsHead,
  rowId: ({ id }) => id,
  rowName: (one) => nameOf(one) || one.id,
  columns: {
    name: { value: (one) => nameOf(one) || one.id },
    st: {
      value: ({ status }, { words }): Chip => ({
        label: words(status),
        tone: STATUS_TONE[status] ?? "neutral",
      }),
    },
    load: { value: ({ chat }) => chat.load },
    limit: { value: ({ chat }) => chat.limit },
    src: { value: ({ chat }, { words }) => words(`limit-${chat.limitSource}`) },
  },
};

const limit: FormDialogBinding<Operator> = {
  kind: "form",
  fields: { n: { name: "maxConcurrentChats", rules: { min: 1, max: 100 } } },
  initial: ({ chat }) => ({ maxConcurrentChats: chat.limitSource === "own" ? chat.limit : null }),
  request: (values, _page, { id }) => ({
    params: { userId: id },
    body: {
      maxConcurrentChats: figure(values.maxConcurrentChats),
    } satisfies Body<"putHelpdeskOperatorChatLimit">,
  }),
};

/* ---- Widgets -------------------------------------------------------------- */

const STATE_TONE = { active: "success", inactive: "neutral", revoked: "danger" } as const;
const stateChip = ({ state }: Pick<Widget, "state">, { words }: Reading): Chip => ({
  label: words(state),
  tone: STATE_TONE[state],
});
const live = ({ state }: Pick<Widget, "state">) => state !== "revoked";
const isOn = ({ state }: Pick<Widget, "state">) => state === "active";
const isOff = ({ state }: Pick<Widget, "state">) => state === "inactive";
const identity = ({ identityMode }: Pick<Widget, "identityMode">, { words }: Reading) =>
  words(`identity-${identityMode}`);

const widgets: ListBinding<Widget> = {
  kind: "list",
  operation: listHelpdeskWidgets,
  Above: WidgetsTabs,
  rowId: ({ id }) => id,
  rowName: ({ name }) => name,
  rowParams: ({ id }) => ({ id }),
  columns: {
    name: { value: ({ name, key }) => ({ title: name, subtitle: key }), sort: "name" },
    sites: {
      value: ({ allowedOrigins: [first, ...rest] }, { words }) =>
        first === undefined
          ? { title: words("no-site"), subtitle: words("shown-nowhere") }
          : {
              title: first,
              subtitle: rest.length > 0 ? words("more-sites", { count: rest.length }) : null,
            },
    },
    id: { value: identity },
    state: { value: stateChip },
  },
  filters: {
    state: {
      key: "state",
      options: ({ words }) =>
        Object.keys(STATE_TONE).map((state) => ({ value: state, label: words(state) })),
    },
  },
};

const teamNames: ChoiceSource = {
  operation: listDepartments,
  byIds: "ids",
  choice: ({ id, name }: Team, _page, _about, reading) => ({
    value: id,
    label: named(name, reading),
  }),
};

const itsWidget = {
  operation: getHelpdeskWidget,
  pick: ({ widget }: Answer<"getHelpdeskWidget">) => widget,
};

const widget: RecordBinding<Opened> = {
  kind: "record",
  source: itsWidget,
  title: ({ name }) => name,
  subtitle: ({ createdAt }, { words, locale }) =>
    words("created", { date: formatDate(createdAt, { locale }) }),
  chips: (record, reading) => [stateChip(record, reading)],
  blocks: {
    callout: { kind: "callout", when: ({ state }: Opened) => state === "revoked" },
    "install.what-the-site-needs": { kind: "custom", Component: Install },
    "install.details": {
      kind: "fields",
      rows: {
        "who-the-visitor-is": { value: identity },
        sites: {
          value: ({ allowedOrigins }: Opened, { locale }) =>
            formatList(allowedOrigins, { locale }) || null,
          empty: "no-site",
        },
        teams: {
          value: ({ departmentIds }: Opened) =>
            departmentIds.length > 0
              ? departmentIds.map((id) => ({ label: id, tone: "neutral" as const }))
              : null,
          empty: "any-team",
          names: teamNames,
        },
        "when-nobody-is-there": {
          value: ({ offlineMode }: Opened, { words }) => words(`offline-${offlineMode}`),
        },
      },
    },
    "install.signing-secret": {
      kind: "fields",
      rows: {
        state: {
          value: ({ hasJwtSecret }: Opened, { words }): Chip =>
            hasJwtSecret
              ? { label: words("secret-made"), tone: "success" }
              : { label: words("secret-none"), tone: "neutral" },
        },
        since: {
          value: ({ jwtSecretRotatedAt }: Opened, { locale }) =>
            jwtSecretRotatedAt && formatDate(jwtSecretRotatedAt, { locale }),
        },
      },
    },
    "install.text": { kind: "custom", Component: SigningNote },
  },
};

const options =
  (values: Readonly<Record<string, string>>) =>
  ({ words }: Reading): FieldChoice[] =>
    Object.entries(values).map(([value, key]) => ({ value, label: words(key) }));

const COLOUR = "^#[0-9A-Fa-f]{6}$";
const textFields = Object.fromEntries(
  Object.entries(TEXTS).map(([id, name]): [string, FieldBinding] => [
    id,
    {
      name,
      config: () => ({
        locales,
        maxLength: TEXT_LENGTHS[id as keyof typeof TEXTS],
        multiline: TEXT_LENGTHS[id as keyof typeof TEXTS] >= 300,
      }),
    },
  ]),
);
const featureFields = Object.fromEntries(
  Object.entries(FEATURES).map(([id, name]): [string, FieldBinding] => [id, { name }]),
);

const widgetForm: FormBinding<Opened> = {
  kind: "form",
  fields: {
    name: { name: "name", rules: { maxLength: 120 } },
    dep: {
      name: "departmentIds",
      choices: {
        operation: listDepartments,
        query: () => ({ filters: { isActive: "true" } }),
        choice: teamNames.choice,
      },
      errors: ["helpdesk.widget_department_invalid"],
    },
    allowedOrigins: {
      name: "allowedOrigins",
      rules: { max: 20, patternMessage: "origin-shape" },
      columns: {
        "exact-address-https-only": {
          name: "origin",
          ltr: true,
          required: true,
          unique: true,
          pattern: "^https://[^/\\s*@?#]+$",
        },
      },
      newRow: { origin: "https://" },
      errors: ["helpdesk.widget_origin_invalid"],
    },
    identityMode: {
      name: "identityMode",
      values: {
        anonymous: "anonymous",
        "this-instance-s-account": "instance_session",
        "the-site-s-user": "jwt",
      },
    },
    offlineMode: {
      name: "offlineMode",
      values: {
        "the-message-becomes-a-ticket": "ticket",
        "the-chat-stays-in-the-queue": "queued_chat",
      },
    },
    preChat: {
      name: "preChat",
      rules: { max: 10 },
      columns: {
        question: { name: "question" },
        kind: {
          name: "type",
          kind: "select",
          required: true,
          options: options({
            text: "question-text",
            email: "question-email",
            phone: "question-phone",
            select: "question-select",
            department: "question-department",
          }),
        },
        required: {
          name: "required",
          kind: "select",
          required: true,
          options: options({
            true: "required-true",
            false: "required-false",
            offline_only: "required-offline_only",
          }),
        },
        "choices-with-commas": { name: "choices" },
      },
      newRow: { question: "", type: "text", required: "false", choices: "" },
      errors: ["config.preChat"],
    },
    c1: { name: "primaryColor", rules: { pattern: COLOUR } },
    c2: { name: "textColor", rules: { pattern: COLOUR } },
    pos: {
      name: "position",
      options: options({ "bottom-right": "bottom-right", "bottom-left": "bottom-left" }),
    },
    ic: { name: "launcherIcon", options: options({ chat: "icon-chat", help: "icon-help" }) },
    x: { name: "offsetX", rules: { min: 0, max: 200 } },
    y: { name: "offsetY", rules: { min: 0, max: 200 } },
    ...textFields,
    ...featureFields,
  },
  initial: {
    identityMode: "anonymous",
    offlineMode: "ticket",
    ...LOOK,
    ...Object.fromEntries(Object.values(FEATURES).map((name) => [name, true])),
  },
  request: (values, _page, _from, { locale }) => ({ body: writtenWidget(values, {}, locale) }),
  after: ({ widget: made }: Answer<"createHelpdeskWidget">, tools) =>
    tools.go("widget", { id: made.id }),
  edit: {
    source: itsWidget,
    operation: updateHelpdeskWidget,
    name: ({ name }) => name,
    title: "edit-widget",
    initial: (record, { locale }) => widgetValues(record, locale),
    request: (values, _page, { config }, { locale }) => ({
      body: writtenWidget(values, config, locale) satisfies Body<"updateHelpdeskWidget">,
    }),
  },
};

const switchOn = {
  when: isOff,
  request: ({ id }: Widget) => ({
    params: { id },
    body: { isActive: true } satisfies Body<"updateHelpdeskWidget">,
  }),
};

export const binding: PageBinding = {
  recordName: (record: Opened) => record.name,
  views: { teams, team, agents, widgets, widget, widgetForm },
  actions: {
    edit: { when: live },
    "switch-off": { when: isOn },
    "switch-on": switchOn,
    revoke: { when: live },
    "make-a-new-one": { when: live },
  },
  dialogs: {
    limit,
    rotate: {
      kind: "confirm",
      request: ({ id }: Opened) => ({ params: { id } }),
      // The secret is in this answer and nowhere else.
      after: ({ secret }: Answer<"rotateHelpdeskWidgetSecret">, tools) =>
        tools.open("secret", secret),
    },
    secret: { kind: "custom", Component: SecretDialog },
    off: {
      kind: "confirm",
      request: ({ id }: Widget) => ({
        params: { id },
        body: { isActive: false } satisfies Body<"updateHelpdeskWidget">,
      }),
    },
    revoke: { kind: "confirm", request: ({ id }: Opened) => ({ params: { id } }) },
  },
};
