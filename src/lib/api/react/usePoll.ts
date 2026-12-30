"use client";
import * as React from "react";
import { useQuery } from "@tanstack/react-query";

import type { AppError } from "../app-error";
import { DEFAULT_POLL_POLICY, Poller, type PollPolicy, type PollStatus } from "../polling";
import { queryKeys } from "../query-keys";
import { useApi } from "./ApiProvider";
import { useKeyRoot } from "./useKeyRoot";

export interface UsePollOptions<T> {
  /** Whether this answer means the work has finished, well or badly. */
  settled: (value: T) => boolean;
  /** Off until there is something to watch — a job id, a started export. */
  enabled?: boolean;
  policy?: PollPolicy;
  /** Another number asks again after the work has settled: the same job was set going once more. */
  round?: number;
}

/**
 * Ask a status endpoint until the work behind it has finished.
 *
 * The asking is a `Poller`, and each ask is this query's own `refetch`, so the
 * answer is cached under `queryKeys.status` like any other and a second screen
 * watching the same job reads the same entry. The query itself never fetches
 * on its own (`enabled: false`) and never retries: the poll is the retry, on
 * its own backoff, and a TanStack retry inside it would be a second schedule.
 *
 * **What it does not do is tell anybody after they leave.** An operator who
 * starts a forty-minute export and navigates away gets no word when it ends:
 * the notification bell is absent where the backend has no inbox, and a toast
 * does not survive a navigation. What they do get is that the work's state is
 * the server's, so coming back to the screen asks again at once and shows where
 * it got to. The decision and its reasons are recorded; a persistent strip in
 * the chrome is the answer if one becomes necessary, and it would be built on
 * this.
 */
export function usePoll<T>(
  resource: string,
  path: string,
  id: string,
  { settled, enabled = true, policy = DEFAULT_POLL_POLICY, round = 0 }: UsePollOptions<T>,
) {
  const api = useApi();
  const root = useKeyRoot();
  const query = useQuery<T, AppError>({
    queryKey: queryKeys.status(root, resource, id),
    queryFn: ({ signal }) => api.request<T>({ method: "GET", path, signal }),
    enabled: false,
    retry: false,
  });

  const [status, setStatus] = React.useState<PollStatus>("idle");
  const { refetch } = query;
  // Read at the moment of asking, so a caller's inline predicate does not
  // restart the poll on every render.
  const isSettled = React.useEffectEvent((value: T) => settled(value));
  const ask = React.useEffectEvent(async () => {
    const result = await refetch({ throwOnError: true });
    return result.data as T;
  });

  const { intervalMs, backoff, ceilingMs, giveUpAfterMs } = policy;
  React.useEffect(() => {
    if (!enabled) return;
    const poller = new Poller<T>({
      tick: () => ask(),
      settled: (value) => isSettled(value),
      onStatus: setStatus,
      policy: { intervalMs, backoff, ceilingMs, giveUpAfterMs },
    });
    poller.start();
    return () => poller.stop();
  }, [enabled, path, round, intervalMs, backoff, ceilingMs, giveUpAfterMs]);

  return {
    data: query.data,
    error: query.error,
    /** Where the poll has got to; `data` is where the work has. */
    status: enabled ? status : "idle",
  };
}
