import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";

import { callUpstream, parseUpstream } from "./auth-handlers";
import { backendConfig } from "./backend";
import { readSession } from "./capabilities";
import { REFRESH_COOKIE, SESSION_COOKIE } from "./cookies";
import { credentialHeaders } from "./forward";
import type { SessionSeed } from "../react/session-seed";

/**
 * Who is signed in, read on the server for the first HTML.
 *
 * The branding precedent: resolved in the root layout, so the account menu
 * names the operator in the page the server sends rather than after a
 * round trip — and `can()` answers the same on the server's render and the
 * browser's, so a door that is hidden is never drawn and then removed.
 *
 * The same upstream call `/api/auth/me` makes, through the same last hop, so
 * fixtures drive it exactly as they drive the route. `cache` makes it one call
 * per request however many server components ask.
 *
 * **What it cannot do is refresh.** A server component may read cookies and
 * may not set them, so an access token that expired between requests is a
 * `null` session with `hasCredential` true — and the browser, which can
 * refresh, asks again through the coordinator (`SessionProvider`). Anything
 * that goes wrong here is also a `null`: this decides what the panel *shows*,
 * never what it allows, and a page that failed to render over it would be the
 * worse outcome.
 */
export const readServerSession = cache(async (): Promise<SessionSeed> => {
  const config = backendConfig();
  if (!config) return { session: null, hasCredential: false };

  const jar = await cookies();
  const held = {
    access: jar.get(SESSION_COOKIE)?.value || undefined,
    refresh: jar.get(REFRESH_COOKIE)?.value || undefined,
  };
  if (!held.access && !held.refresh) return { session: null, hasCredential: false };
  if (!held.access) return { session: null, hasCredential: true };

  try {
    const upstream = await callUpstream(config, config.mePath, {
      method: "GET",
      headers: credentialHeaders(config, held, "access"),
    });
    if (!upstream.ok) return { session: null, hasCredential: true };
    return {
      session: readSession(await parseUpstream(upstream), config.name),
      hasCredential: true,
    };
  } catch {
    return { session: null, hasCredential: true };
  }
});
