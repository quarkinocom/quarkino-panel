"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";

import type { AppError } from "@/lib/api/app-error";
import {
  countHelpdeskConversations,
  getHelpdeskConversation,
  getHelpdeskMe,
  listHelpdeskConversationMessages,
  listHelpdeskConversations,
  listHelpdeskOperators,
  listHelpdeskTeams,
} from "@/lib/api/generated/quarkino-operations";
import type { ListQuery } from "@/lib/api/list-query";
import type { Operation } from "@/lib/api/operations";
import { queryKeys } from "@/lib/api/query-keys";
import { useApi, useDetail, useList } from "@/lib/api/react/hooks";
import { useSession } from "@/lib/api/react/SessionProvider";
import { useKeyRoot } from "@/lib/api/react/useKeyRoot";
import type { Answer } from "@/lib/api/shapes";
import { resourceOf, usePage } from "@/lib/pages/PageProvider";
import { fillPath } from "@/lib/pages/schema";

import {
  joined,
  lastSeqOf,
  nameOf,
  named,
  withNewest,
  type Conversation,
  type Names,
  type Opened,
  type Thread,
} from "./desk";
import { useDeskLive } from "./live";

/** How often each is asked again while the page is on the screen. */
const THREAD_MS = 5_000;
const DESK_MS = 15_000;
/** And while a stream says what happens, in case it leaves something out. */
const LIVE_MS = 60_000;
const useEvery = (every: number) => (useDeskLive().live ? LIVE_MS : every);
/** How long the newest page may go without being read whole. */
const WHOLE_MS = 60_000;

type Page = Answer<"listHelpdeskConversationMessages">;

function useAsked<T>(
  operation: Operation,
  {
    params,
    query,
    every,
    enabled = true,
  }: {
    params?: Record<string, string>;
    query?: Record<string, string>;
    every?: number;
    enabled?: boolean;
  } = {},
) {
  const { config, offered } = usePage();
  const path = fillPath(operation.path, params ?? {});
  return useDetail<T>(
    resourceOf(config, operation),
    path,
    query ? `${path}?${new URLSearchParams(query)}` : path,
    { enabled: enabled && offered(operation), refetchInterval: every },
    query,
  );
}

export const useCounts = () =>
  useAsked<Answer<"countHelpdeskConversations">>(countHelpdeskConversations, {
    every: useEvery(DESK_MS),
  });

export function useQueue(query: ListQuery) {
  const { config } = usePage();
  const { path, list } = listHelpdeskConversations;
  const every = useEvery(DESK_MS);
  return useList<Conversation>(
    `${resourceOf(config, listHelpdeskConversations)}#${path}`,
    path,
    list,
    query,
    { refetchInterval: every, placeholderData: (before) => before },
  );
}

/** One that has left the operator's sight is a 404, and is not asked for again. */
export const useOpened = (id: string | undefined) => {
  const { config, offered } = usePage();
  const path = fillPath(getHelpdeskConversation.path, { id: id ?? "" });
  const every = useEvery(DESK_MS);
  return useDetail<Opened>(resourceOf(config, getHelpdeskConversation), path, path, {
    enabled: id !== undefined && offered(getHelpdeskConversation),
    refetchInterval: ({ state }) => (state.error ? false : every),
  });
};

export const useAgent = () => useAsked<Answer<"getHelpdeskMe">>(getHelpdeskMe).data?.agent;

/** Who the operator is to the helpdesk, or else to the session while that is still read. */
export function useMe(): string | undefined {
  const agent = useAgent();
  const { session } = useSession();
  return agent?.userId ?? session?.id;
}

export function useTeams() {
  const { reading } = usePage();
  const { data } = useAsked<Answer<"listHelpdeskTeams">>(listHelpdeskTeams);
  return React.useMemo(
    () => data?.departments.map(({ id, name }) => ({ id, name: named(name, reading) })),
    [data, reading],
  );
}

/** Whoever may work it, in the team it is in or the one named. */
export const useOperators = (conversationId: string | undefined, departmentId?: string) =>
  useAsked<Answer<"listHelpdeskOperators">>(listHelpdeskOperators, {
    enabled: conversationId !== undefined,
    query: {
      ...(conversationId && { conversationId }),
      ...(departmentId && { departmentId }),
      pageSize: "100",
    },
  });

/** The operators of a team, or of the organisation, whatever is open. */
export const useOperatorsOf = (departmentId: string | undefined) =>
  useAsked<Answer<"listHelpdeskOperators">>(listHelpdeskOperators, {
    query: { ...(departmentId && { departmentId }), pageSize: "100" },
  });

/** Whoever and whatever an event names by id alone. */
export function useNames(opened: Opened | undefined, thread: Thread | undefined): Names {
  const teams = useTeams();
  const { data } = useOperators(opened?.conversation.id);
  return React.useMemo(() => {
    const people = new Map<string, string>();
    for (const { id, ...one } of data?.operators ?? []) people.set(id, nameOf(one));
    for (const { author } of thread?.messages ?? [])
      if (author) people.set(author.id, nameOf(author));
    const owner = opened?.conversation.assignee;
    if (owner) people.set(owner.id, nameOf(owner));
    return {
      person: (id) => people.get(id) || undefined,
      team: (id) => teams?.find((one) => one.id === id)?.name,
    };
  }, [data, opened, teams, thread]);
}

/**
 * The thread of one conversation, kept up to date.
 *
 * Every few seconds only what is after the last message is asked for. An edited note
 * or a message taken back changes one that is held already, so the newest page is read
 * whole each minute, and at once after a write of this page's own.
 */
export function useThread(id: string | undefined) {
  const api = useApi();
  const root = useKeyRoot();
  const client = useQueryClient();
  const { config, offered } = usePage();
  const path = fillPath(listHelpdeskConversationMessages.path, { id: id ?? "" });
  const every = useEvery(THREAD_MS);
  const queryKey = queryKeys.detail(
    root,
    resourceOf(config, listHelpdeskConversationMessages),
    path,
  );
  const read = (query: Record<string, string>, signal?: AbortSignal) =>
    api.request<Page>({ method: "GET", path, query, signal });

  const thread = useQuery<Thread, AppError>({
    queryKey,
    enabled: id !== undefined && offered(listHelpdeskConversationMessages),
    refetchInterval: ({ state }) => (state.error ? false : every),
    queryFn: async ({ signal }) => {
      const state = client.getQueryState<Thread>(queryKey);
      const held = state?.data;
      const now = Date.now();
      if (held && !state?.isInvalidated && now - held.wholeAt < WHOLE_MS) {
        const more = await read({ afterSeq: String(lastSeqOf(held)) }, signal);
        if (more.messages.length === 0) return held;
        // More than a page behind: only the newest is of use, read whole below.
        if (!more.hasMore) return { ...held, messages: joined(held.messages, more.messages) };
      }
      return withNewest(held, await read({}, signal), now);
    },
  });

  const [reading, setReading] = React.useState(false);
  const [olderFailed, setOlderFailed] = React.useState(false);
  const first = thread.data?.messages[0]?.seq;
  const older = async () => {
    if (first === undefined) return;
    setReading(true);
    setOlderFailed(false);
    try {
      const page = await read({ beforeSeq: String(first) });
      client.setQueryData<Thread>(
        queryKey,
        (held) =>
          held && {
            ...held,
            messages: joined(page.messages, held.messages),
            hasOlder: page.hasMore,
          },
      );
    } catch {
      setOlderFailed(true);
    } finally {
      setReading(false);
    }
  };
  return { ...thread, older, readingOlder: reading, olderFailed };
}
