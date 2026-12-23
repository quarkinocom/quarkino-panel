import type { QueryClient } from "@tanstack/react-query";

import { stillRunning } from "@/config/backend";
import { isAppError } from "@/lib/api/app-error";

/**
 * The keys of the attempts nobody has heard the end of, kept for as long as the
 * panel is open: a dialog closed and opened again, or a page left and come back
 * to, asks about the same attempt and does not make a second one.
 */
const kept = new WeakMap<QueryClient, Map<string, string>>();

export function attemptsOf(client: QueryClient): Map<string, string> {
  let attempts = kept.get(client);
  if (!attempts) kept.set(client, (attempts = new Map()));
  return attempts;
}

/** Turned away before it was read: a wait that ran out, or a limit. */
const NOT_READ = new Set([408, 429]);

/**
 * Whether the server answered on the merits, so the same key would only be
 * told the same again and a new press is a new attempt. No answer, a 5xx
 * (which the server does not keep), a request turned away unread, one still
 * running elsewhere and one that waits on a fresh proof of who is asking all
 * keep the key.
 */
export function endsTheAttempt(error: unknown, waitsOnStepUp?: (error: unknown) => boolean) {
  if (!isAppError(error)) return false;
  if (error.status <= 0 || error.status >= 500 || NOT_READ.has(error.status)) return false;
  return !stillRunning(error) && !waitsOnStepUp?.(error);
}
