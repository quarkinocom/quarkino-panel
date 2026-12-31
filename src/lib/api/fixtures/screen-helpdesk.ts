import {
  assignHelpdeskConversation,
  bulkHelpdeskConversations,
  claimHelpdeskConversation,
  convertHelpdeskChatToTicket,
  countHelpdeskConversations,
  createHelpdeskBan,
  createHelpdeskCannedReply,
  createHelpdeskTicket,
  deleteHelpdeskCannedReply,
  editHelpdeskConversationNote,
  endHelpdeskChat,
  followHelpdeskConversation,
  getHelpdeskConversation,
  getHelpdeskConversationAttachmentLink,
  getHelpdeskMe,
  liftHelpdeskBan,
  listHelpdeskBans,
  listHelpdeskCannedReplies,
  listHelpdeskConversationMessages,
  listHelpdeskConversations,
  listHelpdeskOperators,
  listHelpdeskTeams,
  markHelpdeskConversationSpam,
  postHelpdeskConversationMessage,
  postHelpdeskConversationPresence,
  postHelpdeskConversationReceipt,
  postHelpdeskConversationTyping,
  postHelpdeskMeHeartbeat,
  putHelpdeskMeStatus,
  redactHelpdeskConversationMessage,
  reissueHelpdeskGuestLink,
  releaseHelpdeskConversation,
  transferHelpdeskChat,
  unfollowHelpdeskConversation,
  updateHelpdeskCannedReply,
  updateHelpdeskConversation,
  updateHelpdeskTicket,
  uploadHelpdeskConversationAttachment,
} from "../generated/quarkino-operations.ts";
import type { Answer, Row } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Listed = Row<"listHelpdeskConversations", "conversations">;
type Opened = Answer<"getHelpdeskConversation">;
type Message = Row<"listHelpdeskConversationMessages", "messages">;
type Agent = Answer<"getHelpdeskMe">["agent"];
type Operator = Row<"listHelpdeskOperators", "operators">;
type Canned = Row<"listHelpdeskCannedReplies", "cannedReplies">;
type Ban = Row<"listHelpdeskBans", "bans">;
type Ticket = NonNullable<Opened["ticket"]>;
type Session = NonNullable<Opened["session"]>;
type Person = NonNullable<Listed["assignee"]>;

/** The one signed in to the samples. */
export const FIXTURE_AGENT = "usr_fixture";
const ME: Person = { id: FIXTURE_AGENT, firstName: "Sample", lastName: "Admin" };
const SARA: Person = { id: "usr_sara", firstName: "Sara", lastName: "Mohammadi" };
const ZAHRA: Person = { id: "usr_zahra", firstName: "Zahra", lastName: "Nouri" };
const AMIR: Person = { id: "usr_amir", firstName: "Amir", lastName: "Kazemi" };
const HOSSEIN: Person = { id: "usr_hossein", firstName: "Hossein", lastName: "Rostami" };
const PEOPLE = [ME, SARA, ZAHRA, AMIR, HOSSEIN];

const SALES = "dep_sales";
const ORDERS = "dep_orders";
const FINANCE = "dep_finance";
const TEAMS = [
  { id: SALES, name: { fa: "فروش", en: "Sales" } },
  { id: ORDERS, name: { fa: "پشتیبانی سفارش", en: "Order support" } },
  { id: FINANCE, name: { fa: "مالی", en: "Finance" } },
];
/** Those the signed-in operator is on: what moves to another leaves their sight. */
const MINE = new Set([SALES, ORDERS]);

const MINUTE = 60_000;
/** The desk is about now, so its samples are placed from the moment they are read. */
const ago = (minutes: number) => new Date(Date.now() - minutes * MINUTE).toISOString();

interface Held {
  /** Whether this operator follows it is said on the opened one alone. */
  conversation: Omit<Opened["conversation"], "following">;
  requester: Opened["requester"];
  ticket: Opened["ticket"];
  session: Opened["session"];
  messages: Message[];
}

const ticketOf = (number: number, subject: string, more: Partial<Ticket> = {}): Ticket => ({
  number,
  subject,
  status: "OPEN",
  priority: "NORMAL",
  createdAt: ago(3 * 24 * 60),
  updatedAt: ago(30),
  closedAt: null,
  solvedAt: null,
  firstResponseAt: null,
  reopenCount: 0,
  sourceId: null,
  sourceType: null,
  ...more,
});
const sessionOf = (id: string, state: Session["state"], more: Partial<Session> = {}): Session => ({
  id,
  state,
  agent: null,
  agentId: null,
  departmentId: SALES,
  firstSeq: 1,
  offeredAt: null,
  acceptedAt: null,
  pageUrl: "https://shop.example.test/bags",
  queuedAt: ago(20),
  ...more,
});

type Said = Partial<Message> & Pick<Message, "authorType" | "createdAt">;
const thread = (id: string, said: readonly Said[]): Message[] =>
  said.map((one, index) => ({
    id: `${id}_m${index + 1}`,
    seq: index + 1,
    publicSeq: one.visibility === "INTERNAL" ? null : index + 1,
    rev: 1,
    kind: one.event ? "EVENT" : "TEXT",
    visibility: "PUBLIC",
    channel: "panel",
    author: null,
    body: null,
    event: null,
    attachments: [],
    clientMessageId: null,
    editedAt: null,
    redactedAt: null,
    ...one,
  }));

function held(
  id: string,
  requester: Partial<Opened["requester"]>,
  more: {
    conversation?: Partial<Opened["conversation"]>;
    ticket?: Ticket;
    session?: Session;
    said: readonly Said[];
  },
): Held {
  const messages = thread(id, more.said);
  const last = messages.at(-1);
  const public_ = messages.filter(({ visibility }) => visibility === "PUBLIC");
  const wrote = (type: Message["authorType"]) =>
    public_.findLast(({ authorType, kind }) => authorType === type && kind === "TEXT")?.createdAt ??
    null;
  return {
    messages,
    requester: {
      name: null,
      email: null,
      phone: null,
      locale: "fa",
      identity: "typed",
      userId: null,
      visitorId: null,
      previousCount: 0,
      ...requester,
    },
    ticket: more.ticket ?? null,
    session: more.session ?? null,
    conversation: {
      id,
      organizationId: "org_root",
      requesterName: requester.name ?? null,
      channel: more.session ? "widget" : "portal",
      departmentId: SALES,
      assignee: null,
      isOpen: true,
      isSpam: false,
      tags: [],
      unread: 0,
      readSeq: last?.seq ?? 0,
      lastSeq: last?.seq ?? 0,
      lastPublicSeq: public_.at(-1)?.seq ?? 0,
      lastPreview: public_.findLast(({ body }) => body)?.body ?? null,
      lastMessageAt: public_.at(-1)?.createdAt ?? null,
      lastAgentMessageAt: wrote("AGENT"),
      lastRequesterMessageAt: wrote("REQUESTER"),
      createdAt: messages[0]?.createdAt ?? ago(0),
      updatedAt: last?.createdAt ?? ago(0),
      closedAt: null,
      version: 3,
      ...more.conversation,
    },
  };
}

/** Invented people and words: nothing here is anybody's. */
const seed = (): Held[] => [
  held(
    "cnv_waiting",
    { visitorId: "vis_1" },
    {
      session: sessionOf("ses_1", "QUEUED", { queuedAt: ago(2) }),
      conversation: { unread: 1, readSeq: 0 },
      said: [
        { authorType: "REQUESTER", createdAt: ago(2), body: "Hello, do you deliver to Shiraz?" },
      ],
    },
  ),
  held(
    "cnv_chat",
    { name: "Reza Akbari", email: "reza@example.com", visitorId: "vis_2" },
    {
      session: sessionOf("ses_2", "ACTIVE", {
        agent: ME,
        agentId: ME.id,
        acceptedAt: ago(6),
        queuedAt: ago(7),
      }),
      conversation: { assignee: ME, unread: 2, readSeq: 3 },
      said: [
        {
          authorType: "REQUESTER",
          createdAt: ago(7),
          body: "Hello, what colours does this bag have?",
        },
        {
          authorType: "AGENT",
          author: ME,
          createdAt: ago(6),
          body: "Hello. Black and brown are in stock.",
        },
        { authorType: "REQUESTER", createdAt: ago(4), body: null, redactedAt: ago(3), rev: 2 },
        { authorType: "REQUESTER", createdAt: ago(1), body: "Do you have it in navy too?" },
      ],
    },
  ),
  held(
    "cnv_ticket",
    {
      name: "Negar Rezaei",
      email: "negar@example.com",
      phone: "+989120000000",
      identity: "account",
      userId: "usr_negar",
      previousCount: 2,
    },
    {
      ticket: ticketOf(12, "Parcel not arrived", { priority: "HIGH" }),
      conversation: { departmentId: ORDERS, assignee: ME, tags: ["delivery", "post"] },
      said: [
        {
          authorType: "REQUESTER",
          createdAt: ago(26 * 60),
          body: "Hello. My order was sent three days ago and has not arrived. I attached the post’s message.",
          attachments: [
            {
              id: "att_sms",
              name: "post-sms.jpg",
              mime: "image/jpeg",
              size: 245_760,
              state: "available",
            },
          ],
        },
        {
          authorType: "SYSTEM",
          visibility: "INTERNAL",
          createdAt: ago(26 * 60 - 8),
          event: {
            type: "assignment",
            how: "assign",
            from: { assigneeId: null, departmentId: ORDERS },
            to: { assigneeId: ME.id, departmentId: ORDERS },
          },
        },
        {
          authorType: "AGENT",
          author: ME,
          createdAt: ago(26 * 60 - 14),
          body: "Hello. We are asking the post and will tell you by tomorrow.",
        },
        {
          authorType: "AGENT",
          author: SARA,
          visibility: "INTERNAL",
          createdAt: ago(60),
          body: "I called the post; the parcel is held at the city centre.",
        },
        {
          authorType: "REQUESTER",
          createdAt: ago(25),
          body: "Still nothing. I am sending the payment receipt too.",
          attachments: [
            {
              id: "att_receipt",
              name: "receipt.pdf",
              mime: "application/pdf",
              size: 88_000,
              state: "pending",
            },
          ],
        },
        {
          authorType: "AGENT",
          author: ME,
          visibility: "INTERNAL",
          createdAt: ago(4),
          body: "If it has not arrived by the evening, we send it again.",
        },
      ],
    },
  ),
  held(
    "cnv_size",
    { name: "Maryam Hosseini", email: "maryam@example.com", identity: "site" },
    {
      ticket: ticketOf(11, "Changing the size", { status: "PENDING" }),
      conversation: { departmentId: ORDERS, assignee: SARA },
      said: [
        { authorType: "REQUESTER", createdAt: ago(200), body: "Can I change it for a larger one?" },
        {
          authorType: "AGENT",
          author: SARA,
          createdAt: ago(120),
          body: "Yes. Which size do you want?",
        },
      ],
    },
  ),
  held(
    "cnv_ended",
    { name: "Parisa Karimi", visitorId: "vis_3" },
    {
      session: sessionOf("ses_3", "ENDED", { agent: ME, agentId: ME.id, queuedAt: ago(70) }),
      conversation: { assignee: ME },
      said: [
        { authorType: "REQUESTER", createdAt: ago(45), body: "Thank you for your help" },
        {
          authorType: "SYSTEM",
          author: ME,
          createdAt: ago(40),
          event: { type: "chat_ended", by: "agent", missed: false },
        },
      ],
    },
  ),
  held(
    "cnv_invoice",
    { name: "Ali Moradi", email: "ali@example.com", identity: "account", userId: "usr_ali" },
    {
      ticket: ticketOf(14, "Invoice in a company’s name", { status: "NEW", sourceType: "ticket" }),
      conversation: { assignee: ME },
      said: [
        {
          authorType: "REQUESTER",
          createdAt: ago(180),
          body: "Please issue it in our company’s name.",
        },
      ],
    },
  ),
  held(
    "cnv_closed",
    { name: "Ali Moradi", email: "ali@example.com", identity: "account", userId: "usr_ali" },
    {
      ticket: ticketOf(7, "An official invoice", { status: "CLOSED", closedAt: ago(19 * 24 * 60) }),
      conversation: { assignee: AMIR, isOpen: false, closedAt: ago(19 * 24 * 60) },
      said: [
        {
          authorType: "REQUESTER",
          createdAt: ago(24 * 24 * 60),
          body: "I need an official invoice.",
        },
        {
          authorType: "AGENT",
          author: AMIR,
          visibility: "INTERNAL",
          createdAt: ago(23 * 24 * 60),
          event: { type: "ticket_status", from: "OPEN", to: "SOLVED" },
        },
        {
          authorType: "SYSTEM",
          visibility: "INTERNAL",
          createdAt: ago(19 * 24 * 60),
          event: { type: "ticket_status", from: "SOLVED", to: "CLOSED", reason: "auto_close" },
        },
      ],
    },
  ),
];

const operator = (
  one: Person,
  status: Operator["status"],
  present: boolean,
  load: number,
  limit: number,
  limitSource: Operator["chat"]["limitSource"],
): Operator => ({
  ...one,
  displayName: `${one.firstName} ${one.lastName}`,
  status,
  present,
  chat: { load, limit, limitSource },
  takesChatNow: status === "ONLINE" && present && load < limit,
});
const OPERATORS: Operator[] = [
  operator(AMIR, "AWAY", true, 0, 5, "own"),
  operator(HOSSEIN, "ONLINE", false, 0, 3, "team"),
  operator(ME, "ONLINE", true, 2, 3, "default"),
  operator(SARA, "ONLINE", true, 1, 3, "team"),
  operator(ZAHRA, "ONLINE", true, 3, 3, "default"),
];

const canned = (id: string, more: Partial<Canned>): Canned => ({
  id,
  shortcut: id,
  title: id,
  body: {},
  shared: true,
  departmentId: null,
  editable: true,
  createdAt: "2026-10-01T08:00:00.000Z",
  updatedAt: "2026-12-18T08:00:00.000Z",
  ...more,
});
const seedCanned = (): Canned[] => [
  canned("can_delay", {
    shortcut: "delay",
    title: "Delivery delay",
    body: {
      fa: "سلام {{requester.name}}، بابت تأخیر پوزش می‌خواهیم.",
      en: "Hello {{requester.name}}, we are sorry for the delay.",
    },
  }),
  canned("can_track", {
    shortcut: "track",
    title: "Tracking code",
    departmentId: ORDERS,
    body: { fa: "کد رهگیری بستهٔ شما در پیام بعدی می‌آید.", en: "Your tracking code follows." },
  }),
  canned("can_policy", {
    shortcut: "policy",
    title: "Return policy",
    editable: false,
    body: { en: "You can return it within seven days." },
  }),
  canned("can_thanks", {
    shortcut: "thanks",
    title: "Thanks, closing",
    shared: false,
    body: { fa: "از پیام شما سپاسگزاریم. {{agent.name}}" },
  }),
];

const ban = (id: string, more: Partial<Ban>): Ban => ({
  id,
  active: true,
  covers: "visitor",
  createdAt: "2026-12-20T08:00:00.000Z",
  expiresAt: null,
  reason: null,
  visitor: {
    id: `vis_${id}`,
    externalId: null,
    identified: false,
    name: null,
    userId: null,
    widgetId: "wdg_main",
  },
  ...more,
});
const seedBans = (): Ban[] => [
  ban("ban_1", {
    covers: "address",
    reason: "Abusive messages",
    expiresAt: "2027-01-10T08:00:00.000Z",
  }),
  ban("ban_2", {
    reason: "Advertising",
    visitor: {
      id: "vis_site",
      externalId: "u-2041",
      identified: true,
      name: "A site’s user",
      userId: null,
      widgetId: "wdg_main",
    },
  }),
  ban("ban_3", { covers: "bucket", active: false, expiresAt: "2026-12-21T08:00:00.000Z" }),
];

const missing = () =>
  refuse(
    404,
    "NOT_FOUND",
    "helpdesk.conversation_not_found",
    "There is no such conversation, or you may not see it.",
  );

export function helpdeskAnswers(): FixtureAnswer[] {
  let desk = seed();
  let replies = seedCanned();
  let bans = seedBans();
  let status: Agent["status"] = "ONLINE";
  let made = 14;
  let uploads = 0;
  const files = new Map<string, Message["attachments"][number]>();

  const seen = ({ conversation }: Held) =>
    conversation.departmentId === null || MINE.has(conversation.departmentId);
  const find = (id: string | undefined) =>
    desk.find((one) => one.conversation.id === id && seen(one));
  const related = ({ ticket }: Held): Opened["related"] => ({
    followUpOf: ticket?.number === 14 ? { conversationId: "cnv_closed", number: 7 } : null,
    followUps: ticket?.number === 7 ? [{ conversationId: "cnv_invoice", number: 14 }] : [],
  });
  const opened = (one: Held): Opened => ({
    conversation: { ...one.conversation, following: false },
    requester: one.requester,
    ticket: one.ticket,
    session: one.session,
    related: related(one),
  });
  const listed = (one: Held): Listed => ({
    ...one.conversation,
    ticket: one.ticket && {
      number: one.ticket.number,
      subject: one.ticket.subject,
      status: one.ticket.status,
      priority: one.ticket.priority,
    },
    session:
      one.session && one.session.state !== "ENDED"
        ? {
            id: one.session.id,
            state: one.session.state,
            agentId: one.session.agentId,
            queuedAt: one.session.queuedAt,
          }
        : null,
  });
  const change = (id: string, next: (now: Held) => Held) => {
    desk = desk.map((one) => {
      if (one.conversation.id !== id) return one;
      const now = next(one);
      return {
        ...now,
        conversation: { ...now.conversation, version: one.conversation.version + 1 },
      };
    });
    return desk.find((one) => one.conversation.id === id)!;
  };
  const say = (one: Held, said: Said): Held => {
    const seq = one.conversation.lastSeq + 1;
    const [message] = thread(`${one.conversation.id}_${seq}`, [said]);
    const added = { ...message!, seq, publicSeq: said.visibility === "INTERNAL" ? null : seq };
    return {
      ...one,
      messages: [...one.messages, added],
      conversation: {
        ...one.conversation,
        lastSeq: seq,
        updatedAt: said.createdAt,
        ...(said.visibility !== "INTERNAL" && {
          lastPublicSeq: seq,
          lastMessageAt: said.createdAt,
          lastPreview: said.body ?? one.conversation.lastPreview,
        }),
      },
    };
  };
  /** The conversation, or where it went when that is out of the operator's sight. */
  const moved = (one: Held): Answer<"assignHelpdeskConversation"> => {
    if (seen(one)) return { ...opened(one), moved: null };
    const team = TEAMS.find(({ id }) => id === one.conversation.departmentId);
    return {
      conversation: null,
      ticket: null,
      session: null,
      requester: null,
      related: null,
      moved: {
        conversationId: one.conversation.id,
        assigneeId: one.conversation.assignee?.id ?? null,
        departmentId: one.conversation.departmentId,
        department: team ?? null,
      },
    };
  };
  const place = (one: Held, assigneeId: string | null, departmentId: string | null): Held => ({
    ...one,
    conversation: {
      ...one.conversation,
      departmentId,
      assignee: PEOPLE.find(({ id }) => id === assigneeId) ?? null,
    },
    session:
      one.session && one.session.state !== "ENDED"
        ? {
            ...one.session,
            departmentId,
            state: assigneeId ? "ACTIVE" : "QUEUED",
            agentId: assigneeId,
            agent: PEOPLE.find(({ id }) => id === assigneeId) ?? null,
          }
        : one.session,
  });
  const narrowed = (query: Readonly<Record<string, string>>) =>
    desk.filter(seen).filter((one) => {
      const { conversation, session, ticket } = one;
      const live = session?.state === "ENDED" ? undefined : session?.state;
      return (
        (query.view !== "mine" || conversation.assignee?.id === ME.id) &&
        (query.view !== "unassigned" || conversation.assignee === null) &&
        (query.view !== "department" || conversation.departmentId !== null) &&
        (!query.isOpen || String(conversation.isOpen) === query.isOpen) &&
        (!query.departmentId || conversation.departmentId === query.departmentId) &&
        (!query.assigneeId || conversation.assignee?.id === query.assigneeId) &&
        (!query.sessionState || live === query.sessionState) &&
        (!query.kind || (query.kind === "ticket" ? ticket !== null : session !== null)) &&
        (!query.status || ticket?.status === query.status) &&
        (!query.priority || ticket?.priority === query.priority) &&
        (!query.tag || conversation.tags.includes(query.tag))
      );
    });
  const agent = (): Agent => ({
    userId: ME.id,
    organizationId: "org_root",
    displayName: "Sample Admin",
    status,
    statusChangedAt: ago(90),
    present: true,
    available: status === "ONLINE",
    lastHeartbeatAt: ago(0),
    heartbeat: { intervalSeconds: 30, ttlSeconds: 75 },
    chat: { load: 2, limit: 3, limitSource: "default", own: null },
    departments: TEAMS.filter(({ id }) => MINE.has(id)).map(({ id, name }) => ({
      id,
      key: id.replace("dep_", ""),
      name,
      isLead: id === ORDERS,
      chat: { limit: 3, limitSource: "default" as const },
    })),
  });

  return [
    [
      listHelpdeskConversations,
      (request) =>
        paged("conversations", narrowed(request.query).map(listed), {
          ...request,
          query: { sort: "-lastMessageAt", ...request.query },
        }),
    ],
    [
      countHelpdeskConversations,
      () => {
        const open = (view: string) => narrowed({ view, isOpen: "true" }).length;
        return ok({
          mine: open("mine"),
          unassigned: open("unassigned"),
          department: open("department"),
          all: open("all"),
          chatsWaiting: narrowed({ sessionState: "QUEUED" }).length,
          byDepartment: Object.fromEntries(
            [...MINE].map((id) => [id, narrowed({ departmentId: id, isOpen: "true" }).length]),
          ),
        });
      },
    ],
    [
      getHelpdeskConversation,
      ({ params }) => {
        const one = find(params.id);
        return one ? ok(opened(one)) : missing();
      },
    ],
    [
      listHelpdeskConversationMessages,
      ({ params, query }) => {
        const one = find(params.id);
        if (!one) return missing();
        const limit = Number(query.limit ?? 50);
        const after = query.afterSeq === undefined ? null : Number(query.afterSeq);
        const before = query.beforeSeq === undefined ? null : Number(query.beforeSeq);
        const all = one.messages.filter(
          ({ seq }) => (after === null || seq > after) && (before === null || seq < before),
        );
        const messages = after === null ? all.slice(-limit) : all.slice(0, limit);
        return ok({
          messages,
          hasMore: all.length > messages.length,
          lastSeq: one.conversation.lastSeq,
        });
      },
    ],
    [
      postHelpdeskConversationMessage,
      ({ params, body }) => {
        const one = find(params.id);
        if (!one) return missing();
        const twin = one.messages.find(
          ({ clientMessageId }) => clientMessageId === body.clientMessageId,
        );
        if (twin) return ok({ message: twin, ticket: one.ticket });
        const sent = (body.attachmentIds as string[] | undefined) ?? [];
        const after = change(one.conversation.id, (now) =>
          say(now, {
            authorType: "AGENT",
            author: ME,
            createdAt: ago(0),
            body: String(body.body),
            visibility: body.visibility as Message["visibility"],
            clientMessageId: String(body.clientMessageId),
            attachments: sent.flatMap((id) => files.get(id) ?? []),
          }),
        );
        return ok({ message: after.messages.at(-1), ticket: after.ticket }, 201);
      },
    ],
    [
      editHelpdeskConversationNote,
      ({ params, body }) => {
        const one = find(params.id);
        const message = one?.messages.find(({ id }) => id === params.mid);
        if (!one || !message) return missing();
        const next = {
          ...message,
          body: String(body.body),
          editedAt: ago(0),
          rev: message.rev + 1,
        };
        change(one.conversation.id, (now) => ({
          ...now,
          messages: now.messages.map((was) => (was.id === next.id ? next : was)),
        }));
        return ok({ message: next });
      },
    ],
    [
      redactHelpdeskConversationMessage,
      ({ params }) => {
        const one = find(params.id);
        const message = one?.messages.find(({ id }) => id === params.mid);
        if (!one || !message) return missing();
        const next = {
          ...message,
          body: null,
          attachments: [],
          redactedAt: ago(0),
          rev: message.rev + 1,
        };
        change(one.conversation.id, (now) => ({
          ...now,
          messages: now.messages.map((was) => (was.id === next.id ? next : was)),
        }));
        return ok({ message: next });
      },
    ],
    [
      uploadHelpdeskConversationAttachment,
      () => {
        uploads += 1;
        const made_ = {
          id: `att_new_${uploads}`,
          name: `file-${uploads}.pdf`,
          mime: "application/pdf",
          size: 320_000,
          state: "pending" as const,
        };
        files.set(made_.id, made_);
        return ok(made_, 201);
      },
    ],
    [
      getHelpdeskConversationAttachmentLink,
      ({ params }) =>
        ok({
          url: `/media/private/fixture.${params.attachmentId}`,
          expiresAt: new Date(Date.now() + 5 * MINUTE).toISOString(),
          expiresInSeconds: 300,
          variant: "original",
        }),
    ],
    [
      claimHelpdeskConversation,
      ({ params }) => {
        const one = find(params.id);
        if (!one) return missing();
        if (one.conversation.assignee)
          return refuse(
            409,
            "CONFLICT",
            "helpdesk.already_claimed",
            "Somebody has already picked up this conversation.",
          );
        return ok(
          opened(
            change(one.conversation.id, (now) => place(now, ME.id, now.conversation.departmentId)),
          ),
        );
      },
    ],
    [
      releaseHelpdeskConversation,
      ({ params }) => {
        const one = find(params.id);
        if (!one) return missing();
        return ok(
          moved(
            change(one.conversation.id, (now) => place(now, null, now.conversation.departmentId)),
          ),
        );
      },
    ],
    [
      assignHelpdeskConversation,
      ({ params, body }) => {
        const one = find(params.id);
        if (!one) return missing();
        const team =
          body.departmentId === undefined
            ? one.conversation.departmentId
            : (body.departmentId as string | null);
        if (team !== one.conversation.departmentId && !body.note)
          return refuse(
            422,
            "VALIDATION_FAILED",
            "helpdesk.transfer_note_required",
            "Write why when moving to another team.",
            { fields: { note: "Write why when moving to another team." } },
          );
        const who =
          body.assigneeId === undefined
            ? team === one.conversation.departmentId
              ? (one.conversation.assignee?.id ?? null)
              : null
            : (body.assigneeId as string | null);
        return ok(moved(change(one.conversation.id, (now) => place(now, who, team))));
      },
    ],
    [
      transferHelpdeskChat,
      ({ params, body }) => {
        const one = find(params.id);
        if (!one) return missing();
        const who = (body.toAgentId as string | undefined) ?? null;
        const team = (body.toDepartmentId as string | undefined) ?? one.conversation.departmentId;
        change(one.conversation.id, (now) => place(now, who, team));
        return ok({
          transfer: {
            conversationId: one.conversation.id,
            assigneeId: who,
            departmentId: team,
            changed: true,
            sessionState: who ? "ACTIVE" : "QUEUED",
            to: who ? "agent" : "department",
          },
        } satisfies Answer<"transferHelpdeskChat">);
      },
    ],
    [
      endHelpdeskChat,
      ({ params }) => {
        const one = find(params.id);
        if (!one) return missing();
        if (!one.session || one.session.state === "ENDED")
          return refuse(409, "CONFLICT", "helpdesk.chat_not_live", "This chat has already ended.");
        return ok(
          opened(
            change(one.conversation.id, (now) =>
              say(
                { ...now, session: { ...now.session!, state: "ENDED" } },
                {
                  authorType: "SYSTEM",
                  author: ME,
                  createdAt: ago(0),
                  event: { type: "chat_ended", by: "agent", missed: false },
                },
              ),
            ),
          ),
        );
      },
    ],
    [
      convertHelpdeskChatToTicket,
      ({ params, body }) => {
        const one = find(params.id);
        if (!one) return missing();
        made += 1;
        const ticket = ticketOf(made, String(body.subject), {
          priority: (body.priority as Ticket["priority"] | undefined) ?? "NORMAL",
          sourceType: "chat",
        });
        return ok(
          opened(
            change(one.conversation.id, (now) => ({
              ...now,
              ticket,
              session: now.session && { ...now.session, state: "ENDED" },
            })),
          ),
          201,
        );
      },
    ],
    [
      updateHelpdeskTicket,
      ({ params, body }) => {
        const one = find(params.conversationId);
        if (!one?.ticket) return missing();
        const after = change(one.conversation.id, (now) => ({
          ...now,
          ticket: { ...now.ticket!, ...(body as Partial<Ticket>), updatedAt: ago(0) },
        }));
        return ok({ ticket: after.ticket });
      },
    ],
    [
      updateHelpdeskConversation,
      ({ params, body }) => {
        const one = find(params.id);
        if (!one) return missing();
        return ok(
          opened(
            change(one.conversation.id, (now) => ({
              ...now,
              conversation: { ...now.conversation, tags: body.tags as string[] },
            })),
          ),
        );
      },
    ],
    [
      markHelpdeskConversationSpam,
      ({ params, body }) => {
        const one = find(params.id);
        if (!one) return missing();
        return ok(
          opened(
            change(one.conversation.id, (now) => ({
              ...now,
              conversation: { ...now.conversation, isSpam: body.isSpam !== false },
            })),
          ),
        );
      },
    ],
    [
      createHelpdeskTicket,
      ({ body }) => {
        made += 1;
        const id = `cnv_new_${made}`;
        const by = body.requester as { userId?: string; email?: string; name?: string };
        const ticket = ticketOf(made, String(body.subject), {
          priority: (body.priority as Ticket["priority"] | undefined) ?? "NORMAL",
        });
        desk = [
          held(
            id,
            { name: by.name ?? null, email: by.email ?? null, userId: by.userId ?? null },
            {
              ticket,
              conversation: { departmentId: (body.departmentId as string | undefined) ?? null },
              said: [{ authorType: "REQUESTER", createdAt: ago(0), body: String(body.body) }],
            },
          ),
          ...desk,
        ];
        return ok({ conversationId: id, ticket }, 201);
      },
    ],
    [
      reissueHelpdeskGuestLink,
      () =>
        ok(
          { guestLink: { expiresAt: new Date(Date.now() + 7 * 1440 * MINUTE).toISOString() } },
          201,
        ),
    ],
    [
      bulkHelpdeskConversations,
      ({ body }) => {
        const ids = body.ids as string[];
        const results = ids.map((id) => {
          const one = find(id);
          return one?.ticket?.status === "CLOSED"
            ? {
                id,
                ok: false,
                errorKey: "helpdesk.invalid_transition",
                error: "A ticket cannot go from Closed to Open.",
              }
            : { id, ok: true };
        });
        const failed = results.filter(({ ok: went }) => !went).length;
        return ok({
          action: body.action,
          processed: ids.length,
          succeeded: ids.length - failed,
          failed,
          results,
        });
      },
    ],
    [
      followHelpdeskConversation,
      () =>
        ok({
          participants: [{ user: ME, role: "follower", createdAt: ago(0) }],
        }),
    ],
    [unfollowHelpdeskConversation, () => ok({ participants: [] })],
    [postHelpdeskConversationReceipt, () => ok(null, 204)],
    [postHelpdeskConversationPresence, () => ok(null, 204)],
    [postHelpdeskConversationTyping, () => ok(null, 204)],
    [getHelpdeskMe, () => ok({ agent: agent() })],
    [postHelpdeskMeHeartbeat, () => ok(null, 204)],
    [
      putHelpdeskMeStatus,
      ({ body }) => {
        status = body.status as Agent["status"];
        return ok({ agent: agent() });
      },
    ],
    [listHelpdeskTeams, () => ok({ departments: TEAMS })],
    [
      listHelpdeskOperators,
      (request) => {
        const team =
          request.query.departmentId ??
          find(request.query.conversationId)?.conversation.departmentId ??
          null;
        const page = paged("operators", OPERATORS, { ...request, query: { pageSize: "100" } });
        return ok({
          ...(page.body as object),
          departmentId: team,
          team: team ? { id: team, takesChatNow: team !== FINANCE } : null,
        });
      },
    ],
    [
      listHelpdeskCannedReplies,
      (request) => {
        const { ids, kind, departmentId } = request.query;
        return paged(
          "cannedReplies",
          replies.filter(
            (one) =>
              (!ids || ids.split(",").includes(one.id)) &&
              (!kind || (kind === "shared") === one.shared) &&
              (!departmentId || one.departmentId === departmentId),
          ),
          { ...request, query: { sort: "shortcut", ...request.query } },
        );
      },
    ],
    [
      createHelpdeskCannedReply,
      ({ body }) => {
        if (replies.some(({ shortcut }) => shortcut === body.shortcut))
          return refuse(
            409,
            "CONFLICT",
            "helpdesk.canned_shortcut_taken",
            "Another reply uses this shortcut. Choose another.",
          );
        const one = canned(`can_${String(body.shortcut)}`, body as Partial<Canned>);
        replies = [...replies, one];
        return ok({ cannedReply: one }, 201);
      },
    ],
    [
      updateHelpdeskCannedReply,
      ({ params, body }) => {
        const found = replies.find(({ id }) => id === params.id);
        if (!found)
          return refuse(404, "NOT_FOUND", "helpdesk.canned_reply_not_found", "Not found.");
        const one = { ...found, ...(body as Partial<Canned>) };
        replies = replies.map((was) => (was.id === one.id ? one : was));
        return ok({ cannedReply: one });
      },
    ],
    [
      deleteHelpdeskCannedReply,
      ({ params }) => {
        if (!replies.some(({ id }) => id === params.id))
          return refuse(404, "NOT_FOUND", "helpdesk.canned_reply_not_found", "Not found.");
        replies = replies.filter(({ id }) => id !== params.id);
        return ok(null, 204);
      },
    ],
    [
      listHelpdeskBans,
      (request) =>
        paged(
          "bans",
          bans.filter(({ active }) =>
            request.query.state ? active === (request.query.state === "active") : true,
          ),
          { ...request, query: { sort: "-createdAt", ...request.query } },
        ),
    ],
    [
      createHelpdeskBan,
      ({ body }) => {
        const { visitorId, ...rest } = body;
        const made_ = ban(`ban_${bans.length + 1}`, rest as Partial<Ban>);
        const one = { ...made_, visitor: { ...made_.visitor, id: String(visitorId) } };
        bans = [one, ...bans];
        return ok({ ban: one }, 201);
      },
    ],
    [
      liftHelpdeskBan,
      ({ params }) => {
        if (!bans.some(({ id }) => id === params.id))
          return refuse(404, "NOT_FOUND", "helpdesk.ban_not_found", "Not found.");
        bans = bans.filter(({ id }) => id !== params.id);
        return ok(null, 204);
      },
    ],
  ];
}
