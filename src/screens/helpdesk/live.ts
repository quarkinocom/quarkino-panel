"use client";
import { useQueryClient } from "@tanstack/react-query";
import * as React from "react";

import {
  countHelpdeskConversations,
  getHelpdeskConversation,
  getHelpdeskMe,
  listHelpdeskConversationMessages,
  listHelpdeskConversations,
  postHelpdeskConversationPresence,
  postHelpdeskConversationTyping,
  subscribeRealtimeSse,
} from "@/lib/api/generated/quarkino-operations";
import type { Operation } from "@/lib/api/operations";
import { queryKeys } from "@/lib/api/query-keys";
import { useApi } from "@/lib/api/react/hooks";
import { useKeyRoot } from "@/lib/api/react/useKeyRoot";
import type { Answer, Body } from "@/lib/api/shapes";
import { resourceOf, usePage } from "@/lib/pages/PageProvider";
import { fillPath } from "@/lib/pages/schema";
import { TopicFeed, type TopicEvent } from "@/lib/realtime/topic-feed";

type Agent = Answer<"getHelpdeskMe">["agent"];
type Target = Body<"postHelpdeskConversationTyping">["target"];

/** One stream carries so many. */
const MOST_TOPICS = 16;
/** Several lines are said of one change; the desk is read once for them. */
const SETTLE_MS = 300;
/** A typing that is not said again is over, and so is a set of who is looking. */
const TYPING_MS = 6_000;
const LOOKING_MS = 30_000;
/** How often either is told, at most, and how often looking has to be. */
const TELL_MS = 2_000;
const STILL_MS = 20_000;

/** What of a conversation is said live and kept nowhere. */
export interface Attention {
  /** The requester is writing. */
  requesterTyping: boolean;
  /** Colleagues who have it open, by id. */
  looking: readonly string[];
  /** Those of them who are writing. */
  typing: readonly string[];
}
export const NOBODY: Attention = { requesterTyping: false, looking: [], typing: [] };

/** An operator's topics: their own, each queue they work, and the conversation in front of them. */
export function topicsOf(agent: Agent | undefined, id: string | undefined): string[] {
  if (!agent) return [];
  return [
    `helpdesk.agent:${agent.organizationId}_${agent.userId}`,
    ...(id ? [`helpdesk.desk:${id}`, `helpdesk.deskLive:${id}`] : []),
    `helpdesk.queue:org_${agent.organizationId}`,
    ...agent.departments.map((team) => `helpdesk.queue:${team.id}`),
  ].slice(0, MOST_TOPICS);
}

const ids = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((one): one is string => typeof one === "string") : [];

interface Seen {
  requesterUntil: number;
  /** Until when each colleague is typing. */
  typing: Readonly<Record<string, number>>;
  looking: readonly string[];
  lookingUntil: number;
}
const NOTHING_SEEN: Seen = { requesterUntil: 0, typing: {}, looking: [], lookingUntil: 0 };

/** What an event of the live topic changes in who is there. */
export function noticed(
  seen: Seen,
  { name, data }: Pick<TopicEvent, "name" | "data">,
  now: number,
) {
  const said = (data ?? {}) as Record<string, unknown>;
  if (name === "viewers") {
    const typing = Object.fromEntries(ids(said.typing).map((one) => [one, now + LOOKING_MS]));
    return { ...seen, looking: ids(said.viewing), typing, lookingUntil: now + LOOKING_MS };
  }
  if (name !== "typing") return seen;
  const until = said.active === true ? now + TYPING_MS : 0;
  return typeof said.userId === "string"
    ? { ...seen, typing: { ...seen.typing, [said.userId]: until } }
    : { ...seen, requesterUntil: until };
}

export function attentionOf(seen: Seen, me: string | undefined, now: number): Attention {
  const typing = Object.entries(seen.typing).flatMap(([one, until]) =>
    until > now && one !== me ? [one] : [],
  );
  const looking = seen.lookingUntil > now ? seen.looking.filter((one) => one !== me) : [];
  return {
    requesterTyping: seen.requesterUntil > now,
    looking: [...new Set([...looking, ...typing])],
    typing,
  };
}

export interface DeskLive {
  live: boolean;
  attention: Attention;
}
export const DeskLiveContext = React.createContext<DeskLive>({ live: false, attention: NOBODY });
export const useDeskLive = () => React.useContext(DeskLiveContext);

/**
 * Follows the desk while its page is on the screen. An event is only a reason to read:
 * what is shown always comes from the same answers as without a stream, so a line that
 * is lost, late or said twice changes nothing.
 */
export function useFollowedDesk(agent: Agent | undefined, id: string | undefined): DeskLive {
  const api = useApi();
  const client = useQueryClient();
  const root = useKeyRoot();
  const { config, offered } = usePage();
  const [live, setLive] = React.useState(false);
  const [seen, setSeen] = React.useState<{ id: string | undefined; now: number; who: Seen }>({
    id,
    now: 0,
    who: NOTHING_SEEN,
  });
  const topics = offered(subscribeRealtimeSse) ? topicsOf(agent, id).join(",") : "";
  // Its place in each topic goes along when the set of them changes.
  const cursor = React.useRef<string | undefined>(undefined);

  React.useEffect(() => {
    if (!topics) return;
    const resource = (operation: Operation) => resourceOf(config, operation);
    const read = (operation: Operation, { whole = false } = {}) => {
      const path = fillPath(operation.path, { id: id ?? "" });
      const queryKey = queryKeys.detail(root, resource(operation), path);
      // The thread asks only for what is new, unless what it holds is said to be old.
      void (whole
        ? client.invalidateQueries({ queryKey })
        : client.refetchQueries({ queryKey, type: "active" }));
    };
    const readDesk = () => {
      const lists = `${resource(listHelpdeskConversations)}#${listHelpdeskConversations.path}`;
      void client.invalidateQueries({ queryKey: queryKeys.lists(root, lists) });
      read(countHelpdeskConversations);
      if (id) read(getHelpdeskConversation);
    };
    let timer: ReturnType<typeof setTimeout> | undefined;
    const settle = () => {
      timer ??= setTimeout(() => {
        timer = undefined;
        readDesk();
      }, SETTLE_MS);
    };
    const feed = new TopicFeed({
      open: (from, signal) => {
        cursor.current = from ?? cursor.current;
        const at = cursor.current;
        return api.stream(
          subscribeRealtimeSse.path,
          { topics, ...(at !== undefined && { cursor: at }) },
          signal,
        );
      },
      onEvent: ({ topic, name, data }) => {
        if (topic === `helpdesk.deskLive:${id}`) {
          const now = Date.now();
          setSeen((before) => ({
            id,
            now,
            who: noticed(before.id === id ? before.who : NOTHING_SEEN, { name, data }, now),
          }));
          return;
        }
        if (name === "message") read(listHelpdeskConversationMessages);
        if (name === "message_updated") read(listHelpdeskConversationMessages, { whole: true });
        settle();
      },
      onReset: () => {
        if (id) read(listHelpdeskConversationMessages, { whole: true });
        settle();
      },
      onLive: setLive,
      // Any request renews a session that has run out; this one is small.
      renew: () => api.request({ method: getHelpdeskMe.method, path: getHelpdeskMe.path }),
    });
    const follow = () => (document.hidden ? feed.stop() : feed.start());
    follow();
    document.addEventListener("visibilitychange", follow);
    return () => {
      document.removeEventListener("visibilitychange", follow);
      clearTimeout(timer);
      feed.stop();
    };
  }, [api, client, config, id, root, topics]);

  // What is said live lapses by itself, so the clock is looked at while anything is.
  const { now, who } = seen.id === id ? seen : { now: 0, who: NOTHING_SEEN };
  const attention = attentionOf(who, agent?.userId, now);
  const anyone = attention.requesterTyping || attention.looking.length > 0;
  React.useEffect(() => {
    if (!anyone) return;
    const timer = setInterval(() => setSeen((one) => ({ ...one, now: Date.now() })), 1_000);
    return () => clearInterval(timer);
  }, [anyone]);

  return { live, attention: live ? attention : NOBODY };
}

/**
 * Tells colleagues that this operator has the conversation open, and what they are
 * writing. Only while there is a stream to say it on: nobody would hear it otherwise.
 */
export function useToldAttention(id: string): (target: Target | null) => void {
  const api = useApi();
  const { live } = useDeskLive();
  const { offered } = usePage();
  const looks = live && offered(postHelpdeskConversationPresence);
  const types = live && offered(postHelpdeskConversationTyping);

  React.useEffect(() => {
    if (!looks) return;
    const tell = (state: Body<"postHelpdeskConversationPresence">["state"]) => {
      const { method, path } = postHelpdeskConversationPresence;
      // Nothing is said of a failure: it is told again, and lapses if it is not.
      api.request({ method, path: fillPath(path, { id }), body: { state } }).catch(() => {});
    };
    tell("viewing");
    const timer = setInterval(() => {
      if (!document.hidden) tell("viewing");
    }, STILL_MS);
    return () => {
      clearInterval(timer);
      tell("left");
    };
  }, [api, id, looks]);

  const told = React.useRef<{ target: Target; at: number } | null>(null);
  return React.useCallback(
    (target) => {
      if (!types) return;
      const last = told.current;
      const now = Date.now();
      if (target === null ? last === null : last?.target === target && now - last.at < TELL_MS)
        return;
      told.current = target && { target, at: now };
      const { method, path } = postHelpdeskConversationTyping;
      const body = { active: target !== null, target: target ?? last!.target };
      api
        .request({
          method,
          path: fillPath(path, { id }),
          body: body satisfies Body<"postHelpdeskConversationTyping">,
        })
        .catch(() => {});
    },
    [api, id, types],
  );
}
