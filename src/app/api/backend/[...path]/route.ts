import type { NextRequest } from "next/server";

import { handleDataRequest } from "@/lib/api/session/data-proxy";

/**
 * Every data request the browser makes, on its way to the backend.
 *
 * A dispatcher, like `api/auth/[action]`: which backend answers, which
 * credential is attached and what may come back all live under
 * `src/lib/api/session/`, where the boundary check requires them to be.
 */
type Context = { params: Promise<{ path: string[] }> };

async function dispatch(request: NextRequest, context: Context) {
  const { path } = await context.params;
  return handleDataRequest(request, path);
}

export const GET = dispatch;
export const POST = dispatch;
export const PUT = dispatch;
export const PATCH = dispatch;
export const DELETE = dispatch;
