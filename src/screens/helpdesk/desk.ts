import type { Answer, Body, Row } from "@/lib/api/shapes";
import { toTranslations } from "@/lib/forms/translations";
import type { Chip, Reading } from "@/lib/pages/binding";

export type Conversation = Row<"listHelpdeskConversations", "conversations">;
export type Opened = Answer<"getHelpdeskConversation">;
export type Message = Row<"listHelpdeskConversationMessages", "messages">;
export type Attachment = Message["attachments"][number];
export type Agent = Answer<"getHelpdeskMe">["agent"];
export type Operator = Row<"listHelpdeskOperators", "operators">;
export type Team = Row<"listHelpdeskTeams", "departments">;
export type Moved = NonNullable<Answer<"assignHelpdeskConversation">["moved"]>;
export type Reply = Body<"postHelpdeskConversationMessage">;
export type Status = NonNullable<Conversation["ticket"]>["status"];
export type Priority = NonNullable<Conversation["ticket"]>["priority"];

export const STATUSES = [
  "NEW",
  "OPEN",
  "PENDING",
  "ON_HOLD",
  "SOLVED",
  "CLOSED",
] as const satisfies readonly Status[];
export const PRIORITIES = [
  "LOW",
  "NORMAL",
  "HIGH",
  "URGENT",
] as const satisfies readonly Priority[];

/** The capability that lets somebody hand out other people's work. */
export const LEADS = "helpdesk:assign";
/** How many files one message carries, as the contract has it. */
export const MOST_FILES = 5;
/** How long a note's author may change it. The server holds to it; this only stops offering. */
const NOTE_EDIT_MS = 10 * 60_000;

/** The queues, as the server names its views, and the filter that is the chats waiting. */
export const QUEUES = ["mine", "unassigned", "department", "all", "waiting"] as const;
export type Queue = (typeof QUEUES)[number];
export const isQueue = (value: string | null): value is Queue =>
  (QUEUES as readonly (string | null)[]).includes(value);

/** What the list is asked for in each queue. */
export const queueFilters = (queue: Queue): Record<string, string | boolean> =>
  queue === "waiting" ? { view: "all", sessionState: "QUEUED" } : { view: queue, isOpen: true };

/** A name by language: the reader's, or else whichever there is. */
export const named = (name: unknown, { locale }: Pick<Reading, "locale">): string => {
  const names = toTranslations(name);
  return names[locale.split("-")[0]!] ?? Object.values(names).find(Boolean) ?? "";
};

export const nameOf = (
  person: { firstName: string | null; lastName: string | null; displayName?: string | null } | null,
): string =>
  person ? person.displayName || [person.firstName, person.lastName].filter(Boolean).join(" ") : "";

export const requesterOf = (
  { requesterName }: Pick<Conversation, "requesterName">,
  { words }: Reading,
): string => requesterName || words("visitor-unnamed");

/** What a conversation is called: its ticket, or whoever is writing. */
export const headlineOf = (
  conversation: Pick<Conversation, "requesterName">,
  ticket: Pick<NonNullable<Conversation["ticket"]>, "number" | "subject"> | null,
  reading: Reading,
): string => (ticket ? `#${ticket.number} ${ticket.subject}` : requesterOf(conversation, reading));

const STATUS_TONE: Readonly<Record<Status, Chip["tone"]>> = {
  NEW: "info",
  OPEN: "progress",
  PENDING: "warning",
  ON_HOLD: "neutral",
  SOLVED: "success",
  CLOSED: "neutral",
};
export const statusChip = (status: Status, { words }: Reading): Chip => ({
  label: words(`status-${status}`),
  tone: STATUS_TONE[status],
});

/** Where a conversation stands: its live chat first, then its ticket, then whether it is open. */
export function standingOf(
  { session, ticket, isOpen }: Pick<Conversation, "session" | "ticket" | "isOpen">,
  reading: Reading,
): Chip {
  const { words } = reading;
  if (session?.state === "ACTIVE") return { label: words("chat-served"), tone: "success" };
  if (session && session.state !== "ENDED")
    return { label: words("chat-waiting"), tone: "warning" };
  if (ticket) return statusChip(ticket.status, reading);
  return isOpen
    ? { label: words("chat-ended"), tone: "neutral" }
    : { label: words("status-CLOSED"), tone: "neutral" };
}

/** Whether a chat is on, and whether anybody has it yet. */
export const isLive = (session: Conversation["session"] | Opened["session"]): boolean =>
  session !== null && session.state !== "ENDED";
export const isWaiting = (session: Conversation["session"] | Opened["session"]): boolean =>
  session?.state === "QUEUED" || session?.state === "OFFERED";

export const isClosed = ({ conversation, ticket }: Opened): boolean =>
  !conversation.isOpen || ticket?.status === "CLOSED";

/** What this operator is offered on the conversation that is open. */
export interface Offers {
  pickUp: boolean;
  transfer: boolean;
  end: boolean;
  convert: boolean;
  release: boolean;
  guestLink: boolean;
  ban: boolean;
  write: boolean;
}

/**
 * The server decides each of these again under its own lock; this only keeps
 * from offering what it would refuse. A lead is whoever may hand out others' work.
 */
export function offersOn(opened: Opened, me: string | undefined, leads: boolean): Offers {
  const { conversation, requester, session, ticket } = opened;
  const mine = me !== undefined && conversation.assignee?.id === me;
  const closed = isClosed(opened);
  const live = isLive(session);
  const waiting = isWaiting(session);
  return {
    pickUp: !closed && conversation.assignee === null,
    transfer: live && !closed && session?.state !== "OFFERED" && (mine || leads),
    end: live && (mine || leads),
    convert: !ticket && !closed && (!live || mine || leads),
    release: !closed && conversation.assignee !== null && (mine || leads),
    guestLink: ticket !== null && !requester.userId && Boolean(requester.email),
    ban: requester.visitorId !== null,
    // A chat nobody has picked up is answered by picking it up.
    write: !closed && !(waiting && !mine),
  };
}

export const mayEditNote = (message: Message, me: string | undefined, now: number): boolean =>
  message.kind === "TEXT" &&
  message.visibility === "INTERNAL" &&
  message.redactedAt === null &&
  me !== undefined &&
  message.author?.id === me &&
  now - Date.parse(message.createdAt) < NOTE_EDIT_MS;

export const mayRedact = (message: Message): boolean =>
  message.kind === "TEXT" && message.redactedAt === null;

/* ---- The thread --------------------------------------------------------- */

export interface Thread {
  messages: readonly Message[];
  /** There are older ones than the first held here. */
  hasOlder: boolean;
  /** When the newest page was last read whole, so an edit or a removal is seen too. */
  wholeAt: number;
}

/** Two pages as one, by `seq`; of a message in both, the later revision. */
export function joined(held: readonly Message[], read: readonly Message[]): readonly Message[] {
  const bySeq = new Map(held.map((one) => [one.seq, one]));
  for (const one of read) {
    const before = bySeq.get(one.seq);
    if (!before || one.rev >= before.rev) bySeq.set(one.seq, one);
  }
  return [...bySeq.values()].sort((a, b) => a.seq - b.seq);
}

/** The newest page over what is held: joined, or alone where messages lie between the two. */
export function withNewest(
  held: Thread | undefined,
  page: { messages: readonly Message[]; hasMore: boolean },
  now: number,
): Thread {
  const last = held?.messages.at(-1)?.seq;
  const first = page.messages[0]?.seq;
  if (held && last !== undefined && first !== undefined && first <= last + 1)
    return {
      messages: joined(held.messages, page.messages),
      hasOlder: held.hasOlder,
      wholeAt: now,
    };
  return { messages: page.messages, hasOlder: page.hasMore, wholeAt: now };
}

/** The last `seq` the operator has in front of them. */
export const lastSeqOf = (thread: Thread | undefined): number => thread?.messages.at(-1)?.seq ?? 0;

const text = (value: unknown): string => (typeof value === "string" ? value : "");
const inside = (value: unknown, key: string): string =>
  typeof value === "object" && value !== null ? text((value as Record<string, unknown>)[key]) : "";

/** Whoever an event names, by the ids the desk already knows. */
export interface Names {
  person: (id: string) => string | undefined;
  team: (id: string) => string | undefined;
}

/** What happened, in one line. A kind this does not know is said as something that happened. */
export function eventLine({ event, author }: Message, names: Names, reading: Reading): string {
  const { words } = reading;
  const by = nameOf(author);
  switch (text(event?.type)) {
    case "assignment": {
      const person = inside(event?.to, "assigneeId");
      const team = inside(event?.to, "departmentId");
      const before = inside(event?.from, "departmentId");
      const teamName = team && team !== before ? names.team(team) : undefined;
      if (person) {
        const name = names.person(person) ?? words("a-colleague");
        return teamName
          ? words("event-assigned-in", { name, team: teamName })
          : words("event-assigned", { name });
      }
      if (teamName) return words("event-to-team", { team: teamName });
      return team ? words("event-released") : words("event-unrouted");
    }
    case "ticket_status": {
      const to = text(event?.to);
      const status = to in STATUS_TONE ? words(`status-${to}`) : to;
      return by
        ? words("event-status-by", { name: by, status })
        : words("event-status", { status });
    }
    case "chat_ended": {
      const how = text(event?.by);
      return how === "agent" && by
        ? words("event-ended-by", { name: by })
        : words(
            how === "requester"
              ? "event-ended-visitor"
              : how === "idle"
                ? "event-ended-idle"
                : "event-ended",
          );
    }
    case "chat_converted":
      return words("event-converted", { number: String(event?.ticketNumber ?? "") });
    case "chat_idle_warning":
      return words("event-idle");
    case "chat_reopened":
      return words("event-reopened");
    case "chat_transferred":
      return words("event-transferred");
    case "chat_offline":
      return words("event-offline");
    default:
      return words("event-other");
  }
}

/** Why the move was made, which only colleagues read. */
export const eventNote = ({ event }: Message): string => text(event?.note);

/* ---- Who may take it ----------------------------------------------------- */

/** Why a transfer would not reach somebody, by the server's own three tests; `null` where it would. */
export function awayReason({ takesChatNow, status, present, chat }: Operator): string | null {
  if (takesChatNow) return null;
  if (!present) return "away-absent";
  if (status !== "ONLINE") return "away-status";
  return chat.load >= chat.limit ? "away-full" : "away-now";
}

/** The day a ban ends, from the length chosen. Nothing is one that stays until it is lifted. */
const LENGTHS: Readonly<Record<string, number>> = { hour: 1, day: 24, week: 168, month: 720 };
export const endsAt = (length: unknown, now: number): string | undefined => {
  const hours = LENGTHS[text(length)];
  return hours ? new Date(now + hours * 3_600_000).toISOString() : undefined;
};
