import "server-only";
import type { NextRequest } from "next/server";

import { LOCALE_COOKIE, panelLocale } from "@/i18n/config";

import { usingFixtures } from "../fixtures";
import { fixtureFetch } from "../fixtures/upstream";
import { backendConfig } from "./backend";
import { forwardData } from "./forward";
import { heldCredentials } from "./auth-handlers";

/**
 * The data route's server half: read the configuration and the operator's
 * credentials, then hand everything to `forwardData`.
 *
 * Kept this thin on purpose. Every decision that can be wrong — which URL a
 * path may reach, which headers pass, what a cross-site write is — lives in
 * `forward.ts`, where a test can reach it without a server; this file is the
 * part that needs `server-only` because it reads the backend's address and the
 * operator's tokens.
 */
export async function handleDataRequest(
  request: NextRequest,
  segments: readonly string[],
): Promise<Response> {
  const config = backendConfig();
  return forwardData(
    {
      method: request.method,
      segments,
      search: request.nextUrl.search,
      headers: request.headers,
      body: request.body,
      ownOrigin: request.nextUrl.origin,
      // The page's own language, so what the server words matches what is around it.
      language: panelLocale(
        request.cookies.get(LOCALE_COOKIE)?.value,
        request.headers.get("accept-language"),
      ),
      held: heldCredentials(request),
    },
    config,
    // The last hop only, as the auth calls do it.
    usingFixtures() && config ? fixtureFetch(config) : undefined,
  );
}
