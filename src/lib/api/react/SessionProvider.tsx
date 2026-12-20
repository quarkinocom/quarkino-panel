"use client";
import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { can, canAll, canAny, type Session } from "../session/capabilities";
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
  session: Session | null;
  can: (capability: string) => boolean;
  canAll: (capabilities: readonly string[]) => boolean;
  canAny: (capabilities: readonly string[]) => boolean;
  signOut: () => Promise<void>;
}

const SessionContext = React.createContext<SessionContextValue | null>(null);

/** The key the session is cached under. Cleared with the rest on sign-out. */
export const SESSION_QUERY_KEY = ["session"] as const;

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
 */
export function SessionProvider({
  load,
  children,
}: {
  load?: () => Promise<Session | null>;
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
  const session = seed.session ?? asked.data ?? null;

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
      signOut,
    }),
    [session, signOut],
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
