"use client";
import * as React from "react";

import type { Access, Session } from "../session/capabilities";

/**
 * What the server knew about the session when it rendered the page.
 *
 * Handed from the root layout — a server component, which reads it — to
 * `SessionProvider`, which lives inside the admin shell beside the refresh
 * coordinator it needs. A context rather than a prop through the shell,
 * because the shell is a file a fork replaces and a prop there is one a fork's
 * copy can forget; the seed arrives whether or not it does.
 */
export interface SessionSeed {
  /** The operator, or `null` when the server could not say. */
  session: Session | null;
  /**
   * What they may do in the workspace this browser was last in. The server
   * renders the layout without the address, so it may not be the one the page
   * is in; `access.workspace` says which it is for.
   */
  access?: Access | null;
  /**
   * A credential cookie was present. With a `null` session this is the
   * expired-access-token case the server cannot repair, and the one case the
   * browser asks again.
   */
  hasCredential: boolean;
}

const EMPTY: SessionSeed = { session: null, hasCredential: false };

const SessionSeedContext = React.createContext<SessionSeed>(EMPTY);

export function SessionSeedProvider({
  seed,
  children,
}: {
  seed: SessionSeed;
  children: React.ReactNode;
}) {
  return <SessionSeedContext.Provider value={seed}>{children}</SessionSeedContext.Provider>;
}

export const useSessionSeed = (): SessionSeed => React.useContext(SessionSeedContext);
