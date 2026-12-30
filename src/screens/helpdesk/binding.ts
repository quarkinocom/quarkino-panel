import {
  bulkHelpdeskConversations,
  listHelpdeskBans,
  listHelpdeskCannedReplies,
  listHelpdeskConversations,
  listHelpdeskOperators,
  listHelpdeskTeams,
  listPeople,
  updateHelpdeskCannedReply,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import { toTranslations } from "@/lib/forms/translations";
import type { FormValues } from "@/lib/forms/types";
import type {
  ChoiceSource,
  ConfirmDialogBinding,
  FieldBinding,
  FormBinding,
  FormDialogBinding,
  ListBinding,
  PageBinding,
  PageTools,
  Reading,
  RequestParts,
} from "@/lib/pages/binding";

import { personName } from "../people/people";
import { Desk } from "./Desk";
import {
  endsAt,
  headlineOf,
  nameOf,
  named,
  PRIORITIES,
  requesterOf,
  standingOf,
  STATUSES,
  type Conversation,
  type Message,
  type Opened,
  type Operator,
  type Team,
} from "./desk";
import { FiltersDialog } from "./FiltersDialog";
import { AssignDialog, TransferDialog } from "./hand-over-dialogs";
import { BansTabs, CannedTabs } from "./HelpdeskTabs";
import { OverCapacityDialog, RequesterSheet } from "./small-dialogs";

type Ban = Row<"listHelpdeskBans", "bans">;
type Canned = Row<"listHelpdeskCannedReplies", "cannedReplies">;
/** What a dialog about one message is opened with. */
interface OfMessage {
  conversationId: string;
  message: Message;
}

const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");
const LONGEST = 10_000;

const teamChoices: ChoiceSource = {
  operation: listHelpdeskTeams,
  pick: ({ departments }: Answer<"listHelpdeskTeams">) => departments,
  choice: ({ id, name }: Team, _page, _about, reading) => ({
    value: id,
    label: named(name, reading) || id,
  }),
};
const operatorChoices: ChoiceSource = {
  operation: listHelpdeskOperators,
  choice: ({ id, ...one }: Operator) => ({ value: id, label: nameOf(one) || id }),
};

/** Those of a ticket an operator may set: a new one only starts so, and closing is the server's. */
const SETTABLE = ["OPEN", "PENDING", "ON_HOLD", "SOLVED"] as const;
const STATUS_VALUES = {
  open: "OPEN",
  "waiting-for-the-customer": "PENDING",
  "on-hold": "ON_HOLD",
  solved: "SOLVED",
};
const words = (keys: readonly string[], prefix: string) => (reading: Reading) =>
  keys.map((value) => ({ value, label: reading.words(`${prefix}-${value}`) }));

/* ---- The table and the other two lists ---------------------------------- */

const table: ListBinding<Conversation> = {
  kind: "list",
  operation: listHelpdeskConversations,
  rowId: ({ id }) => id,
  rowName: (one, reading) => headlineOf(one, one.ticket, reading),
  rowParams: ({ id }) => ({ id }),
  counts: [{ words: "count-total" }],
  columns: {
    name: {
      value: (one, reading) => ({
        title: one.ticket ? headlineOf(one, one.ticket, reading) : reading.words("a-chat"),
        subtitle: requesterOf(one, reading),
      }),
    },
    status: { value: standingOf },
    team: { value: ({ departmentId }) => departmentId, names: teamChoices, empty: "no-team" },
    who: { value: ({ assignee }) => nameOf(assignee) || null, empty: "nobody" },
    last: { value: ({ lastMessageAt }) => lastMessageAt, sort: "lastMessageAt" },
  },
  filters: {
    open: {
      key: "isOpen",
      options: (reading) => [
        { value: "true", label: reading.words("yes") },
        { value: "false", label: reading.words("no") },
      ],
    },
    team: { key: "departmentId", choices: teamChoices },
    assignee: { key: "assigneeId", choices: operatorChoices },
    status: { key: "status", options: words(STATUSES, "status") },
    priority: { key: "priority", options: words(PRIORITIES, "priority") },
    channel: {
      key: "kind",
      options: (reading) => [
        { value: "ticket", label: reading.words("a-ticket") },
        { value: "chat", label: reading.words("a-chat") },
      ],
    },
    tag: { key: "tag" },
  },
  bulk: {
    operation: bulkHelpdeskConversations,
    params: {},
    most: 100,
    subject: "count-total",
    acts: {
      assign: "assign",
      status: "status",
      tag: "tag",
      "give-back": "release",
      spam: "spam",
    },
    asks: {
      assign: [{ key: "assigneeId", label: "agent", choices: operatorChoices }],
      status: [{ key: "status", label: "status", options: words(SETTABLE, "status") }],
      tag: [{ key: "tag", label: "tag-to-add", kind: "text" }],
    },
    request: (action, ids, params): RequestParts => ({
      body: {
        action,
        ids: [...ids],
        ...(action === "tag"
          ? { params: { add: [text(params?.tag)] } }
          : action === "spam"
            ? { params: { isSpam: true } }
            : params && Object.keys(params).length > 0
              ? { params }
              : {}),
      } as Body<"bulkHelpdeskConversations">,
    }),
  },
};

const canned: ListBinding<Canned> = {
  kind: "list",
  operation: listHelpdeskCannedReplies,
  rowId: ({ id }) => id,
  rowName: ({ title }) => title,
  rowParams: ({ id }) => ({ id }),
  counts: [{ words: "count-canned" }],
  Above: CannedTabs,
  columns: {
    sc: { value: ({ shortcut }) => `/${shortcut}`, sort: "shortcut" },
    title: {
      value: ({ title, body }, { locale }) => {
        const said = toTranslations(body);
        return {
          title,
          subtitle: said[locale.split("-")[0]!] ?? Object.values(said)[0],
          brief: true,
        };
      },
      sort: "title",
    },
    kind: {
      value: ({ shared, departmentId }, reading) =>
        !shared
          ? { label: reading.words("belongs-you"), tone: "neutral" }
          : departmentId
            ? { label: reading.words("belongs-team"), tone: "progress" }
            : { label: reading.words("belongs-organisation"), tone: "info" },
    },
    langs: { value: ({ body }) => Object.keys(toTranslations(body)).join(", ") },
    upd: { value: ({ updatedAt }) => updatedAt, sort: "updatedAt" },
  },
  filters: {
    kind: { key: "kind", options: words(["shared", "personal"], "kind") },
    team: { key: "departmentId", choices: teamChoices },
  },
};

const COVERS = { visitor: "covers-visitor", address: "covers-address", bucket: "covers-bucket" };

const visitorName = ({ visitor }: Ban, reading: Reading) =>
  visitor.name || reading.words("anonymous");

const bans: ListBinding<Ban> = {
  kind: "list",
  operation: listHelpdeskBans,
  rowId: ({ id }) => id,
  rowName: visitorName,
  counts: [{ words: "count-bans" }],
  Above: BansTabs,
  columns: {
    name: {
      value: (ban, reading) => ({
        title: visitorName(ban, reading),
        subtitle: ban.visitor.identified
          ? reading.words("site-user", { id: ban.visitor.externalId ?? ban.visitor.id })
          : ban.visitor.name
            ? null
            : reading.words("typed-no-name"),
      }),
    },
    covers: { value: ({ covers }, reading) => reading.words(COVERS[covers]) },
    reason: { value: ({ reason }) => reason },
    until: { value: ({ expiresAt }) => expiresAt, empty: "until-lifted", sort: "expiresAt" },
    state: {
      value: ({ active }, reading) =>
        active
          ? { label: reading.words("active"), tone: "danger" }
          : { label: reading.words("expired"), tone: "neutral" },
    },
  },
  filters: { state: { key: "state", options: words(["active", "expired"], "state") } },
};

/* ---- A canned reply ------------------------------------------------------ */

const written = (value: unknown): Record<string, string> =>
  Object.fromEntries(
    Object.entries(toTranslations(value)).flatMap(([locale, said]) =>
      said.trim() ? [[locale, said.trim()]] : [],
    ),
  );

const cannedForm: FormBinding<Canned> = {
  kind: "form",
  fields: {
    shortcut: {
      name: "shortcut",
      rules: { maxLength: 32, pattern: "^[a-z0-9_-]{1,32}$", patternMessage: "shortcut-help" },
      errors: ["helpdesk.canned_shortcut_taken"],
    },
    title: { name: "title", rules: { maxLength: 120 } },
    body: { name: "body", config: () => ({ maxLength: LONGEST, multiline: true }) },
    shared: { name: "shared", createOnly: true },
    departmentId: {
      name: "departmentId",
      choices: teamChoices,
      when: ({ shared }) => shared === true,
      errors: ["helpdesk.department_inactive", "helpdesk.canned_team_needs_shared"],
    },
  },
  initial: { shared: false },
  request: (values) => ({
    body: {
      shortcut: text(values.shortcut),
      title: text(values.title),
      body: written(values.body),
      shared: values.shared === true,
      ...(values.shared === true &&
        text(values.departmentId) && { departmentId: text(values.departmentId) }),
    } satisfies Body<"createHelpdeskCannedReply">,
  }),
  after: (_answer: unknown, tools) => tools.go("canned"),
  edit: {
    source: {
      operation: listHelpdeskCannedReplies,
      query: ({ id = "" }) => ({ ids: id }),
      pick: ({ cannedReplies }: Answer<"listHelpdeskCannedReplies">, { id }) =>
        cannedReplies.find((one) => one.id === id),
    },
    operation: updateHelpdeskCannedReply,
    name: ({ title }) => title,
    title: "edit-canned",
    initial: ({ shortcut, title, body, shared, departmentId }) => ({
      shortcut,
      title,
      body,
      shared,
      departmentId: departmentId ?? "",
    }),
    request: (values, _page, { shared }) => ({
      body: {
        shortcut: text(values.shortcut),
        title: text(values.title),
        body: written(values.body),
        ...(shared && { departmentId: text(values.departmentId) || null }),
      } satisfies Body<"updateHelpdeskCannedReply">,
    }),
  },
};

/* ---- The dialogs --------------------------------------------------------- */

const ofOpened = ({ conversation }: Opened) => ({ id: conversation.id });
const numbered = ({ ticket }: { ticket: { number: number } | null }) => ({
  number: String(ticket?.number ?? ""),
});
const priority: FieldBinding = {
  name: "priority",
  values: { low: "LOW", normal: "NORMAL", high: "HIGH", urgent: "URGENT" },
};
const anyPriority: FieldBinding = {
  name: "priority",
  options: words(PRIORITIES, "priority"),
};

const end: ConfirmDialogBinding<Opened> = {
  kind: "confirm",
  request: (opened) => ({ params: ofOpened(opened) }),
  overtaken: ["helpdesk.chat_not_live"],
};
const convert: FormDialogBinding<Opened> = {
  kind: "form",
  fields: { subject: { name: "subject", rules: { maxLength: 250 } }, priority: anyPriority },
  initial: () => ({ priority: "NORMAL" }),
  request: (values, _page, opened) => ({
    params: ofOpened(opened),
    body: {
      subject: text(values.subject),
      priority: values.priority as (typeof PRIORITIES)[number],
    } satisfies Body<"convertHelpdeskChatToTicket">,
  }),
  overtaken: ["helpdesk.ticket_exists", "helpdesk.closed_read_only"],
};
const redact: FormDialogBinding<OfMessage> = {
  kind: "form",
  fields: { reason: { name: "reason", rules: { maxLength: 500 } } },
  request: (values, _page, { conversationId, message }) => ({
    params: { id: conversationId, mid: message.id },
    body: { reason: text(values.reason) } satisfies Body<"redactHelpdeskConversationMessage">,
  }),
};
const editNote: FormDialogBinding<OfMessage> = {
  kind: "form",
  fields: { body: { name: "body", rules: { maxLength: LONGEST } } },
  initial: ({ message }) => ({ body: message.body ?? "" }),
  request: (values, _page, { conversationId, message }) => ({
    params: { id: conversationId, mid: message.id },
    body: { body: text(values.body) } satisfies Body<"editHelpdeskConversationNote">,
  }),
};
const ticket: FormDialogBinding<Opened> = {
  kind: "form",
  fields: {
    subject: { name: "subject", rules: { maxLength: 250 } },
    status: { name: "status", values: STATUS_VALUES },
    priority,
  },
  values: numbered,
  initial: (opened) => ({
    subject: opened.ticket?.subject,
    // A new one is opened by saving it: nobody sets it back to new.
    status: opened.ticket?.status === "NEW" ? "OPEN" : opened.ticket?.status,
    priority: opened.ticket?.priority,
  }),
  request: (values: FormValues, _page, opened) => ({
    params: { conversationId: opened.conversation.id },
    ifMatch: opened.ticket?.updatedAt,
    body: {
      subject: text(values.subject),
      status: values.status as (typeof SETTABLE)[number],
      priority: values.priority as (typeof PRIORITIES)[number],
    } satisfies Body<"updateHelpdeskTicket">,
  }),
  overtaken: ["helpdesk.conflict"],
};
const tags: FormDialogBinding<Opened> = {
  kind: "form",
  fields: { tags: { name: "tags" } },
  initial: ({ conversation }) => ({ tags: conversation.tags }),
  request: (values, _page, { conversation }) => ({
    params: { id: conversation.id },
    ifMatch: String(conversation.version),
    body: {
      tags: ((values.tags ?? []) as string[]).map((one) => one.trim()).filter(Boolean),
    } satisfies Body<"updateHelpdeskConversation">,
  }),
  overtaken: ["helpdesk.conflict"],
};
const spam: ConfirmDialogBinding<Opened> = {
  kind: "confirm",
  request: (opened) => ({
    params: ofOpened(opened),
    body: { isSpam: true } satisfies Body<"markHelpdeskConversationSpam">,
  }),
};
const guestLink: ConfirmDialogBinding<Opened> = {
  kind: "confirm",
  request: ({ conversation }) => ({ params: { conversationId: conversation.id } }),
};
const ban: FormDialogBinding<Opened> = {
  kind: "form",
  fields: {
    covers: {
      name: "covers",
      values: {
        "this-visitor-only": "visitor",
        "and-the-address-they-came-from": "address",
        "and-its-whole-network": "bucket",
      },
    },
    until: {
      name: "expiresAt",
      values: {
        "until-lifted": "none",
        "1-hour": "hour",
        "1-day": "day",
        "1-week": "week",
        "30-days": "month",
      },
      errors: ["helpdesk.ban_address_needs_end"],
    },
    reason: { name: "reason", rules: { maxLength: 500 } },
  },
  initial: () => ({ covers: "visitor", expiresAt: "week" }),
  request: (values, _page, { requester }) => {
    const until = endsAt(values.expiresAt, Date.now());
    return {
      body: {
        visitorId: requester.visitorId!,
        covers: values.covers as Ban["covers"],
        ...(until && { expiresAt: until }),
        ...(text(values.reason) && { reason: text(values.reason) }),
      } satisfies Body<"createHelpdeskBan">,
    };
  },
};

const forAccount = ({ who }: FormValues) => who === "account";
const newTicket: FormDialogBinding<undefined> = {
  kind: "form",
  fields: {
    who: { name: "who", values: { "an-account": "account", "an-email-address": "email" } },
    userId: {
      name: "userId",
      when: forAccount,
      choices: {
        operation: listPeople,
        choice: (person: Row<"listPeople", "people">, _page, _about, reading) => ({
          value: person.id,
          label: personName(person, reading),
        }),
        search: { first: { operation: listPeople } },
      },
      errors: ["helpdesk.requester_not_found", "requester.userId"],
    },
    email: {
      name: "email",
      when: (values) => !forAccount(values),
      rules: { maxLength: 254 },
      errors: ["requester.email"],
    },
    name: {
      name: "name",
      when: (values) => !forAccount(values),
      rules: { maxLength: 120 },
      errors: ["requester.name"],
    },
    subject: { name: "subject", rules: { maxLength: 250 } },
    body: { name: "body", rules: { maxLength: LONGEST } },
    dep: { name: "departmentId", choices: teamChoices, errors: ["helpdesk.department_inactive"] },
    pr: anyPriority,
  },
  initial: () => ({ who: "email", priority: "NORMAL" }),
  request: (values) => {
    const clientMessageId = ticketAttempt(values);
    return {
      idempotencyKey: clientMessageId,
      body: {
        requester: forAccount(values)
          ? { userId: text(values.userId) }
          : { email: text(values.email), ...(text(values.name) && { name: text(values.name) }) },
        subject: text(values.subject),
        body: text(values.body),
        priority: values.priority as (typeof PRIORITIES)[number],
        ...(text(values.departmentId) && { departmentId: text(values.departmentId) }),
        clientMessageId,
      } satisfies Body<"createHelpdeskTicket">,
    };
  },
  answered: ({ ticket: made }: Answer<"createHelpdeskTicket">) => numbered({ ticket: made }),
  after: ({ conversationId }: Answer<"createHelpdeskTicket">, tools: PageTools) =>
    tools.go("ticket", { id: conversationId }),
};

/** The same ticket pressed twice, or after an answer that never came, is one ticket. */
let lastTicket = { said: "", id: "" };
function ticketAttempt(values: FormValues): string {
  const said = JSON.stringify(values);
  if (lastTicket.said !== said) lastTicket = { said, id: crypto.randomUUID() };
  return lastTicket.id;
}

export const binding: PageBinding = {
  recordName: (record: Partial<Canned>) => record.title,
  views: {
    desk: { kind: "custom", Component: Desk },
    ticket: { kind: "custom", Component: Desk },
    table,
    canned,
    cannedForm,
    bans,
  },
  actions: {
    "pick-up": {
      when: ({ assignee, isOpen }: Conversation) => isOpen && assignee === null,
      request: ({ id }: Conversation) => ({ params: { id } }),
      refusedTo: { "helpdesk.over_capacity": "overCapacity" },
    },
    edit: { when: ({ editable }: Canned) => editable },
    delete: { when: ({ editable }: Canned) => editable },
    "lift-the-ban": { when: ({ active }: Ban) => active },
  },
  dialogs: {
    filters: { kind: "custom", Component: FiltersDialog },
    requester: { kind: "custom", Component: RequesterSheet },
    overCapacity: { kind: "custom", Component: OverCapacityDialog },
    transfer: { kind: "custom", Component: TransferDialog },
    assign: { kind: "custom", Component: AssignDialog },
    end,
    convert,
    redact,
    editNote,
    ticket,
    tags,
    spam,
    guestLink,
    ban,
    newTicket,
    lift: { kind: "confirm", request: ({ id }: Ban) => ({ params: { id } }) },
    cannedDelete: { kind: "confirm", request: ({ id }: Canned) => ({ params: { id } }) },
  },
};
