import type { ListAdapter } from "../adapter.ts";
import { isAppError } from "../app-error.ts";

/**
 * An adapter for the panel's own `/api/auth` routes.
 *
 * They answer with an `AppError` already built. Read through the backend's
 * adapter it would be normalised a second time, and what the first pass had
 * moved out of the envelope, the field messages and the wait, would be lost.
 */
export function panelRouteAdapter(adapter: ListAdapter): ListAdapter {
  return {
    ...adapter,
    toAppError(body, status, fallbackMessage) {
      const error = (body as { error?: unknown } | null)?.error;
      if (!isAppError(error)) return adapter.toAppError(body, status, fallbackMessage);
      return error.message ? error : { ...error, message: fallbackMessage };
    },
  };
}
