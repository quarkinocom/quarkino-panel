import type { NextRequest } from "next/server";

import { openPasswordResetLink } from "@/lib/api/session/auth-handlers";

/**
 * The address Quarkino writes in a password reset email. The path is the
 * backend's, which is why it is under `/admin` where no screen of the panel is.
 */
export async function GET(_request: NextRequest, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  return openPasswordResetLink(token);
}
