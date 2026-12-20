import "server-only";
import type { NextRequest } from "next/server";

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
  return forwardData(
    {
      method: request.method,
      segments,
      search: request.nextUrl.search,
      headers: request.headers,
      body: request.body,
      ownOrigin: request.nextUrl.origin,
      held: heldCredentials(request),
    },
    backendConfig(),
  );
}
