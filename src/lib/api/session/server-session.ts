import "server-only";
import { cookies, headers } from "next/headers";
import { cache } from "react";

import { callUpstream, parseUpstream } from "./auth-handlers";
import { backendConfig } from "./backend";
import { readAccess, readSession, readWorkspaces, type Access } from "./capabilities";
import { REFRESH_COOKIE, SESSION_COOKIE } from "./cookies";
import { credentialHeaders, workspaceHeaders } from "./forward";
import type { SessionSeed } from "../react/session-seed";
import { WORKSPACE_COOKIE, type Workspace } from "@/lib/workspace/resolve";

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

  const caller = await headers();
  try {
    const [upstream, access] = await Promise.all([
      callUpstream(config, caller, config.mePath, {
        method: "GET",
        headers: credentialHeaders(config, held, "access"),
      }),
      readAccessIn(jar.get(WORKSPACE_COOKIE)?.value),
    ]);
    if (!upstream.ok) return { session: null, hasCredential: true };
    return {
      session: readSession(await parseUpstream(upstream), config.name),
      hasCredential: true,
      access,
    };
  } catch {
    return { session: null, hasCredential: true };
  }
});

/** One authenticated read, or `null` for anything but an answer. */
async function readAsOperator(path: string, workspace?: string): Promise<unknown> {
  const config = backendConfig();
  const access = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!config || !access) return null;
  const named = workspaceHeaders(config, workspace);
  if (!named) return null;
  try {
    const upstream = await callUpstream(config, await headers(), path, {
      method: "GET",
      headers: { ...named, ...credentialHeaders(config, { access }, "access") },
    });
    return upstream.ok ? await parseUpstream(upstream) : null;
  } catch {
    return null;
  }
}

/** What they may do in the workspace this browser was last in. The page's own may differ. */
async function readAccessIn(workspace: string | undefined): Promise<Access | null> {
  const config = backendConfig();
  return config ? readAccess(await readAsOperator(config.accessPath, workspace)) : null;
}

/**
 * The workspaces the operator can act in, the backend's default one first.
 *
 * Only the ones they can act in *now*: the backend lists a suspended membership
 * too and refuses every call made in it. `null` when the list could not be
 * read, which is not the same as there being none.
 */
export async function readServerWorkspaces(): Promise<readonly Workspace[] | null> {
  const config = backendConfig();
  return config ? readWorkspaces(await readAsOperator(config.workspacesPath)) : [];
}
