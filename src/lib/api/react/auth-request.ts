import { TRANSPORT_ERROR, isAppError, type AppError } from "../app-error";

/**
 * One call to the panel's own auth route, for somebody not signed in. Every
 * failure is thrown as an `AppError`, so a form has one error path.
 */
export async function postAuth(
  action: string,
  body: Record<string, unknown>,
  fallbackMessage: string,
): Promise<unknown> {
  const response = await fetch(`/api/auth/${action}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  }).catch((): never => {
    // The request never completed.
    throw { code: TRANSPORT_ERROR.NETWORK, message: fallbackMessage, status: 0 } satisfies AppError;
  });

  const payload = (await response.json().catch(() => null)) as { error?: unknown } | null;
  if (!response.ok) {
    throw isAppError(payload?.error)
      ? payload.error
      : { ...unusable(fallbackMessage), status: response.status };
  }
  return payload;
}

/** An answer that cannot be read, or a failure nobody named. */
export const unusable = (message: string): AppError => ({
  code: TRANSPORT_ERROR.UNKNOWN,
  message,
  status: 0,
});
