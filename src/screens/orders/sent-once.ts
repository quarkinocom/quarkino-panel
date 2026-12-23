import { isAppError } from "@/lib/api/app-error";

/**
 * Whether the server never said what became of it. An idempotent write sent
 * again after this goes under the same key, and is made once.
 */
export const isUnanswered = (error: unknown) =>
  !isAppError(error) || error.status === 0 || error.status >= 500;
