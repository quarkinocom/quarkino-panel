import type { QueryClient } from "@tanstack/react-query";

import { TRANSPORT_ERROR, isAppError, type AppError } from "../app-error.ts";
import { RefreshCoordinator } from "../session/refresh.ts";
import type { Session } from "../session/capabilities.ts";
import { hasUnsavedWork } from "./unsaved-work.ts";
import { forgetOperator } from "../../browser-storage.ts";
import { markSessionEnded } from "./session-ended.ts";

export interface SessionRefreshOptions {
  /** How to leave. A full navigation in the browser; a recorder in a test. */
  navigate?: (path: string) => void;
  /**
   * Called instead of leaving when the page holds unsaved input.
   *
   * The session is ended on the server either way; what this decides is only
   * whether the page is thrown away. Without it, the page always is.
   */
  onHold?: () => void;
  /** Runs one refresh at a time across the tabs. Injectable for tests. */
  lock?: RefreshLock;
}

export type RefreshLock = (run: () => Promise<void>) => Promise<void>;

/**
 * One refresh at a time in this browser, not only in this tab.
 *
 * The tabs share the panel's cookies and nothing else, so two of them that
 * wake up together both present the same refresh token. The backend rotates it
 * for the first and reads the second as a stolen token being replayed — and
 * answers that by revoking **every** session the operator has, on every device.
 *
 * Waiting is the whole fix. By the time the second tab gets the lock the
 * browser holds the new cookie, so its refresh presents the current token and
 * is an ordinary one.
 *
 * Where the browser has no Web Locks (a page served over plain http) it runs
 * unlocked, which is what the panel did everywhere before.
 */
const acrossTabs: RefreshLock = async (run) => {
  if (typeof navigator === "undefined" || !navigator.locks) return run();
  await navigator.locks.request("panel-session-refresh", run);
};

/**
 * The client's half of an expired session.
 *
 * `ApiClient` retries a 401 once, through this coordinator: one call to the
 * panel's own `/api/auth/refresh`, however many requests noticed the 401 at
 * once. When the refresh fails, or the retried request is refused again, the
 * session is over — and what happens next depends on whether the operator has
 * typed something that would be lost:
 *
 * - **Nothing held**: `endSession` below takes them to sign-in and back.
 * - **A form holds input** (`unsaved-work.ts`): the panel's cookies are still
 *   cleared, but the page stays, and `onHold` lets the shell say plainly that
 *   nothing was saved and offer a way to sign in without leaving it.
 */
export function createSessionRefresh(
  queryClient: QueryClient,
  options: SessionRefreshOptions = {},
): RefreshCoordinator {
  const navigate = options.navigate ?? leave;
  const lock = options.lock ?? acrossTabs;
  return new RefreshCoordinator({
    refresh: () =>
      lock(async () => {
        // An answer that was lost is asked for once more, at once: for a few
        // seconds the backend answers a repeat with the same pair, and later it
        // reads one as a token used twice and closes the session.
        await askForRefresh().catch((error: AppError) => {
          if (error.status !== 0 && error.status !== 502 && error.status !== 504) throw error;
          return askForRefresh();
        });
      }),
    onSessionEnded: (error) => {
      if (options.onHold && hasUnsavedWork()) {
        // Signed out on the server now rather than when the operator decides:
        // after a *second* 401 the panel's cookies are still set, and while
        // they are, `proxy.ts` sends a visitor to `/signin` straight back out
        // again — so the "sign in in a new tab" the shell offers would land
        // on a screen that 401s instead of on the form.
        void signOutOnServer();
        // The page stays and the operator's browser data does not: an
        // expired session is most often somebody who walked away, and the
        // person who sits down next is the one this is for. The same operator
        // resuming loses this browser's copy and nothing else.
        forgetOperator();
        options.onHold();
        return;
      }
      void endSession(queryClient, navigate, endedBy(error));
    },
  });
}

/**
 * Leave, the way signing out leaves, and come back to where the operator was.
 *
 * The query cache is cleared first — it holds answers that were only meant for
 * the session that just ended — and the operator's browser data with it
 * (`browser-storage.ts`). Then the panel's own cookies: a failed refresh
 * has already cleared them on the server, but a *second 401* has not, and a
 * session cookie left in place would bounce the operator straight back into a
 * screen that 401s again.
 *
 * The last step reloads the page the operator is on rather than going to
 * `/signin` directly. `proxy.ts` then sees no session, records this page in the
 * return-to cookie and redirects to sign-in — so after signing in again they
 * land where they were, which is a stated criterion, and the one place that
 * writes the return-to cookie stays the one place that does.
 */
export async function endSession(
  queryClient: QueryClient,
  navigate: (path: string) => void = leave,
  reason?: string,
): Promise<void> {
  queryClient.clear();
  forgetOperator();
  await signOutOnServer();
  // After the operator's data is forgotten, so the note survives it.
  markSessionEnded(reason);
  navigate(`${window.location.pathname}${window.location.search}`);
}

/**
 * Sign out on purpose: the server, then everything this browser held for the
 * operator, then the sign-in page.
 *
 * Told to the server first. A sign-out that clears the browser and fails to
 * reach the backend leaves a live session behind and an operator who believes
 * they are signed out — which is the worst of both. Then the query cache,
 * cleared rather than invalidated because invalidating *refetches*; then the
 * operator's browser data. A full navigation last: it discards every
 * piece of in-memory state at once, which is the only way to be sure nothing
 * from the previous session survives on screen.
 *
 * One function for the account menu and `SessionProvider` alike. Until then
 * the menu's *Sign out* was a link to `/signin` — which `proxy.ts` sends a
 * signed-in visitor straight back out of — so it signed nobody out: both
 * session cookies survived it, and this was reachable from nowhere.
 */
export async function signOut(
  queryClient: QueryClient,
  navigate: (path: string) => void = (path) => window.location.assign(path),
): Promise<void> {
  await signOutOnServer();
  queryClient.clear();
  forgetOperator();
  navigate("/signin");
}

/**
 * Who is signed in now, or `null` for nobody.
 *
 * Asked before a held page carries on after the operator signed in again in
 * another tab. The answer is shown to them rather than compared with anything,
 * because the tab has no record of who it belonged to — and the check that
 * matters is a person reading *"signed in as …"* before a form they filled in
 * as one operator is sent as another.
 */
export async function currentSession(): Promise<Session | null> {
  try {
    const response = await fetch("/api/auth/me", { credentials: "same-origin" });
    if (!response.ok) return null;
    const body = (await response.json()) as { session?: Session | null };
    return body.session ?? null;
  } catch {
    return null;
  }
}

/**
 * Why, in the server's words, where it is something the operator should know:
 * their session's token was used twice, by a stale copy or by somebody else, and
 * the session was closed as a precaution. A session that only ran out says nothing.
 */
const endedBy = (error: AppError): string | undefined =>
  error.key === "auth.refresh_reused" && error.message ? error.message : undefined;

async function askForRefresh(): Promise<void> {
  const response = await fetch("/api/auth/refresh", {
    method: "POST",
    credentials: "same-origin",
    // Finished even if the page goes away: a rotation whose answer is lost
    // leaves the browser holding the token that was just retired.
    keepalive: true,
  }).catch((): never => {
    throw { code: TRANSPORT_ERROR.NETWORK, message: "", status: 0 } satisfies AppError;
  });
  if (!response.ok) throw await readError(response);
}

function leave(path: string): void {
  window.location.replace(path);
}

async function signOutOnServer(): Promise<void> {
  await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" }).catch(
    () => undefined,
  );
}

async function readError(response: Response): Promise<AppError> {
  try {
    const body: unknown = await response.json();
    const error = (body as { error?: unknown } | null)?.error;
    if (isAppError(error)) return error;
  } catch {
    // Not JSON: fall through to a plain refusal.
  }
  return { code: "UNAUTHORIZED", message: "", status: response.status };
}
