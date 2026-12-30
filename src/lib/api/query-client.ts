/**
 * The cache, configured for a panel that is opened once and kept open all day.
 *
 * Every default here is a decision, not an accepted default, because the two
 * that matter most — how long data stays fresh, and whether returning to the
 * tab refetches — are exactly the ones whose library defaults suit a
 * consumer app and not an operator's console.
 */
import { QueryClient, type DefaultOptions } from "@tanstack/react-query";

import { TRANSPORT_ERROR, isAppError } from "./app-error.ts";

/**
 * A minute. Long enough that paging back and forth through a table is instant,
 * short enough that an operator who leaves a screen open through a deployment
 * is not reading history.
 *
 * The library default is 0 — every mount refetches — which for a panel that
 * mounts the same list on every navigation means a request per click.
 */
export const DEFAULT_STALE_TIME = 60_000;

/**
 * Five minutes before an unused cache entry is dropped.
 *
 * Longer than `staleTime` on purpose: the point of keeping it is that a
 * navigation *back* shows the old page immediately while the new one loads,
 * which is `loading-and-feedback`'s inline-refresh rule applied to routing —
 * the stale value stays visible.
 */
export const DEFAULT_GC_TIME = 300_000;

/**
 * Refetch when the operator comes back to the tab.
 *
 * On for an admin panel, whatever it costs. A console left open on a second
 * monitor is the normal case, and the only thing worse than a request nobody
 * needed is an operator acting on a number that stopped being true an hour ago.
 * `staleTime` keeps this from firing on every alt-tab.
 */
export const REFETCH_ON_FOCUS = true;

/** The longest a read waits by itself for the moment the server named. */
const LONGEST_WAIT_SECONDS = 8;

/**
 * Retries, and the failures that must not be retried.
 *
 * A 401 is not a transient fault — retrying it three times turns one expired
 * session into three failed requests and delays the refresh flow that would
 * have fixed it. The same is true of anything the caller sent wrong: 4xx means
 * *do not send that again*, and retrying a 409 can duplicate work a person
 * already did.
 *
 * A network failure genuinely is transient, so it gets the retries.
 */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (failureCount >= 2) return false;
  if (!isAppError(error)) return false;

  // Told when to come back: worth waiting for on its own only when that is soon.
  if ((error.retryAfterSeconds ?? 0) > LONGEST_WAIT_SECONDS) return false;

  // Never retry something the server refused on its merits.
  if (error.status >= 400 && error.status < 500) return false;

  return (
    error.code === TRANSPORT_ERROR.NETWORK ||
    error.code === TRANSPORT_ERROR.TIMEOUT ||
    error.status >= 500 ||
    error.status === 0
  );
}

export const defaultQueryOptions: DefaultOptions = {
  queries: {
    staleTime: DEFAULT_STALE_TIME,
    gcTime: DEFAULT_GC_TIME,
    refetchOnWindowFocus: REFETCH_ON_FOCUS,
    // Off: a reconnect fires for every flaky wifi blip and a panel with a
    // dozen live queries then sends a dozen requests at the moment the network
    // is least able to carry them. Focus already covers the case that matters.
    refetchOnReconnect: false,
    retry: shouldRetry,
    retryDelay: (attempt, error) =>
      isAppError(error) && error.retryAfterSeconds
        ? error.retryAfterSeconds * 1000
        : Math.min(1000 * 2 ** attempt, 8000),
  },
  mutations: {
    // A mutation is a thing a person did. Retrying it automatically can repeat
    // it; the caller decides.
    retry: false,
  },
};

export function createQueryClient(): QueryClient {
  return new QueryClient({ defaultOptions: defaultQueryOptions });
}
