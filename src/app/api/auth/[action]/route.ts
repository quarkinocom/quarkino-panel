import type { NextRequest } from "next/server";

import { handleAuthAction } from "@/lib/api/session/auth-handlers";

/**
 * A dispatcher, and nothing else.
 *
 * Which backend is answering, how its tokens are stored and what may be sent
 * back to the browser all live in `src/lib/api/session/auth-handlers.ts` — the
 * boundary check enforces that, and it rejected the first version of this file
 * for holding the logic here.
 */

export async function POST(request: NextRequest, context: { params: Promise<{ action: string }> }) {
  const { action } = await context.params;
  return handleAuthAction(request, action);
}

export async function GET(request: NextRequest, context: { params: Promise<{ action: string }> }) {
  const { action } = await context.params;
  return handleAuthAction(request, action);
}
