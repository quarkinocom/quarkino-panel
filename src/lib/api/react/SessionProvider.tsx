"use client";
import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { actingWorkspace } from "@/lib/workspace/resolve";
import { useWorkspace } from "@/lib/workspace/WorkspaceProvider";
import { isAppError } from "../app-error";
import { offerOf, runElsewhere, type Offer, type Operation } from "../operations";
import { can, canAll, canAny, type Access, type Session } from "../session/capabilities";
import { signOut as signOutAndLeave } from "./session-refresh";
import { useSessionSeed } from "./session-seed";

/**
 * Who is signed in, and what the panel will show them.
 *
 * `security-review` again, because it is the thing most likely to be misread:
 *
 * > **Client-side RBAC is UX. Server-side RBAC is security.**
 *
 * `can()` here hides doors an operator cannot open. It is not an access
 * decision and must never be treated as one — the backend enforces
 * capabilities itself, and a screen that skips a server check because
 * `can()` said yes has built a lock with the key taped to it.
 */
interface SessionContextValue {
  /** Who it is, with what they may do in the workspace the page is in. */
  session: Session | null;
  can: (capability: string) => boolean;
  canAll: (capabilities: readonly string[]) => boolean;
  canAny: (capabilities: readonly string[]) => boolean;
  /** Whether to draw the control that calls this operation. */
  offers: (operation: Operation) => Offer;
  /** Whether it is refused for the organisation they act in, and not for what they hold. */
  elsewhere: (operation: Operation) => boolean;
  signOut: () => Promise<void>;
  /** The id of the workspace the operator acts in, as records carry it, where the backend says it. */
  workspaceId: string | null;
}

const SessionContext = React.createContext<SessionContextValue | null>(null);

/** The key the session is cached under. Cleared with the rest on sign-out. */
export const SESSION_QUERY_KEY = ["session"] as const;

/** What they may do, per workspace. Under the session's key, and cleared with it. */
export const ACCESS_QUERY_KEY = [...SESSION_QUERY_KEY, "access"] as const;

const NOTHING: readonly string[] = [];

/**
 * Mounted by `AppApiProvider`, so every shell that builds the API client —
 * the base's and every fork's — has it. It was mounted nowhere, so
 * `useSession()` threw wherever it was called and `can()` was reachable from
 * no screen at all.
 *
 * The session is the server's, from the first HTML (`readServerSession`).
 * `load` is asked only when the server had a credential and no session — an
 * access token that expired between requests, which a server component cannot
 * refresh. It goes through the refresh coordinator, so it is one refresh
 * however many requests noticed the 401 alongside it.
 *
 * **What they may do is the workspace's.** Moving replaces it, so until the new
 * workspace's answer is here nothing is offered, rather than the last one's.
 */
export function SessionProvider({
  load,
  loadAccess,
  experimental = NOTHING,
  children,
}: {
  load?: () => Promise<Session | null>;
  /** What they may do in the workspace the page is in, `null` where there is none. */
  loadAccess?: () => Promise<Access | null>;
  /** The experimental operations this panel accepted, by id. */
  experimental?: readonly string[];
  children: React.ReactNode;
}) {
  const queryClient = useQueryClient();
  const seed = useSessionSeed();
  const asked = useQuery({
    queryKey: SESSION_QUERY_KEY,
    queryFn: async () => (load ? await load().catch(() => null) : null),
    enabled: Boolean(load) && seed.session === null && seed.hasCredential,
    staleTime: Infinity,
    retry: false,
  });
  const identity = seed.session ?? asked.data ?? null;

  const { state, reload } = useWorkspace();
  const acting = actingWorkspace(state);
  // The server answered for the workspace this browser was last in. That is
  // the page's own only where the names agree.
  const seeded =
    seed.access && (acting === null || seed.access.workspace === acting) ? seed.access : null;
  const allowed = useQuery({
    queryKey: [...ACCESS_QUERY_KEY, identity?.id ?? null, acting],
    queryFn: async () => (loadAccess ? await loadAccess() : null),
    enabled: Boolean(loadAccess) && identity !== null && !identity.passwordChangeRequired,
    initialData: seeded ?? undefined,
    staleTime: Infinity,
    // An answer is final, whatever it is. No answer would hide every door.
    retry: (count, error) =>
      count < 2 && !(isAppError(error) && error.status >= 400 && error.status < 500),
  });
  // Cached data outlives a refusal, and a refusal is the newer answer. A read
  // that merely failed says nothing about what is allowed.
  const refused = isAppError(allowed.error) && allowed.error.status === 403;
  const access = refused ? null : (allowed.data ?? null);

  // The page was rendered without a session the browser has since restored, or
  // names a workspace that has just refused. Either way the server's list of
  // workspaces is out of date. Once per cause, so it cannot chase itself.
  const cause =
    identity !== null && seed.session === null
      ? `session:${identity.id}`
      : refused
        ? `refused:${acting}`
        : null;
  const reloadedFor = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (cause === null || reloadedFor.current === cause) return;
    reloadedFor.current = cause;
    reload?.();
  }, [cause, reload]);

  const session = React.useMemo<Session | null>(() => {
    if (!identity) return null;
    if (access) return { ...identity, capabilities: access.capabilities };
    // With no workspace, the identity's own list is the default one's.
    return acting === null ? identity : { ...identity, capabilities: NOTHING };
  }, [identity, access, acting]);

  // `signOut` in `session-refresh.ts` is the one sign-out, and the account
  // menu calls it too: two copies of what leaving means is how one of them
  // drifts.
  const signOut = React.useCallback(() => signOutAndLeave(queryClient), [queryClient]);

  const value = React.useMemo<SessionContextValue>(
    () => ({
      session,
      can: (capability) => can(session, capability),
      canAll: (capabilities) => canAll(session, capabilities),
      canAny: (capabilities) => canAny(session, capabilities),
      offers: (operation) => offerOf(operation, access, experimental),
      elsewhere: (operation) => runElsewhere(operation, access),
      workspaceId: access?.workspaceId ?? null,
      signOut,
    }),
    [session, access, experimental, signOut],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const value = React.useContext(SessionContext);
  if (!value) {
    throw new Error("useSession() outside a <SessionProvider>.");
  }
  return value;
}
