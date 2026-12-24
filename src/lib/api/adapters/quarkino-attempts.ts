import { isAppError } from "../app-error.ts";

/**
 * Quarkino's answer to a repeat that arrives while the first attempt under the
 * same `Idempotency-Key` is still running: 409 `idempotency.in_progress`. It
 * says nothing of what became of the attempt, so the key is kept.
 */
export const quarkinoStillRunning = (error: unknown): boolean =>
  isAppError(error) && error.key === "idempotency.in_progress";
